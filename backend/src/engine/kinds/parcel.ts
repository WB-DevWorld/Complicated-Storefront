import { z } from "zod"
import type { MedusaAdmin } from "../medusa.js"
import { kind } from "./kind.js"

const time = z.string().nullish(), order = z.object({ fulfillments: z.array(z.object({ id: z.string(), shipped_at: time, delivered_at: time, canceled_at: time, metadata: z.record(z.string(), z.unknown()).nullish() })).nullish() })
const parcels = async (medusa: MedusaAdmin, id: string) => order.parse((await medusa.get(`orders/${encodeURIComponent(id)}`, { fields: "id,fulfillments.id,fulfillments.shipped_at,fulfillments.delivered_at,fulfillments.canceled_at,fulfillments.metadata" })).order).fulfillments ?? []

/** Goods that one seller sent: a fulfilment in Medusa, with some lines of the order. Its id here is that of the parcel in `parts`. */
export const parcelKind = kind({
  name: "parcel",
  facts: z.strictObject({ order: z.string(), /** Medusa's number of the chosen delivery. */ option: z.string().nullable(), lines: z.array(z.strictObject({ line: z.string(), pieces: z.int().positive() })).min(1), tracking: z.string().max(200).nullable(), delivered: z.boolean() }),
  async put({ id, facts: { order, option, lines, tracking, delivered }, medusa }) {
    const at = `orders/${encodeURIComponent(order)}/fulfillments`, items = lines.map((l) => ({ id: l.line, quantity: l.pieces })), find = async () => (await parcels(medusa, order)).find((f) => f.metadata?.core_parcel === id && !f.canceled_at)
    let is = await find()
    if (!is) {
      // Customers hear from us, not from Medusa.
      await medusa.post(at, { items, ...(option ? { shipping_option_id: option } : {}), metadata: { core_parcel: id }, no_notification: true })
      is = await find()
      if (!is) throw new Error("Medusa made the parcel and doesn't show it")
    }
    const one = `${at}/${encodeURIComponent(is.id)}`
    if (!is.shipped_at && !is.delivered_at) await medusa.post(`${one}/shipments`, { items, ...(tracking ? { labels: [{ tracking_number: tracking, tracking_url: "", label_url: "" }] } : {}), no_notification: true })
    if (delivered && !is.delivered_at) await medusa.post(`${one}/mark-as-delivered`, { no_notification: true })
    return { medusa: is.id }
  },
})
