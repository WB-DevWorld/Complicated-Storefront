import { createHash } from "node:crypto"
import type { Storefront } from "@/lib/config"
import { togetherAtMost } from "@/lib/shared-count"
import type { Newsletter } from "./service"

/**
 * Anybody can type anybody's address here, so few emails go to one address, and few for one visitor.
 * Counted over all copies of the shop (shared-count.ts). Only a mark of the address is held.
 */
const HOUR = 3_600_000
const perAddress = togetherAtMost("newsletter-address", 24 * HOUR), perVisitor = togetherAtMost("newsletter-visitor", HOUR), perShop = togetherAtMost("newsletter-shop", 24 * HOUR)
export type Verdict = "send" | "quiet" | "wait" | "full"

export async function mayAsk(shop: Storefront, n: Newsletter, email: string, visitor: string | null, now = Date.now()): Promise<Verdict> {
  if (visitor && !await perVisitor(`${shop.id}|${visitor}`, 10, now)) return "wait"
  // ama+1@ and ama+2@ are one inbox.
  const inbox = email.toLowerCase().replace(/\+[^@]*@/, "@")
  // The page says the same as when an email was sent, so it tells nobody who asked before.
  if (!await perAddress(createHash("sha256").update(`${shop.id}|${inbox}`).digest("base64url"), 2, now)) return "quiet"
  return await perShop(shop.id, n.dailyLimit, now) ? "send" : "full"
}
