import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { mails, sendersNow } from "../messages/index.js"
import { Database, reasonOf, Rounds, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { dashboard } from "./letters.js"
import { type Where, Whose } from "./whose.js"

type Side = "store" | "platform"
type Counts = { disputes: number; stuck: number; applications: number; words: number }

const QUARTER = 900
/** Tomorrow another one says it again, so an old one is worth nothing. */
const HOURS = 20

/** Who sends to this side. The platform writes to its own people under its own name when it has a sender. */
export const senderFor = (side: Side, shop: string) => { const senders = sendersNow(); return (side === "platform" ? ["platform", shop] : [shop]).find((s) => senders.has(s)) ?? null }

/**
 * Tells staff by email how much waits for them: at most once a day for each store, and only while something waits. It
 * goes to one address that they chose, because the back end keeps no list of the dashboard's staff. It says how many
 * and where, and nothing about anybody.
 */
@Injectable()
export class Waiting implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Whose) private readonly whose: Whose, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() { this.rounds.every("sellers.waiting", () => QUARTER, () => this.due()) }

  async due() {
    for (const { side, ...where } of await this.whose.toTell()) await this.one(where, side).catch((error: Error) => console.error(JSON.stringify({ event: "staff_not_told", store: where.store, reason: reasonOf(error) })))
  }
  private async one(where: Where, side: Side) {
    const store = (await this.registry.store(where.store))!, shop = senderFor(side, store.key), desk = dashboard()
    // As long as a setting is missing, the next round looks again.
    if (!shop || !desk) return
    await this.db.within(where, "sellers", async (tx) => {
      const c = await countsOf(tx, side), lines = said(c, side)
      if (!lines.length) return
      const [now] = await tx.query<{ address: string; at: Date }>(`update sellers.stores set ${side}_told_at = now() where ${side}_inbox is not null and (${side}_told_at is null or ${side}_told_at <= now() - interval '1 day') returning ${side}_inbox address, ${side}_told_at at`)
      if (!now) return
      const see = c.disputes + c.stuck ? "&see=disputes" : c.applications ? "" : "&see=ratings"
      await mails.notice(tx, { key: `staff|sellers|${where.store}|${side}|${now.at.toISOString()}`, shop, address: now.address, hours: HOURS, subject: `${store.name}: something waits for you`,
        words: ["Hello,", "", `This waits for ${side === "platform" ? "the platform" : "you"} in ${store.name}:`, "", ...lines.map((l) => `- ${l}`), "", `Open it here:\n${desk}/admin/sellers?shop=${store.key}${see}`, "", "You get this at most once a day, and only while something waits. The address is changed under Sellers, Terms and settings.", "", sendersNow().get(shop)!.name].join("\n") })
    })
  }
}

const many = (n: number, one: string, more: string) => (n === 0 ? [] : [n === 1 ? `1 ${one}` : `${n.toLocaleString("en")} ${more}`])
const said = (c: Counts, side: Side) => [
  ...many(c.disputes, "dispute waits for a decision", "disputes wait for a decision"),
  ...many(c.stuck, "dispute stands still, because an email about it didn’t go out", "disputes stand still, because an email about them didn’t go out"),
  ...many(c.applications, "business wants to sell and waits to be checked", "businesses want to sell and wait to be checked"),
  ...(side === "store" ? many(c.words, "text of a buyer or a seller waits to be read", "texts of buyers and sellers wait to be read") : []),
]
/** What only the platform may decide is its own to do, and everything else the store's. */
async function countsOf(tx: Tx, side: Side): Promise<Counts> {
  const mine = side === "platform", [c] = await tx.query<Counts>(`select
    (select count(*)::int from sellers.disputes d where (d.state = 'appealed' and $1) or (d.state = 'judging' and (s.judged_by = 'platform') = $1)) disputes,
    (select count(*)::int from sellers.disputes d where not $1 and d.state in ('answering', 'decided') and exists (select 1 from sellers.dispute_letters l where l.dispute = d.id and l.starts and l.told_at is null and l.made_at < now() - interval '1 day')) stuck,
    (select count(*)::int from sellers.applications a where a.status = 'waiting' and (s.checked_by = 'platform') = $1) applications,
    (select (count(*) filter (where words_state = 'waiting') + count(*) filter (where reply_state = 'waiting'))::int from sellers.ratings where not $1) words
    from sellers.stores s`, [mine])
  return c!
}
