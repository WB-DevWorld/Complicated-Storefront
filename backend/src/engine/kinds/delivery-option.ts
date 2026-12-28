import { z } from "zod"
import type { MedusaAdmin } from "../medusa.js"
import { NotTaken } from "../medusa.js"
import { kind, NotYet } from "./kind.js"

const option = z.object({ id: z.string(), type: z.object({ id: z.string() }).nullish() })
const list = <T extends z.ZodType>(of: T) => z.array(of).nullish().transform((x) => x ?? []), named = z.object({ id: z.string(), name: z.string() })
const place = z.object({ fulfillment_sets: list(named.extend({ service_zones: list(named) })) }), PROVIDER = "manual_manual"
const read = async (medusa: MedusaAdmin, id: string) => place.parse((await medusa.get(`stock-locations/${encodeURIComponent(id)}`, { fields: "id,fulfillment_sets.id,fulfillment_sets.name,fulfillment_sets.service_zones.id,fulfillment_sets.service_zones.name" })).stock_location).fulfillment_sets

/**
 * A way of delivery that one seller offers in one store. In Medusa each has a zone of its own, called by our id, so that
 * one seller's regions never touch another's. It hangs on the seller's shipping profile, so it carries only that seller's goods.
 */
export const deliveryOptionKind = kind({
  name: "delivery-option",
  facts: z.strictObject({
    store: z.string(), place: z.string(), name: z.string().min(1).max(200), description: z.string().max(1000), /** Its end says which way it is: src/lib/delivery.ts of the shop. */ code: z.string().min(1).max(200), pickup: z.boolean(),
    country: z.string().regex(/^[a-z]{2}$/), /** Medusa compares them letter by letter with the address. */ regions: z.array(z.string().min(1).max(100)).max(100),
    currency: z.string().regex(/^[a-z]{3}$/), /** As people write it, 12.5 for 12.50. */ price: z.number().min(0), freeFrom: z.number().positive().nullable(), /** The hour to order by, 17:00, and the weekdays without delivery. */ before: z.string().nullable(), off: z.array(z.string()), live: z.boolean(),
  }),
  async put({ id, facts: f, linked, medusa }) {
    const from = await linked("stock-place", f.store), profile = await linked("shipping-profile", f.place)
    if (!from || !profile) throw new NotYet(from ? "This seller has no goods in Medusa yet" : "The store has no place for its goods yet")
    const type = f.pickup ? "pickup" : "shipping", called = `${f.store} ${type}`, location = `stock-locations/${encodeURIComponent(from)}`
    const set = async () => (await read(medusa, from)).find((s) => s.name === called)
    if (!(await set())) {
      await medusa.post(`${location}/fulfillment-providers`, { add: [PROVIDER] })
      // Another option of the same store may have made it in this very moment: the name can be there only once.
      try { await medusa.post(`${location}/fulfillment-sets`, { name: called, type }) } catch (error) { if (!(error instanceof NotTaken) || !(await set())) throw error }
    }
    const zones = (await set())!, geo = f.regions.length ? f.regions.map((r) => ({ type: "province", country_code: f.country, province_code: r })) : [{ type: "country", country_code: f.country }]
    const its = zones.service_zones.find((z) => z.name === id), at = `fulfillment-sets/${encodeURIComponent(zones.id)}/service-zones`
    await medusa.post(its ? `${at}/${encodeURIComponent(its.id)}` : at, { name: id, geo_zones: geo })
    const zone = its?.id ?? (await set())!.service_zones.find((z) => z.name === id)?.id
    if (!zone) throw new Error("Medusa made the zone and doesn't show it")
    // Prices and rules are always sent whole: Medusa puts them in the place of what was there.
    const words = { label: f.name, description: f.description, code: f.code }, body = { name: f.name, shipping_profile_id: profile, provider_id: PROVIDER, price_type: "flat",
      // The shop reads both: whose goods this is for, because Medusa never tells it a product's profile, and until when to order (src/lib/delivery.ts).
      metadata: { core: { place: f.place }, cetech_delivery: { order_by: f.before, counted_from: "order", closed_weekdays: f.off } },
      prices: [{ currency_code: f.currency, amount: f.price }, ...(f.freeFrom === null ? [] : [{ currency_code: f.currency, amount: 0, rules: [{ attribute: "item_total", operator: "gte", value: f.freeFrom }] }])],
      rules: [{ attribute: "enabled_in_store", operator: "eq", value: String(f.live) }, { attribute: "is_return", operator: "eq", value: "false" }] }
    const [is] = list(option).parse((await medusa.get("shipping-options", { service_zone_id: zone, fields: "id,type.id" })).shipping_options)
    if (!is) return { medusa: option.parse((await medusa.post("shipping-options", { ...body, type: words, service_zone_id: zone })).shipping_option).id }
    await medusa.post(`shipping-options/${encodeURIComponent(is.id)}`, body)
    // Medusa takes new words for the type of an option without an error, and keeps the old ones. They have an address of their own.
    if (is.type) await medusa.post(`shipping-option-types/${encodeURIComponent(is.type.id)}`, words)
    return { medusa: is.id }
  },
})
