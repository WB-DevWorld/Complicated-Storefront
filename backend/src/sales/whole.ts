import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { Database, minorOf, Rounds, type Tx } from "../platform/index.js"
import { Medusa } from "./medusa.js"

/**
 * One order with everything below it, as Medusa has it now: for `parts`, which says whose goods they are. Amounts of
 * lines and deliveries are Medusa's own numbers with all their decimals, tax inside and discounts taken off, because
 * only all of them together may be rounded. What was paid and paid back is in whole minor units.
 */
export type WholeOrder = {
  id: string; number: number | null; channel: string; /** The shop's short name, as the shop's server or a browser wrote it: a question, not a proof. */ shop: string | null; basket: string | null; placedAt: string; currency: string; cancelled: boolean
  lines: { id: string; product: string | null; variant: string | null; title: string; pieces: number; total: number; tax: number }[]
  deliveries: { id: string; name: string; option: string | null; profile: string | null; total: number; tax: number }[]
  payments: { id: string; session: string | null; paid: number; at: string | null; /** Paystack's name for it. */ reference: string | null; mode: "test" | "live" | null
    refunds: { id: string; /** What we gave it. Empty for one that somebody made in Medusa. */ key: string | null; amount: number; at: string }[] }[]
  parcels: { id: string; /** Our own number, when we asked for it. */ mark: string | null; lines: { line: string; pieces: number }[]; sentAt: string | null; deliveredAt: string | null; cancelled: boolean }[]
}

const num = z.union([z.number(), z.string()]).transform(Number).refine(Number.isFinite), text = z.string().nullish(), list = <T extends z.ZodType>(of: T) => z.array(of).nullish().transform((x) => x ?? [])
const answer = z.object({
  id: z.string(), display_id: z.union([z.number(), z.string()]).nullish(), sales_channel_id: text, created_at: z.string(), status: z.string(), currency_code: z.string().regex(/^[a-z]{3}$/i), cart: z.object({ id: z.string() }).nullish(), metadata: z.record(z.string(), z.unknown()).nullish(),
  items: list(z.object({ id: z.string(), product_id: text, variant_id: text, product_title: text, variant_title: text, title: text, quantity: num, total: num, tax_total: num })),
  shipping_methods: list(z.object({ id: z.string(), name: text, shipping_option_id: text, total: num, tax_total: num, shipping_option: z.object({ shipping_profile_id: text }).nullish() })),
  payment_collections: list(z.object({ payments: list(z.object({ id: z.string(), payment_session_id: text, captured_at: text, data: z.record(z.string(), z.unknown()).nullish(), captures: list(z.object({ amount: num })),
    refunds: list(z.object({ id: z.string(), amount: num, created_at: z.string(), idempotency_key: text, status: text })) })) })),
  fulfillments: list(z.object({ id: z.string(), shipped_at: text, delivered_at: text, canceled_at: text, metadata: z.record(z.string(), z.unknown()).nullish(), items: list(z.object({ line_item_id: text, quantity: num })) })),
})
// `total` is asked for because Medusa works out the amounts of lines and deliveries only with it. Nothing about the customer. Of a payment's data only what is named below is kept: Medusa puts the email there too.
export const WHOLE_FIELDS = ["id,display_id,sales_channel_id,created_at,status,currency_code,total,cart.id,metadata", "items.id,items.product_id,items.variant_id,items.product_title,items.variant_title,items.title,items.quantity,items.total,items.tax_total",
  "shipping_methods.id,shipping_methods.name,shipping_methods.shipping_option_id,shipping_methods.total,shipping_methods.tax_total,shipping_methods.shipping_option.shipping_profile_id",
  "payment_collections.payments.id,payment_collections.payments.payment_session_id,payment_collections.payments.captured_at,payment_collections.payments.data,payment_collections.payments.captures.amount",
  "payment_collections.payments.refunds.id,payment_collections.payments.refunds.amount,payment_collections.payments.refunds.created_at,payment_collections.payments.refunds.idempotency_key,payment_collections.payments.refunds.status",
  "fulfillments.id,fulfillments.shipped_at,fulfillments.delivered_at,fulfillments.canceled_at,fulfillments.metadata,fulfillments.items.line_item_id,fulfillments.items.quantity"].join(",")
const said = (x: unknown) => (typeof x === "string" && x ? x : null)

export function wholeOf(sent: unknown): WholeOrder | null {
  const o = answer.parse(sent), currency = o.currency_code.toUpperCase()
  if (!o.sales_channel_id) return null
  return {
    id: o.id, number: Number(o.display_id) || null, channel: o.sales_channel_id, shop: said(o.metadata?.storefront), basket: o.cart?.id ?? null, placedAt: o.created_at, currency, cancelled: o.status === "canceled",
    lines: o.items.map((i) => ({ id: i.id, product: i.product_id ?? null, variant: i.variant_id ?? null, title: [i.product_title || i.title, ["Default variant", i.product_title].includes(i.variant_title) ? null : i.variant_title].filter(Boolean).join(", ") || i.id, pieces: i.quantity, total: i.total, tax: i.tax_total })),
    deliveries: o.shipping_methods.map((m) => ({ id: m.id, name: m.name ?? "", option: m.shipping_option_id ?? null, profile: m.shipping_option?.shipping_profile_id ?? null, total: m.total, tax: m.tax_total })),
    payments: o.payment_collections.flatMap((c) => c.payments).map((p) => {
      const tx = p.data?.paystackTxData as { domain?: unknown } | undefined, mode = tx?.domain ?? p.data?.matlaoMode
      return { id: p.id, session: p.payment_session_id ?? null, paid: p.captures.reduce((all, c) => all + minorOf(c.amount, currency), 0), at: p.captured_at ?? null, reference: said(p.data?.paystackTxRef), mode: mode === "test" || mode === "live" ? mode : null,
        // One that failed, or whose end isn't known yet, is no money.
        refunds: p.refunds.filter((r) => !r.status || r.status === "succeeded").map((r) => ({ id: r.id, key: r.idempotency_key || null, amount: minorOf(r.amount, currency), at: r.created_at })) }
    }),
    parcels: o.fulfillments.map((f) => ({ id: f.id, mark: said(f.metadata?.core_parcel), lines: f.items.flatMap((i) => (i.line_item_id ? [{ line: i.line_item_id, pieces: i.quantity }] : [])), sentAt: f.shipped_at ?? null, deliveredAt: f.delivered_at ?? null, cancelled: Boolean(f.canceled_at) })),
  }
}

/** Whom goods go to. Never kept: asked for each time somebody who may see it opens the order. */
export type Receiver = { name: string; company: string | null; phone: string | null; address: string[]; town: string | null; region: string | null; country: string | null }
const receiver = z.object({ shipping_address: z.object({ first_name: text, last_name: text, company: text, phone: text, address_1: text, address_2: text, city: text, province: text, postal_code: text, country_code: text }).nullish() })

@Injectable()
export class Whole implements OnModuleInit {
  /** Whether somebody here divides orders, so that a new one is worth reading whole at once. */
  wanted = () => false
  constructor(@Inject(Medusa) private readonly medusa: Medusa, @Inject(Database) private readonly db: Database, @Inject(Rounds) private readonly rounds: Rounds) {}

  onModuleInit() { this.rounds.every("sales.copies", () => (this.wanted() ? 3600 : 0), async () => { await this.db.as("sales", (tx) => tx.query("delete from sales.copies where asked_at < now() - interval '1 day'")) }) }

  /** Only for this area. Keeps the answer that the facts of a new order were just read from. One that isn't understood is left out: whoever needs it asks Medusa and says what is wrong. */
  async keepCopy(tx: Tx, sent: unknown, asked: Date) {
    let whole: WholeOrder | null
    try { whole = wholeOf(sent) } catch { return }
    if (whole) await tx.query(`insert into sales.copies as c (order_id, asked_at, whole) values ($1, $2, $3)
      on conflict (order_id) do update set asked_at = excluded.asked_at, whole = excluded.whole where c.asked_at < excluded.asked_at`, [whole.id, asked, JSON.stringify(whole)])
  }

  /**
   * A new order as Medusa answered a moment ago, without asking again. Null when there is none, or when the order's facts
   * changed since. Only for an order that the asker has never seen: it may be older than what they know.
   */
  copy(id: string): Promise<WholeOrder | null> {
    return this.db.as("sales", async (tx) => (await tx.query<{ whole: WholeOrder }>("select c.whole from sales.copies c join sales.orders o on o.id = c.order_id where c.order_id = $1 and c.asked_at >= o.read_at", [id]))[0]?.whole ?? null)
  }

  /** Null when Medusa has no such order, or it belongs to no sales channel. */
  async order(id: string): Promise<WholeOrder | null> {
    const sent = await this.medusa.ask(`orders/${encodeURIComponent(id)}`, { fields: WHOLE_FIELDS })
    return sent && wholeOf(sent.order)
  }

  /** Whether this email is on the order. Asked for a yes or no, and never kept. */
  async boughtBy(id: string, email: string) { return email.trim() !== "" && (await this.medusa.emails([id])).get(id) === email.trim().toLowerCase() }

  /** The order's email, for a letter that somebody is about to send. */
  async emailOf(id: string) { const all = await this.medusa.emails([id]); if (!all.has(id)) throw new Error("Medusa didn't answer for this order"); return all.get(id) || null }

  async receiver(id: string): Promise<Receiver | null> {
    const sent = await this.medusa.ask(`orders/${encodeURIComponent(id)}`, { fields: "id,shipping_address.*" }), a = sent && receiver.parse(sent.order).shipping_address
    return a ? { name: [a.first_name, a.last_name].filter(Boolean).join(" "), company: a.company || null, phone: a.phone || null, address: [a.address_1, a.address_2, a.postal_code].filter((x): x is string => Boolean(x)), town: a.city || null, region: a.province || null, country: a.country_code?.toUpperCase() || null } : null
  }

  /** The product code (SKU) of each line that has one: what our other systems call these goods. */
  async codes(id: string): Promise<Map<string, string>> {
    const sent = await this.medusa.ask(`orders/${encodeURIComponent(id)}`, { fields: "id,items.id,items.variant_sku" })
    return new Map(z.object({ items: list(z.object({ id: z.string(), variant_sku: text })) }).parse(sent?.order ?? {}).items.flatMap((i) => (i.variant_sku ? [[i.id, i.variant_sku] as const] : [])))
  }

  /** The numbers of the orders we know, in the order they were placed, after one of them and until a moment. For an area that is switched on later than `sales`. */
  after(last: { placedAt: string; id: string } | null, until: Date, limit: number): Promise<{ id: string; placedAt: string }[]> {
    return this.db.as("sales", async (tx) => (await tx.query<{ id: string; at: string }>(`select id, to_char(placed_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') at from sales.orders
      where (placed_at, id) > ($1::timestamptz, $2) and placed_at < $3 order by placed_at, id limit $4`, [last?.placedAt ?? "-infinity", last?.id ?? "", until, limit])).map((r) => ({ id: r.id, placedAt: r.at })))
  }
}
