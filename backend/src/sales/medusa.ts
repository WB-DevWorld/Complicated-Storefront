import { Injectable } from "@nestjs/common"
import { z } from "zod"
import { minorOf } from "../platform/index.js"

/** What we keep of an order. Amounts are whole minor units; goods and delivery are after discounts and without tax. */
export type OrderFacts = {
  id: string; /** The number people say. */ number: number | null; channel: string; shop: string | null; placedAt: string; currency: string; cancelled: boolean
  /** Medusa's own words for the order and its payment, such as "pending" and "captured". */
  status: string | null; payment: string | null
  goods: number; delivery: number; tax: number; discount: number; total: number; paid: number; refunded: number
  referral: { code: string; at: string | null } | null
  /** The link of a campaign that brought the customer (docs/architecture/CAMPAIGNS.md). */
  campaign: { source: string; medium: string | null; name: string | null; at: string | null } | null
}

const amount = z.union([z.number(), z.string()])
const answer = z.object({
  id: z.string(), display_id: z.union([z.number(), z.string()]).nullish(), /** Medusa sends it without being asked. */ payment_status: z.string().nullish(), sales_channel_id: z.string(), created_at: z.string(), status: z.string(), currency_code: z.string().regex(/^[a-z]{3}$/i), metadata: z.record(z.string(), z.unknown()).nullish(),
  item_total: amount, item_tax_total: amount, shipping_total: amount, shipping_tax_total: amount, discount_total: amount, total: amount, credit_line_total: amount.nullish(),
  payment_collections: z.array(z.object({ captured_amount: amount.nullish(), refunded_amount: amount.nullish() })).nullish(),
})
// Nothing about the customer is asked for here, so nothing can be kept by mistake.
export const FIELDS = "id,display_id,sales_channel_id,created_at,status,currency_code,metadata,item_total,item_tax_total,shipping_total,shipping_tax_total,discount_total,total,credit_line_total,payment_collections.captured_amount,payment_collections.refunded_amount"
const text = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null)
const time = (x: unknown) => { const t = text(x); return t && !Number.isNaN(Date.parse(t)) ? t : null }

export function factsOf(sent: unknown): OrderFacts {
  const o = answer.parse(sent), currency = o.currency_code.toUpperCase(), minor = (x: unknown) => minorOf(x, currency)
  const sum = (of: "captured_amount" | "refunded_amount") => (o.payment_collections ?? []).reduce((all, c) => all + minor(c[of] ?? 0), 0)
  // Medusa takes off its total what was paid back, as a credit. Here the total is what was ordered, because `refunded` says the rest: taken off twice, half an order would count as a whole one.
  const refunded = sum("refunded_amount"), back = Math.min(minor(o.credit_line_total ?? 0), refunded)
  // The tax is put together from its two parts, so that goods, delivery and tax add up to what was sold, to the last unit.
  const taxes = { goods: minor(o.item_tax_total), delivery: minor(o.shipping_tax_total) }
  const m = o.metadata, code = text(m?.referral_code), source = text(m?.campaign_source)
  return { id: o.id, number: Number(o.display_id) || null, channel: o.sales_channel_id, shop: text(o.metadata?.storefront), placedAt: o.created_at, currency, cancelled: o.status === "canceled", status: o.status, payment: o.payment_status ?? null,
    goods: minor(o.item_total) - taxes.goods, delivery: minor(o.shipping_total) - taxes.delivery, tax: taxes.goods + taxes.delivery, discount: minor(o.discount_total), total: minor(o.total) + back,
    paid: sum("captured_amount"), refunded, referral: code ? { code, at: time(m?.referral_at) } : null,
    campaign: source ? { source, medium: text(m?.campaign_medium), name: text(m?.campaign_name), at: time(m?.campaign_at) } : null }
}

/** One order that Medusa sent. Null when it belongs to no sales channel, and so to no shop. */
function read(sent: unknown): OrderFacts | null {
  const { id, sales_channel_id } = (sent ?? {}) as { id?: unknown; sales_channel_id?: unknown }
  if (id && sales_channel_id === null) return null
  // Its number says which one a person must look at. Nothing else of it is written down.
  try { return factsOf(sent) } catch (error) { console.error(JSON.stringify({ event: "order_not_understood", order: id })); throw error }
}
const changed = z.object({ id: z.string(), updated_at: z.string().refine((x) => !Number.isNaN(Date.parse(x))) })
const payment = changed.extend({ payment_collection: z.object({ order: z.object({ id: z.string() }).nullish() }).nullish() })
const BATCH = 100

/** Medusa answered, and not with what was asked for. */
export class MedusaSaid extends Error { constructor(readonly status: number) { super(`Medusa answered ${status}`) } }

/** The only calls to Medusa, and they only read. */
@Injectable()
export class Medusa {
  /** So many numbers fit well into one address. */
  static readonly AT_ONCE = 50

  /** Only files of this area may ask, and only to read. */
  async ask(path: string, query: Record<string, string> | string[][]): Promise<Record<string, unknown> | null> {
    const { MEDUSA_URL: url, MEDUSA_ADMIN_KEY: key } = process.env
    if (!url || !key) throw new Error("MEDUSA_URL or MEDUSA_ADMIN_KEY is missing")
    const answer = await fetch(`${url.replace(/\/+$/, "")}/admin/${path}?${new URLSearchParams(query)}`,
      { headers: { authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` }, redirect: "error", signal: AbortSignal.timeout(8000) })
    if (answer.status === 404) return null
    if (!answer.ok) throw new MedusaSaid(answer.status)
    return (await answer.json()) as Record<string, unknown>
  }

  /** Null when Medusa has no such order. Throws when it doesn't answer: the job is tried again. */
  async order(id: string): Promise<OrderFacts | null> { return (await this.orderWith(id)).facts }

  /** The same, and Medusa's whole answer when more was asked for with it. */
  async orderWith(id: string, more = ""): Promise<{ facts: OrderFacts | null; sent: unknown }> {
    const answer = await this.ask(`orders/${encodeURIComponent(id)}`, { fields: [...new Set([FIELDS, more].filter(Boolean).join(",").split(","))].join(",") })
    return { facts: answer && read(answer.order), sent: answer?.order ?? null }
  }

  /** These orders, at most AT_ONCE. One that Medusa doesn't have is left out. */
  async orders(ids: string[]): Promise<OrderFacts[]> {
    const answer = await this.ask("orders", [["fields", FIELDS], ["limit", String(Medusa.AT_ONCE)], ...ids.map((id) => ["id[]", id])])
    return z.array(z.unknown()).parse(answer?.orders).flatMap((o) => read(o) ?? [])
  }

  /** The email on each of these orders, in small letters, for a yes or no and never to keep. At most AT_ONCE. */
  async emails(ids: string[]): Promise<Map<string, string>> {
    const answer = await this.ask("orders", [["fields", "id,email"], ["limit", String(Medusa.AT_ONCE)], ...ids.map((id) => ["id[]", id])])
    return new Map(z.array(z.object({ id: z.string(), email: z.string().nullish() })).parse(answer?.orders).map((o) => [o.id, (o.email ?? "").trim().toLowerCase()]))
  }

  /** The orders with exactly this email, given in small letters, for somebody who asks about themselves. Medusa's search also finds it inside other words, so each is compared. */
  async ordersWith(email: string): Promise<{ id: string; number: number | null; shop: string | null; placedAt: string }[]> {
    const found = new Map<string, { id: string; number: number | null; shop: string | null; placedAt: string }>(), shape = z.object({ count: z.number(), orders: z.array(z.object({ id: z.string(), email: z.string().nullish(), display_id: z.union([z.number(), z.string()]).nullish(), created_at: z.string(), metadata: z.record(z.string(), z.unknown()).nullish() })) })
    for (let offset = 0; ;) {
      const { count, orders } = shape.parse(await this.ask("orders", { q: email, fields: "id,email,display_id,created_at,metadata", order: "created_at", limit: String(BATCH), offset: String(offset) }))
      for (const o of orders) if ((o.email ?? "").trim().toLowerCase() === email) found.set(o.id, { id: o.id, number: Number(o.display_id) || null, shop: text(o.metadata?.storefront), placedAt: o.created_at })
      offset += orders.length
      if (offset >= count) return [...found.values()]
      if (!orders.length) throw new Error("Medusa says there is more and sends nothing")
    }
  }

  /** The orders whose own record changed at this moment or later, the oldest change first. `next`: where the next page begins, null after the last. */
  async changedOrders(from: Date) {
    const { rows, next } = await this.page("orders", from, `${FIELDS},updated_at`)
    return { orders: rows.flatMap((o) => read(o) ?? []), next }
  }

  /** The same for payments, and only which orders they are for. One that is still a basket's has none. */
  async paidOrders(from: Date) {
    const { rows, next } = await this.page("payments", from, "id,updated_at,payment_collection.order.id")
    return { ids: [...new Set(rows.flatMap((p) => payment.parse(p).payment_collection?.order?.id ?? []))], next }
  }

  /**
   * One page of what changed. Pages go on by the time of the last row and not by its place: while we read, whatever
   * changes moves to the end, and everything behind it would move up a place and be passed over.
   */
  private async page(about: "orders" | "payments", from: Date, fields: string) {
    // Usually once. Only when a whole page changed in the same moment is a bigger one needed to get past it.
    for (let limit = BATCH; ; limit *= 2) {
      const answer = await this.ask(about, { fields, order: "updated_at", "updated_at[$gte]": from.toISOString(), limit: String(limit) })
      const { count, [about]: rows } = z.looseObject({ count: z.number(), [about]: z.array(z.looseObject({})) }).parse(answer) as { count: number } & Record<string, Record<string, unknown>[]>
      const times = rows!.map((x) => Date.parse(changed.parse(x).updated_at))
      if (times.some((t, i) => t < (times[i - 1] ?? from.getTime()))) throw new Error("Medusa did not send what changed in the order of time")
      if (rows!.length >= count) return { rows: rows!, next: null }
      if (!rows!.length) throw new Error("Medusa says there is more and sends nothing")
      const last = times.at(-1)!
      if (last > from.getTime()) return { rows: rows!, next: new Date(last) }
    }
  }
}
