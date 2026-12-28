import { z } from "zod"

/**
 * One order as its sellers have it, for the customer's own pages. The shop's server asks the dashboard's, which asks the
 * back end (backend/src/parts/customers.ts). Both sides read this file. No name, address or email goes either way.
 * How it works: docs/architecture/ORDER-PARTS.md.
 */
const shop = z.string().regex(/^[a-z0-9-]{1,100}$/), order = z.string().regex(/^[\w-]{1,100}$/), part = z.string().regex(/^prt_[0-9a-f-]{36}$/)
const lines = z.array(z.object({ line: z.string().min(1).max(100), pieces: z.int().min(1).max(1e6) }))
export const REASONS = ["mind", "faulty", "wrong", "damaged", "other"] as const
/** What may be asked, by the last part of its address. The shop has checked that this visitor may see the order. */
export const ASKS = {
  look: z.strictObject({ shop, order }),
  /** `key`: made by the page with the form, so that a form sent twice asks once. */
  return: z.strictObject({ shop, order, part, lines: lines.min(1).max(200), reason: z.enum(REASONS), condition: z.enum(["not_here", "unopened", "opened", "damaged"]).optional(), note: z.string().max(1000).optional(), key: z.uuid() }),
}
export type Ask = keyof typeof ASKS
export const STATES = ["waiting", "ready", "sent", "delivered", "closed", "cancelled"] as const
const seen = z.object({
  id: part, seller: z.string(), own: z.boolean(), state: z.enum(STATES), deliveryBy: z.string().nullable(),
  /** `back`: so many can still be sent back. */ lines: z.array(z.object({ line: z.string(), pieces: z.int(), back: z.int() })),
  parcels: z.array(z.object({ lines, carrier: z.string().nullable(), tracking: z.string().nullable(), state: z.enum(["sent", "delivered"]), at: z.iso.datetime() })),
  returns: z.array(z.object({ id: z.string(), lines, state: z.enum(["asked", "agreed", "refused", "received", "settled", "withdrawn"]), answer: z.string().nullable(), at: z.iso.datetime() })),
  /** In the smallest unit of the money. */ refunded: z.int(), returnable: z.boolean(), returnUntil: z.iso.datetime().nullable(),
})
export type Seen = z.infer<typeof seen>
export const seenShape = z.object({ parts: z.array(seen) })
