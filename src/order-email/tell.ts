import type { Storefront } from "@/lib/config"
import { pickedUp } from "@/lib/delivery"
import { placedOrder } from "@/lib/medusa"
import { stateOf, unpaidMomo } from "@/lib/momo"
import { soldBy } from "@/lib/sold-by"
import { handOver, handsOver, surelyNotKept } from "./hand-over"
import { letter, readyLetter } from "./letter"
import { marked, once } from "./once"
import { type Letter, notSent, post } from "./post"

/** On the way back from paying, only a new order gets an email: a page opened again days later, after a restart, must not send one. */
const NEW = 10 * 60_000

type Said = "sent" | "busy" | "failed"
type Found = NonNullable<Awaited<ReturnType<typeof placedOrder>>>
/** What to write, or why nothing is written. `again`: it may be right a moment later, so Medusa may ask again. */
type Plan = { letter: Letter & { html: string } } | { skip: string } | { again: string }

/** Another shop's order isn't ours to write about. Without a tag, the sales channel says whose it is. */
const isOurs = (shop: Storefront, o: Found, from: { channel?: string | null } | "customer") =>
  o.metadata?.storefront ? o.metadata.storefront === shop.id : from === "customer" || (Boolean(from.channel) && from.channel === shop.medusa.salesChannelId)

/** One email for one `key`, never two. "failed" means it surely was not sent, so asking again is safe. */
async function tell(shop: Storefront, id: string, key: string, kind: "order" | "ready", from: { channel?: string | null } | "customer", plan: (o: Found) => Promise<Plan>): Promise<Said> {
  const to = shop.orderEmails
  if (!to) return "sent"
  const log = (event: string, reason?: string) => console[["order_email_sent", "order_email_handed_over"].includes(event) ? "log" : "error"](JSON.stringify({ event, storefront: shop.id, order: id, ...(kind === "ready" ? { kind } : {}), reason }))
  try {
    return await once(`${shop.id}|${key}`, async () => {
      const o = await placedOrder(shop, id, { parcels: kind === "ready" })
      if (!o) { log("order_email_failed", "Medusa does not know this order"); return false }
      if (from === "customer" && !(Date.now() - Date.parse(o.created_at ?? "") < NEW)) return true
      // Asking again changes nothing.
      if (!isOurs(shop, o, from) || !o.email) { log("order_email_skipped", "not an order of this shop"); return true }
      const what = await plan(o)
      if ("again" in what) { log("order_email_failed", what.again); return false }
      if ("skip" in what) { log("order_email_skipped", what.skip); return true }
      // Nobody knows whether the back end has it, so from then on only the back end may send it, whatever the settings say.
      const handed = `${shop.id}|${key}|handed`
      if (handsOver(shop)) {
        try { await handOver(shop, key, o.email, what.letter) } catch (error) {
          if (!surelyNotKept(error)) await once(handed, async () => true)
          log("order_email_failed", (error as Error).message)
          return false
        }
        log("order_email_handed_over")
        return true
      }
      if (await marked(handed)) { log("order_email_unsure", "It was given to the back end before, without an answer"); return true }
      try {
        await post(shop, to, key, o.email, what.letter)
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

/**
 * Sends a customer the one email about their order. Two things can ask for it: Medusa's notice, and
 * the customer coming back from paying. Whoever is first sends it. `channel` is the sales channel
 * the notice named.
 */
export const emailOrder = (shop: Storefront, id: string, from: { channel?: string | null } | "customer") => tell(shop, id, id, "order", from, async (o) => {
  // Made before it is paid. Once it is cancelled there is nothing left to ask for.
  const momo = await unpaidMomo(shop, o), unpaid = Boolean(momo && !/^(rejected|over)$/.test(stateOf(momo, o.payment_status)))
  if (momo && !unpaid) return { skip: "cancelled before it was paid" }
  return { letter: letter(shop, o, await soldBy(shop, o), { unpaid }) }
})

/**
 * Tells a customer that goods stand ready for them: once for each time staff set some aside, so an
 * order collected in two parts gets two. Staff may have taken them back, or handed them over, since
 * Medusa's notice left.
 */
export const emailReady = (shop: Storefront, id: string, parcel: string, from: { channel?: string | null }) => tell(shop, id, `${id}|ready|${parcel}`, "ready", from, async (o) => {
  const found = o.fulfillments?.find((f) => f.id === parcel)
  if (!found) return { again: "Medusa does not know these goods" }
  if (!found.metadata?.cetech_ready_to_collect || !pickedUp(o)) return { skip: "nobody said that a customer can come for it" }
  if (found.canceled_at || found.delivered_at) return { skip: "taken back or collected already" }
  return { letter: readyLetter(shop, o, await soldBy(shop, o)) }
})
