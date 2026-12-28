import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type BusinessId, Database, Events, type StoreId, type Tx } from "../platform/index.js"
import { Registry, storeChanged } from "../registry/index.js"
import { orderNoticed } from "./events.js"
import { Medusa, type OrderFacts } from "./medusa.js"
import { keep } from "./store.js"
import { Whole, WHOLE_FIELDS } from "./whole.js"

/** An order as we keep it. `business` and `store`: whose it is, by its sales channel; null while nobody has said whose the channel is. */
export type Order = OrderFacts & { business: BusinessId | null; store: StoreId | null }
type Row = { business: BusinessId | null; store: StoreId | null;  id: string; number: number | null; status: string | null; payment: string | null; channel: string; shop: string | null; placed_at: Date; currency: string; cancelled: boolean; goods: string; delivery: string; tax: string; discount: string; total: string; paid: string; refunded: string; referral_code: string | null; referral_at: Date | null; campaign_source: string | null; campaign_medium: string | null; campaign_name: string | null; campaign_at: Date | null }
const factsIn = (r: Row): Order => ({ id: r.id, business: r.business, store: r.store, number: r.number, channel: r.channel, shop: r.shop, placedAt: r.placed_at.toISOString(), currency: r.currency, cancelled: r.cancelled, status: r.status, payment: r.payment,
  goods: Number(r.goods), delivery: Number(r.delivery), tax: Number(r.tax), discount: Number(r.discount), total: Number(r.total), paid: Number(r.paid), refunded: Number(r.refunded),
  referral: r.referral_code ? { code: r.referral_code, at: r.referral_at?.toISOString() ?? null } : null,
  campaign: r.campaign_source ? { source: r.campaign_source, medium: r.campaign_medium, name: r.campaign_name, at: r.campaign_at?.toISOString() ?? null } : null })

/** What was sold, for every other area. They ask here and never read our tables. */
@Injectable()
export class Sales implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Medusa) private readonly medusa: Medusa, @Inject(Registry) private readonly registry: Registry, @Inject(Whole) private readonly whole: Whole) {}

  onModuleInit() {
    // The notice is only a hint. What counts is what Medusa says now, so the order in which notices come doesn't matter,
    // and `keep` lets no answer asked for earlier replace a later one.
    this.events.onAsking(orderNoticed, "sales", "read-order", {
      ask: async ({ order }) => {
        // The moment before asking: the answer is at least as new. A new order is read whole, so that nobody asks for it again.
        const [before] = await this.db.as("sales", (tx) => tx.query<{ now: Date; known: boolean }>("select clock_timestamp() now, exists (select 1 from sales.orders where id = $1) known", [order]))
        const whole = !before!.known && this.whole.wanted()
        return { asked: before!.now, whole, ...(await this.medusa.orderWith(order, whole ? WHOLE_FIELDS : "")) }
      },
      keep: async (tx, _, { asked, whole, facts, sent }) => { if (!facts) return; await keep(tx, this.events, [facts], asked); if (whole) await this.whole.keepCopy(tx, sent, asked) },
    }, "payment")
    // Orders may be here before anybody says whose their channel is. The database looks again whenever a row is touched.
    this.events.on(storeChanged, "sales", "whose-orders", async (tx, { store }) => {
      const s = await this.registry.store(store, tx), channel = await this.registry.nameOf(store, "medusa", "sales_channel", tx)
      if (s) await tx.query("update sales.orders set channel = channel where (channel = $1 or shop = $2) and store is distinct from $3", [channel, s.key, store])
    })
  }

  /** Keeps a notice from Medusa. The same one again changes nothing. */
  noticed(notice: { id: string; topic: string; order: { id: string; sales_channel_id?: string | null } }) {
    return this.db.as("sales", async (tx) => {
      const [fresh] = await tx.query("insert into sales.notices (id, topic, order_id) values ($1, $2, $3) on conflict do nothing returning id", [notice.id, notice.topic, notice.order.id])
      if (fresh) await this.events.say(tx, orderNoticed, { order: notice.order.id }, await this.turnOf(tx, notice.order))
    })
  }

  /** Whose turn it is to have an order read: the business of its channel. A channel of nobody yet takes turns by itself, so that no store waits for another's orders. */
  private async turnOf(tx: Tx, { id, sales_channel_id: channel }: { id: string; sales_channel_id?: string | null }) {
    if (channel) return (await this.registry.known({ system: "medusa", kind: "sales_channel", theirs: channel }, tx))?.business ?? channel
    const [known] = await tx.query<{ business: string | null; channel: string }>("select business, channel from sales.orders where id = $1", [id])
    return known ? known.business ?? known.channel : null
  }

  order(id: string): Promise<Order | null> {
    return this.db.as("sales", async (tx) => { const [row] = await tx.query<Row>("select * from sales.orders where id = $1", [id]); return row ? factsIn(row) : null })
  }

  /** Orders placed in one sales channel from one moment until before another, oldest first. */
  ordersIn(channel: string, from: Date, before: Date): Promise<Order[]> {
    return this.db.as("sales", async (tx) => (await tx.query<Row>("select * from sales.orders where channel = $1 and placed_at >= $2 and placed_at < $3 order by placed_at, id", [channel, from, before])).map(factsIn))
  }

  /** Orders placed in one sales channel since a moment that carry one of these referral codes, oldest first. */
  referredIn(channel: string, codes: string[], from: Date): Promise<OrderFacts[]> {
    return this.db.as("sales", async (tx) => (await tx.query<Row>("select * from sales.orders where channel = $1 and referral_code = any($2) and placed_at >= $3 order by placed_at, id", [channel, codes, from])).map(factsIn))
  }

  /**
   * Up to when the facts are complete: every order placed before this moment is here, with everything that happened to it
   * before this moment. It stands still while Medusa is away or the regular look is off, and is null when no look has ever
   * reached its end. A report about days that end later must say that orders may be missing. Known gap: a part of a
   * payment, or a refund that was owed, more than 90 days after the order (look.ts).
   */
  completeUntil(): Promise<Date | null> { return this.look().then((l) => l?.complete_until ?? null) }
  /** When a look at Medusa last reached its end. */
  lastRead(): Promise<Date | null> { return this.look().then((l) => l?.finished_at ?? null) }
  private look() { return this.db.as("sales", async (tx) => (await tx.query<{ complete_until: Date | null; finished_at: Date | null }>("select complete_until, finished_at from sales.look"))[0]) }

  /** The orders of somebody who asks about themselves. No email is kept. */
  async ordersWith(emails: string[]) { const all = []; for (const e of emails) all.push(...await this.medusa.ordersWith(e)); return all }
  /** Which of these orders were made with the email beside them. Medusa is asked each time, and no email is kept. Throws when one can't be told. */
  async madeWith(asked: { order: string; email: string }[]): Promise<Set<string>> {
    const own = new Set<string>()
    for (let i = 0; i < asked.length; i += Medusa.AT_ONCE) {
      const some = asked.slice(i, i + Medusa.AT_ONCE), emails = await this.medusa.emails(some.map((a) => a.order))
      for (const { order, email } of some) {
        const by = emails.get(order)
        if (by === undefined) throw new Error("Medusa didn't answer for every order")
        if (by === email.trim().toLowerCase()) own.add(order)
      }
    }
    return own
  }
}
