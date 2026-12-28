import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Events, Rounds, type Tx } from "../platform/index.js"
import { Medusa, type OrderFacts } from "./medusa.js"
import { clock, keep } from "./store.js"

/** A look begins this much before the last one began: for changes that Medusa was still writing then, and for clocks that differ. */
const OVERLAP = 5 * 60_000
/** Orders of so many days are read each time until their money is settled. */
const UNSETTLED_DAYS = 90

/**
 * Reads from Medusa what changed since the last look, so that `sales` is complete without any notice.
 * The first look reads every order there is. One that fails goes on where it stopped.
 */
@Injectable()
export class Look implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Medusa) private readonly medusa: Medusa) {}
  onModuleInit() { this.rounds.every("sales.look", () => (process.env.MEDUSA_URL && process.env.MEDUSA_ADMIN_KEY ? Number(process.env.MEDUSA_SECONDS) : 0), () => this.all()) }
  private as<T>(work: (tx: Tx) => Promise<T>) { return this.db.as("sales", work) }

  private async all() {
    const settled = new Date((await this.as(clock)).getTime() - OVERLAP), seen = new Set<string>()
    const from = await this.as(async (tx) => {
      // Payments from before the first look are in the orders it reads.
      await tx.query("insert into sales.look (orders_until, payments_until) values ('1970-01-01T00:00:00Z', $1) on conflict do nothing", [settled])
      return (await tx.query<{ orders_until: Date; payments_until: Date }>("select orders_until, payments_until from sales.look"))[0]!
    })
    const store = async (facts: OrderFacts[], asked: Date) => { await this.as((tx) => keep(tx, this.events, facts, asked)); for (const o of facts) seen.add(o.id) }
    // Never back, in case two looks overlap after all, and never past what is settled.
    const reached = (what: "orders_until" | "payments_until", at: Date | null) => this.as((tx) => tx.query(`update sales.look set ${what} = greatest(${what}, least($1::timestamptz, $2::timestamptz))`, [at ?? settled, settled]))

    for (let at: Date | null = from.orders_until; at;) {
      const asked = await this.as(clock), { orders, next }: { orders: OrderFacts[]; next: Date | null } = await this.medusa.changedOrders(at)
      await store(orders, asked); await reached("orders_until", next); at = next
    }
    const again = async (ids: string[]) => {
      const unread = ids.filter((id) => !seen.has(id))
      for (let i = 0; i < unread.length; i += Medusa.AT_ONCE) { const asked = await this.as(clock); await store(await this.medusa.orders(unread.slice(i, i + Medusa.AT_ONCE)), asked) }
    }
    // Money that comes in doesn't move the order's own time in Medusa, so payments are looked at as well.
    for (let at: Date | null = from.payments_until; at;) {
      const { ids, next }: { ids: string[]; next: Date | null } = await this.medusa.paidOrders(at)
      await again(ids); await reached("payments_until", next); at = next
    }
    // A part of a payment, and money owed after an order got cheaper, can move neither time. Both only happen while what was paid isn't what the order costs, before or after money was paid back.
    await again((await this.as((tx) => tx.query<{ id: string }>(`select id from sales.orders where placed_at > now() - make_interval(days => $1)
      and paid - refunded <> case when cancelled then 0 else total end and (cancelled or paid <> total) order by id`, [UNSETTLED_DAYS]))).map((r) => r.id))
    await this.as((tx) => tx.query("update sales.look set complete_until = greatest(complete_until, $1), finished_at = clock_timestamp()", [settled]))
  }
}
