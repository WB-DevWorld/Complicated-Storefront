import { Inject, Injectable } from "@nestjs/common"
import { z } from "zod"
import { Registry } from "../registry/index.js"
import { Medusa, MedusaSaid } from "./medusa.js"

type Doc = Record<string, any>
/** `unmarked`: orders that say no shop count too, because no other shop uses the channel or the platform owner asks. */
type Shop = { channel: string; shop: string; unmarked: boolean }

const OWN = "id,sales_channel_id,metadata,created_at,status,is_draft_order"
const SHORT = `${OWN},display_id,email,currency_code,total,shipping_address.first_name,shipping_address.last_name`
const AMOUNTS = "item_total,shipping_total,discount_total,tax_total"
const ITEMS = "items.product_title,items.title,items.variant_title,items.variant_sku,items.quantity,items.unit_price,items.total,items.detail.fulfilled_quantity"
/** What each of the dashboard's lists needs of an order, and no more. */
export const LISTS = {
  short: SHORT, queues: `${SHORT},shipping_methods.name`, referred: `${SHORT},item_total,item_tax_total,payment_collections.refunded_amount`,
  sheet: `${SHORT},${AMOUNTS},${ITEMS},shipping_methods.name,shipping_address.phone,shipping_address.city,shipping_address.province,shipping_address.country_code`,
}
const FULL = `${SHORT},${AMOUNTS},credit_line_total,${ITEMS},items.variant.metadata,shipping_methods.name,shipping_methods.total,shipping_address.company,shipping_address.phone,shipping_address.address_1,shipping_address.address_2,shipping_address.city,shipping_address.province,shipping_address.postal_code,shipping_address.country_code,payment_collections.payments.provider_id,promotions.code,fulfillments.canceled_at,fulfillments.metadata`

// Whatever else Medusa sends, such as the rest of an order's notes, is dropped here. The dashboard reads the values as it did before.
const any = z.unknown().optional(), each = <T extends z.ZodRawShape>(shape: T) => z.array(z.object(shape)).nullish()
const passed = z.object({
  id: z.string(), created_at: z.string(), sales_channel_id: any, is_draft_order: any, metadata: z.object({ storefront: any, referral_code: any }).nullish(), display_id: any, status: any, payment_status: any, fulfillment_status: any, email: any, currency_code: any,
  total: any, item_total: any, item_tax_total: any, shipping_total: any, discount_total: any, tax_total: any, credit_line_total: any,
  shipping_address: z.object({ first_name: any, last_name: any, company: any, phone: any, address_1: any, address_2: any, city: any, province: any, postal_code: any, country_code: any }).nullish(),
  items: each({ product_title: any, title: any, variant_title: any, variant_sku: any, /** An outside business's own code for it. */ variant: z.object({ metadata: z.object({ core: z.object({ code: any }).nullish() }).nullish() }).nullish(), quantity: any, unit_price: any, total: any, detail: z.object({ fulfilled_quantity: any }).nullish() }),
  shipping_methods: each({ name: any, total: any }), payment_collections: each({ captured_amount: any, refunded_amount: any, payments: each({ provider_id: any }) }), promotions: each({ code: any }),
  fulfillments: each({ canceled_at: any, metadata: z.object({ cetech_ready_to_collect: any }).nullish() }),
})
function pass(o: Doc) {
  const read = passed.safeParse(o)
  if (read.success) return read.data
  // Its number says which one a person must look at.
  console.error(JSON.stringify({ event: "order_not_understood", order: o.id })); throw new Error("An order can't be understood")
}

/** Whatever Medusa sends, only this shop's orders get past here. The dashboard has the same rule (dashboard/src/orders.ts). */
export function isMine({ channel, shop, unmarked }: Shop, o: Doc) {
  if (o.sales_channel_id !== channel || o.is_draft_order === true) return false
  const mark = o.metadata?.storefront
  return mark === undefined || mark === null || mark === "" ? unmarked : mark === shop
}

const BATCH = 100
/** One question looks at this many orders and takes this long at most. Whoever reads more goes on from there. */
const MOST = 2000, LONGEST = 20_000
type Wanted = { list: keyof typeof LISTS; status?: string; number?: number; from?: string; before?: string; enough?: number }
/** Why there are no orders in the answer. The dashboard has the words for it. */
type Failed = { failed: "unset" | "refused" | "away" }

/** The orders that staff see in the dashboard, asked from Medusa each time. Customers' names and addresses pass through: nothing here is kept or logged. */
@Injectable()
export class StaffOrders {
  constructor(@Inject(Medusa) private readonly medusa: Medusa, @Inject(Registry) private readonly registry: Registry) {}

  async list(shop: Shop, wanted: Wanted) { await this.registry.sameBusiness(shop.shop, shop.channel); return this.told(() => this.walk(shop, wanted)) }
  async one(shop: Shop, id: string) { await this.registry.sameBusiness(shop.shop, shop.channel); return this.told(async () => ({ order: await this.read(shop, id) })) }

  private async told<T>(work: () => Promise<T>): Promise<T | Failed> {
    if (!process.env.MEDUSA_URL || !process.env.MEDUSA_ADMIN_KEY) return { failed: "unset" }
    try { return await work() } catch (error) {
      const status = error instanceof MedusaSaid ? error.status : 0
      console.error(JSON.stringify({ event: "medusa_failed", about: "orders", status }))
      return { failed: status === 401 || status === 403 ? "refused" : "away" }
    }
  }
  private async rows(query: Record<string, string>): Promise<Doc[]> {
    const rows = (await this.medusa.ask("orders", query))?.orders
    if (!Array.isArray(rows)) throw new Error("Medusa sent no list of orders")
    return rows
  }

  /** Null when there is no such order, and just the same when it is another shop's. */
  private async read(shop: Shop, id: string) {
    // Medusa gives one order to whoever knows its number, whatever its channel. So its list is asked first whether this channel has it.
    const [own] = await this.rows({ fields: OWN, limit: "1", "id[]": id, "sales_channel_id[]": shop.channel })
    if (own?.id !== id || !isMine(shop, own)) return null
    const o = (await this.medusa.ask(`orders/${encodeURIComponent(id)}`, { fields: FULL }))?.order as Doc | undefined
    return o && o.id === id && isMine(shop, o) ? pass(o) : null
  }

  /**
   * This shop's orders, newest first. `on` is where to go on: the time of the last order looked at.
   * Medusa knows no filter for a shop's mark or for exactly one order number, so both are done here.
   * What Medusa is asked for is checked again too.
   */
  private async walk(shop: Shop, { list, status, number, from, before, enough = Infinity }: Wanted) {
    const found = new Map<string, Doc>(), end = Date.now() + LONGEST
    let last: string | undefined
    for (let offset = 0; ; offset += BATCH) {
      if (offset >= MOST || Date.now() > end) break
      const rows = await this.rows({ "sales_channel_id[]": shop.channel, order: "-created_at", limit: String(BATCH), offset: String(offset), fields: LISTS[list],
        ...(status ? { status } : {}), ...(number ? { q: String(number) } : {}), ...(from ? { "created_at[$gte]": from } : {}), ...(before ? { "created_at[$lt]": before } : {}) })
      for (const o of rows) {
        const at = String(o.created_at)
        // Orders of the same moment stay together, or the next page would miss one.
        if (found.size >= enough && at !== last) return { orders: [...found.values()], on: last }
        last = at
        if (!isMine(shop, o) || (status && o.status !== status) || (number && Number(o.display_id) !== number) || (from && Date.parse(at) < Date.parse(from)) || (before && Date.parse(at) >= Date.parse(before))) continue
        found.set(String(o.id), pass(o))
      }
      if (rows.length < BATCH) return { orders: [...found.values()] }
    }
    return { orders: [...found.values()], on: last }
  }
}
