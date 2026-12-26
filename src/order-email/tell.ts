import type { Storefront } from "@/lib/config"
import { placedOrder } from "@/lib/medusa"
import { stateOf, unpaidMomo } from "@/lib/momo"
import { soldBy } from "@/lib/sold-by"
import { letter } from "./letter"
import { once } from "./once"
import { notSent, post } from "./post"

/** On the way back from paying, only a new order gets an email: a page opened again days later, after a restart, must not send one. */
const NEW = 10 * 60_000

/**
 * Sends a customer the one email about their order. Two things can ask for it: Medusa's notice, and
 * the customer coming back from paying. Whoever is first sends it. `channel` is the sales channel
 * the notice named. "failed" means it surely was not sent, so asking again is safe.
 */
export async function emailOrder(shop: Storefront, id: string, from: { channel?: string | null } | "customer"): Promise<"sent" | "busy" | "failed"> {
  const to = shop.orderEmails
  if (!to) return "sent"
  const log = (event: string, reason?: string) => console[event === "order_email_sent" ? "log" : "error"](JSON.stringify({ event, storefront: shop.id, order: id, reason }))
  try {
    return await once(`${shop.id}|${id}`, async () => {
      const o = await placedOrder(shop, id)
      if (!o) { log("order_email_failed", "Medusa does not know this order"); return false }
      if (from === "customer" && !(Date.now() - Date.parse(o.created_at ?? "") < NEW)) return true
      // Another shop's order: asking again changes nothing. Without a tag, the sales channel says whose it is.
      const ours = o.metadata?.storefront ? o.metadata.storefront === shop.id : from === "customer" || (Boolean(from.channel) && from.channel === shop.medusa.salesChannelId)
      if (!ours || !o.email) { log("order_email_skipped", "not an order of this shop"); return true }
      // Made before it is paid. Once it is cancelled there is nothing left to ask for.
      const momo = await unpaidMomo(shop, o), unpaid = Boolean(momo && !/^(rejected|over)$/.test(stateOf(momo, o.payment_status)))
      if (momo && !unpaid) { log("order_email_skipped", "cancelled before it was paid"); return true }
      try {
        await post(shop, to, id, o.email, letter(shop, o, await soldBy(shop, o), { unpaid }))
        log("order_email_sent")
      } catch (error) {
        const { code, responseCode } = error as { code?: string; responseCode?: number }, reason = [code, responseCode].filter(Boolean).join(" ")
        // An address that is refused for good stays refused.
        if (notSent(error) && !(code === "EENVELOPE" && (responseCode ?? 0) >= 500)) { log("order_email_failed", reason); return false }
        log(notSent(error) ? "order_email_refused" : "order_email_unsure", reason)
      }
      return true
    })
  } catch (error) {
    log("order_email_failed", (error as { code?: string }).code ?? (error as Error).name)
    return "failed"
  }
}
