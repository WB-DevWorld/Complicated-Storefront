import { createHmac, timingSafeEqual } from "node:crypto"
import { z } from "zod"

/** How Medusa signs its notices (CETECH_Medusa, src/lib/bridge-webhook.ts). The shop checks the same form in src/order-email/notice.ts. */
const MAX_AGE = 300
export const LEAST_KEY = 32
export const sign = (key: string, time: string, body: string) => createHmac("sha256", key).update(`${time}.${body}`, "utf8").digest("base64")

export function genuine(key: string, time: string, signature: string, body: string, now = Date.now()) {
  if (!/^\d{1,12}$/.test(time) || Math.abs(now / 1000 - Number(time)) > MAX_AGE) return false
  const good = Buffer.from(sign(key, time, body)), given = Buffer.from(signature)
  return good.length === given.length && timingSafeEqual(good, given)
}

const notice = z.object({ id: z.string().min(1).max(100), topic: z.string().min(1).max(100), order: z.object({ id: z.string().regex(/^\w+$/).max(100), /** Only says whose turn it is to be read. */ sales_channel_id: z.string().max(100).nullish() }) })
export function noticeOf(body: string) {
  try { return notice.safeParse(JSON.parse(body)).data ?? null } catch { return null }
}
