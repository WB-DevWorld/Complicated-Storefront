import { z } from "zod"
import { kind, NotYet } from "./kind.js"

const place = z.object({ id: z.string(), metadata: z.record(z.string(), z.unknown()).nullish() })

/** Where a store's goods are counted and sent from. Its id here is the store's. */
export const stockPlaceKind = kind({
  name: "stock-place",
  facts: z.strictObject({ name: z.string().min(1).max(120), country: z.string().regex(/^[a-z]{2}$/), city: z.string().max(120).nullable() }),
  async put({ id, facts: { name, country, city }, had, linked, medusa }) {
    const channel = await linked("channel", id)
    if (!channel) throw new NotYet("The store has no sales channel yet")
    const body = { name: `${name} (${id})`, address: { address_1: city ?? name, country_code: country, ...(city ? { city } : {}) }, metadata: { core_store: id } }
    const found = had ?? z.array(place).parse((await medusa.get("stock-locations", { q: id, fields: "id,metadata", limit: "100" })).stock_locations).find((p) => p.metadata?.core_store === id)?.id
    const { id: number } = place.parse((await medusa.post(found ? `stock-locations/${encodeURIComponent(found)}` : "stock-locations", body)).stock_location)
    await medusa.post(`stock-locations/${encodeURIComponent(number)}/sales-channels`, { add: [channel] })
    return { medusa: number }
  },
})
