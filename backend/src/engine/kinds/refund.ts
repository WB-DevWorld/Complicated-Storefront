import { z } from "zod"
import { decimalsOf, minorOf } from "../../platform/index.js"
import { NotTaken } from "../medusa.js"
import { kind } from "./kind.js"

const num = z.union([z.number(), z.string()]).transform(Number), many = <T extends z.ZodType>(of: T) => z.array(of).nullish().transform((x) => x ?? [])
const order = z.object({
  payment_collections: many(z.object({ payments: many(z.object({ id: z.string(), captures: many(z.object({ amount: num })), refunds: many(z.object({ id: z.string(), amount: num, idempotency_key: z.string().nullish(), status: z.string().nullish() })) })) })),
  items: many(z.object({ id: z.string(), quantity: num, detail: z.object({ fulfilled_quantity: num }).nullish(), variant: z.object({ inventory_items: many(z.object({ inventory_item_id: z.string(), required_quantity: num })) }).nullish() })),
})
const FIELDS = "id,payment_collections.payments.id,payment_collections.payments.captures.amount,payment_collections.payments.refunds.id,payment_collections.payments.refunds.amount,payment_collections.payments.refunds.idempotency_key,payment_collections.payments.refunds.status,items.id,items.quantity,items.detail.fulfilled_quantity,items.variant.inventory_items.inventory_item_id,items.variant.inventory_items.required_quantity"
const reservations = z.array(z.object({ id: z.string(), inventory_item_id: z.string(), quantity: num }))

/** Money that goes back for one seller's part of an order. Its id here is that of the refund in `parts`, and Medusa's key: Paystack is asked once. */
export const refundKind = kind({
  name: "refund",
  facts: z.strictObject({ order: z.string(), currency: z.string().regex(/^[A-Z]{3}$/), minor: z.int().positive(), /** Pieces of these lines will never be sent, all refunds together. */ never: z.array(z.strictObject({ line: z.string(), pieces: z.int().positive() })) }),
  async put({ id, facts: { order: number, currency, minor, never }, medusa }) {
    const read = async () => order.parse((await medusa.get(`orders/${encodeURIComponent(number)}`, { fields: FIELDS })).order), made = (o: z.output<typeof order>) => o.payment_collections.flatMap((c) => c.payments).flatMap((p) => p.refunds).find((r) => r.idempotency_key === id)?.id
    const o = await read()
    if (!made(o)) {
      const left = (p: (typeof o)["payment_collections"][number]["payments"][number]) => minorOf(p.captures.reduce((n, c) => n + c.amount, 0) - p.refunds.reduce((n, r) => n + r.amount, 0), currency)
      const from = o.payment_collections.flatMap((c) => c.payments).find((p) => left(p) >= minor)
      if (!from) throw new NotTaken("No payment of this order has so much left")
      await medusa.post(`payments/${encodeURIComponent(from.id)}/refund`, { amount: Number(`${minor}e-${decimalsOf(currency)}`), note: id, idempotency_key: id })
    }
    // What won't be sent goes back on the shelf. The number that stays is worked out anew, so doing it twice changes nothing.
    for (const { line, pieces } of never) {
      const item = o.items.find((i) => i.id === line)
      if (!item) continue
      const keep = Math.max(0, item.quantity - (item.detail?.fulfilled_quantity ?? 0) - pieces)
      for (const r of reservations.parse((await medusa.get("reservations", { line_item_id: line, fields: "id,inventory_item_id,quantity", limit: "50" })).reservations)) {
        const quantity = keep * (item.variant?.inventory_items.find((i) => i.inventory_item_id === r.inventory_item_id)?.required_quantity ?? 1)
        if (quantity === 0) await medusa.delete(`reservations/${encodeURIComponent(r.id)}`)
        else if (quantity < r.quantity) await medusa.post(`reservations/${encodeURIComponent(r.id)}`, { quantity })
      }
    }
    const is = made(await read())
    if (!is) throw new Error("Medusa paid it back and doesn't show it")
    return { medusa: is }
  },
})
