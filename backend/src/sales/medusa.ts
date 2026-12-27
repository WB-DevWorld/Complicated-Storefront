import { Injectable } from "@nestjs/common"
import { z } from "zod"
import { minorOf } from "../platform/index.js"

/** What we keep of an order. Amounts are whole minor units; goods and delivery are after discounts and without tax. */
export type OrderFacts = {
  id: string; channel: string; shop: string | null; placedAt: string; currency: string; cancelled: boolean
  goods: number; delivery: number; tax: number; discount: number; total: number; paid: number; refunded: number
  referral: { code: string; at: string | null } | null
  /** The link of a campaign that brought the customer (docs/architecture/CAMPAIGNS.md). */
  campaign: { source: string; medium: string | null; name: string | null; at: string | null } | null
}

const amount = z.union([z.number(), z.string()])
const answer = z.object({
  id: z.string(), sales_channel_id: z.string(), created_at: z.string(), status: z.string(), currency_code: z.string().regex(/^[a-z]{3}$/i), metadata: z.record(z.string(), z.unknown()).nullish(),
  item_total: amount, item_tax_total: amount, shipping_total: amount, shipping_tax_total: amount, discount_total: amount, total: amount,
  payment_collections: z.array(z.object({ captured_amount: amount.nullish(), refunded_amount: amount.nullish() })).nullish(),
})
// Nothing about the customer is asked for, so nothing can be kept by mistake.
const FIELDS = "id,sales_channel_id,created_at,status,currency_code,metadata,item_total,item_tax_total,shipping_total,shipping_tax_total,discount_total,total,payment_collections.captured_amount,payment_collections.refunded_amount"
const text = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null)
const time = (x: unknown) => { const t = text(x); return t && !Number.isNaN(Date.parse(t)) ? t : null }

export function factsOf(sent: unknown): OrderFacts {
  const o = answer.parse(sent), currency = o.currency_code.toUpperCase(), minor = (x: unknown) => minorOf(x, currency)
  const sum = (of: "captured_amount" | "refunded_amount") => (o.payment_collections ?? []).reduce((all, c) => all + minor(c[of] ?? 0), 0)
  // The tax is put together from its two parts, so that goods, delivery and tax add up to what was sold, to the last unit.
  const taxes = { goods: minor(o.item_tax_total), delivery: minor(o.shipping_tax_total) }
  const m = o.metadata, code = text(m?.referral_code), source = text(m?.campaign_source)
  return { id: o.id, channel: o.sales_channel_id, shop: text(o.metadata?.storefront), placedAt: o.created_at, currency, cancelled: o.status === "canceled",
    goods: minor(o.item_total) - taxes.goods, delivery: minor(o.shipping_total) - taxes.delivery, tax: taxes.goods + taxes.delivery, discount: minor(o.discount_total), total: minor(o.total),
    paid: sum("captured_amount"), refunded: sum("refunded_amount"), referral: code ? { code, at: time(m?.referral_at) } : null,
    campaign: source ? { source, medium: text(m?.campaign_medium), name: text(m?.campaign_name), at: time(m?.campaign_at) } : null }
}

/** The only call to Medusa, and it only reads. */
@Injectable()
export class Medusa {
  /** Null when Medusa has no such order. Throws when it doesn't answer: the job is tried again. */
  async order(id: string): Promise<OrderFacts | null> {
    const { MEDUSA_URL: url, MEDUSA_ADMIN_KEY: key } = process.env
    if (!url || !key) throw new Error("MEDUSA_URL or MEDUSA_ADMIN_KEY is missing")
    const answer = await fetch(`${url.replace(/\/+$/, "")}/admin/orders/${encodeURIComponent(id)}?${new URLSearchParams({ fields: FIELDS })}`,
      { headers: { authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` }, redirect: "error", signal: AbortSignal.timeout(8000) })
    if (answer.status === 404) return null
    if (!answer.ok) throw new Error(`Medusa answered ${answer.status}`)
    return factsOf(((await answer.json()) as { order?: unknown }).order)
  }
}
