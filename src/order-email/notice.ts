import { createHmac, timingSafeEqual } from "node:crypto"
import { z } from "zod"

/**
 * Medusa's notice that an order was placed, is ready to collect, or that something else happened to it: the order's id and no details of the customer. Signed as
 * it signs those to the Commerce Bridge (CETECH_Medusa, src/lib/bridge-webhook.ts), with the time
 * inside, so an old one can't be sent again by somebody else.
 */
const MAX_AGE = 300
const ID = z.string().regex(/^\w+$/).max(100)
const notice = z.object({ topic: z.string(), order: z.object({ id: ID, sales_channel_id: z.string().nullish() }),
  /** The parcel: goods that staff set aside (`order.ready_to_collect`), or sent (`order.sent`). */
  fulfillment_id: ID.optional(),
  payment_id: ID.optional(), refund_id: ID.optional(),
  /** Of a parcel that was sent. Only the notice has it: Medusa gives a shop no parcel's labels. */
  tracking: z.array(z.object({ number: z.string().max(200).nullish(), url: z.string().max(2000).nullish() })).max(20).optional(),
  /** Staff chose not to tell the customer. */
  no_notification: z.boolean().optional() })
export type Notice = z.infer<typeof notice>

export const sign = (key: string, time: string, body: string) => createHmac("sha256", key).update(`${time}.${body}`, "utf8").digest("base64")
export function genuine(key: string, headers: Headers, body: string, now = Date.now()) {
  const time = headers.get("x-medusa-timestamp") ?? ""
  if (!/^\d{1,12}$/.test(time) || Math.abs(now / 1000 - Number(time)) > MAX_AGE) return false
  const good = Buffer.from(sign(key, time, body)), given = Buffer.from(headers.get("x-medusa-signature") ?? "")
  return good.length === given.length && timingSafeEqual(good, given)
}
/** What an email can be about after the order is placed. `about` is the payment, parcel or refund, so that each gets one email. */
export const NEWS = ["paid", "sent", "cancelled", "refunded"] as const
export type News = { kind: (typeof NEWS)[number]; about: string; tracking?: Notice["tracking"] }
export function newsOf({ topic, order, ...n }: Notice): News | null {
  const of = (kind: News["kind"], about: string | undefined, tracking?: News["tracking"]) => (about ? { kind, about, ...(tracking?.length ? { tracking } : {}) } : null)
  if (topic === "order.paid") return of("paid", n.payment_id)
  if (topic === "order.sent") return of("sent", n.fulfillment_id, n.tracking)
  if (topic === "order.canceled") return of("cancelled", order.id)
  return topic === "order.refunded" ? of("refunded", n.refund_id) : null
}
export function noticeOf(body: string): Notice | null {
  try { return notice.safeParse(JSON.parse(body)).data ?? null } catch { return null }
}
