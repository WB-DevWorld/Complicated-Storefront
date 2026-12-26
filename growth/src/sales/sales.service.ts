import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, Events, type Tx } from "../platform/index.js"
import { orderChanged, orderNoticed } from "./events.js"
import { Medusa, type OrderFacts } from "./medusa.js"

type Row = { id: string; channel: string; shop: string | null; placed_at: Date; currency: string; cancelled: boolean; goods: string; delivery: string; tax: string; discount: string; total: string; paid: string; refunded: string; referral_code: string | null; referral_at: Date | null; campaign_source: string | null; campaign_medium: string | null; campaign_name: string | null; campaign_at: Date | null }
const factsIn = (r: Row): OrderFacts => ({ id: r.id, channel: r.channel, shop: r.shop, placedAt: r.placed_at.toISOString(), currency: r.currency, cancelled: r.cancelled,
  goods: Number(r.goods), delivery: Number(r.delivery), tax: Number(r.tax), discount: Number(r.discount), total: Number(r.total), paid: Number(r.paid), refunded: Number(r.refunded),
  referral: r.referral_code ? { code: r.referral_code, at: r.referral_at?.toISOString() ?? null } : null,
  campaign: r.campaign_source ? { source: r.campaign_source, medium: r.campaign_medium, name: r.campaign_name, at: r.campaign_at?.toISOString() ?? null } : null })

/** What was sold, for every other area. They ask here and never read our tables. */
@Injectable()
export class Sales implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Medusa) private readonly medusa: Medusa) {}

  onModuleInit() { this.events.on(orderNoticed, "sales", "read-order", (tx, { order }) => this.read(tx, order)) }

  /** Keeps a notice from Medusa. The same one again changes nothing. */
  noticed(notice: { id: string; topic: string; order: { id: string } }) {
    return this.db.as("sales", async (tx) => {
      const [fresh] = await tx.query("insert into sales.notices (id, topic, order_id) values ($1, $2, $3) on conflict do nothing returning id", [notice.id, notice.topic, notice.order.id])
      if (fresh) await this.events.say(tx, orderNoticed, { order: notice.order.id })
    })
  }

  /** The notice is only a hint. What counts is what Medusa says now, so the order in which notices come doesn't matter. */
  private async read(tx: Tx, id: string) {
    // Two notices about one order wait for each other, so that an older answer can't replace a newer one.
    await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`sales.order ${id}`])
    const o = await this.medusa.order(id)
    if (!o) return
    await tx.query(`insert into sales.orders (id, channel, shop, placed_at, currency, cancelled, goods, delivery, tax, discount, total, paid, refunded, referral_code, referral_at, campaign_source, campaign_medium, campaign_name, campaign_at, read_at)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, now())
      on conflict (id) do update set channel = excluded.channel, shop = excluded.shop, currency = excluded.currency, cancelled = excluded.cancelled, goods = excluded.goods, delivery = excluded.delivery, tax = excluded.tax,
        discount = excluded.discount, total = excluded.total, paid = excluded.paid, refunded = excluded.refunded, referral_code = excluded.referral_code, referral_at = excluded.referral_at,
        campaign_source = excluded.campaign_source, campaign_medium = excluded.campaign_medium, campaign_name = excluded.campaign_name, campaign_at = excluded.campaign_at, read_at = excluded.read_at`,
      [o.id, o.channel, o.shop, o.placedAt, o.currency, o.cancelled, o.goods, o.delivery, o.tax, o.discount, o.total, o.paid, o.refunded, o.referral?.code ?? null, o.referral?.at ?? null, o.campaign?.source ?? null, o.campaign?.medium ?? null, o.campaign?.name ?? null, o.campaign?.at ?? null])
    await this.events.say(tx, orderChanged, { order: id })
  }

  order(id: string): Promise<OrderFacts | null> {
    return this.db.as("sales", async (tx) => { const [row] = await tx.query<Row>("select * from sales.orders where id = $1", [id]); return row ? factsIn(row) : null })
  }

  /** Orders placed in one sales channel from one moment until before another, oldest first. */
  ordersIn(channel: string, from: Date, before: Date): Promise<OrderFacts[]> {
    return this.db.as("sales", async (tx) => (await tx.query<Row>("select * from sales.orders where channel = $1 and placed_at >= $2 and placed_at < $3 order by placed_at, id", [channel, from, before])).map(factsIn))
  }
}
