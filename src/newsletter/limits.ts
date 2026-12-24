import { createHash } from "node:crypto"
import type { Storefront } from "@/lib/config"
import { atMost } from "@/lib/limit"
import type { Newsletter } from "./service"

/**
 * Anybody can type anybody's address here, so few emails go to one address, and few for one visitor.
 * Each server counts for itself, and a restart starts again. Only a mark of the address is held, in memory.
 */
const HOUR = 3_600_000
const perAddress = atMost(24 * HOUR), perVisitor = atMost(HOUR), perShop = atMost(24 * HOUR)
export type Verdict = "send" | "quiet" | "wait" | "full"

export function mayAsk(shop: Storefront, n: Newsletter, email: string, visitor: string | null, now = Date.now()): Verdict {
  if (visitor && !perVisitor(`${shop.id}|${visitor}`, 10, now)) return "wait"
  // ama+1@ and ama+2@ are one inbox.
  const inbox = email.toLowerCase().replace(/\+[^@]*@/, "@")
  // The page says the same as when an email was sent, so it tells nobody who asked before.
  if (!perAddress(createHash("sha256").update(`${shop.id}|${inbox}`).digest("base64url"), 2, now)) return "quiet"
  return perShop(shop.id, n.dailyLimit, now) ? "send" : "full"
}
