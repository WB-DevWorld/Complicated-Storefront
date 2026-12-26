import { createHmac, timingSafeEqual } from "node:crypto"
import { z } from "zod"

/**
 * Medusa's notice that an order was placed, or is ready to collect: the order's id and no details of the customer. Signed as
 * it signs those to the Commerce Bridge (CETECH_Medusa, src/lib/bridge-webhook.ts), with the time
 * inside, so an old one can't be sent again by somebody else.
 */
const MAX_AGE = 300
const notice = z.object({ topic: z.string(), order: z.object({ id: z.string().regex(/^\w+$/).max(100), sales_channel_id: z.string().nullish() }),
  /** With `order.ready_to_collect`: the goods that staff set aside. */
  fulfillment_id: z.string().regex(/^\w+$/).max(100).optional() })
export type Notice = z.infer<typeof notice>

export const sign = (key: string, time: string, body: string) => createHmac("sha256", key).update(`${time}.${body}`, "utf8").digest("base64")
export function genuine(key: string, headers: Headers, body: string, now = Date.now()) {
  const time = headers.get("x-medusa-timestamp") ?? ""
  if (!/^\d{1,12}$/.test(time) || Math.abs(now / 1000 - Number(time)) > MAX_AGE) return false
  const good = Buffer.from(sign(key, time, body)), given = Buffer.from(headers.get("x-medusa-signature") ?? "")
  return good.length === given.length && timingSafeEqual(good, given)
}
export function noticeOf(body: string): Notice | null {
  try { return notice.safeParse(JSON.parse(body)).data ?? null } catch { return null }
}
