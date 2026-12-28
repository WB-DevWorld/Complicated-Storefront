import { anyStorefront, type Storefront } from "@/lib/config"
import { pickedUp } from "@/lib/delivery"
import { momo, placedOrder } from "@/lib/medusa"
import { stateOf, unpaidMomo } from "@/lib/momo"
import { soldBy, soldEach } from "@/lib/sold-by"
import { handOver, handsOver, surelyNotKept } from "./hand-over"
import { letter, newsLetter, readyLetter } from "./letter"
import { marked, once } from "./once"
import type { News } from "./notice"
import { keyOf, kindOf, type Owed, owe, settle } from "./owed"
import { type Letter, notSent, post } from "./post"

/** On the way back from paying, only a new order gets an email: a page opened again days later, after a restart, must not send one. */
const NEW = 10 * 60_000

type Said = "sent" | "busy" | "failed"
type Found = NonNullable<Awaited<ReturnType<typeof placedOrder>>>
/** What to write, or why nothing is written: null when that is nothing special. `again`: it may be right a moment later, so Medusa may ask again. */
type Plan = { letter: Letter & { html: string } } | { skip: string | null } | { again: string }

/** Another shop's order isn't ours to write about. Without a tag, the sales channel says whose it is. */
const isOurs = (shop: Storefront, o: Found, from: { channel?: string | null } | "customer") =>
  o.metadata?.storefront ? o.metadata.storefront === shop.id : from === "customer" || (Boolean(from.channel) && from.channel === shop.medusa.salesChannelId)

/** `at`: when it was first asked for, on another try. */
type Asked = Omit<Owed, "shop" | "at"> & { at?: number }

/** One email for one `key`, never two. "failed" means it surely was not sent, so asking again is safe. */
async function tell(shop: Storefront, asked: Asked, plan: (o: Found) => Promise<Plan>): Promise<Said> {
  const { id, parcel, news, from } = asked, kind = kindOf(asked), key = keyOf(asked), to = shop.orderEmails
  if (!to) return "sent"
  const log = (event: string, reason?: string) => console[["order_email_sent", "order_email_handed_over"].includes(event) ? "log" : "error"](JSON.stringify({ event, storefront: shop.id, order: id, kind, reason }))
  try {
    // Noted before the first try, so that nothing that happens from here on can lose it.
    const first = { shop: shop.id, id, parcel, news, from, at: asked.at ?? Date.now() }, { at } = handsOver(shop) && !(await marked(`${shop.id}|${key}`)) ? await owe(first) : first
    const said = await once(`${shop.id}|${key}`, async () => {
      const o = await placedOrder(shop, id, { whole: Boolean(kind) })
      if (!o) { log("order_email_failed", "Medusa does not know this order"); return false }
      if (from === "customer" && !(at - Date.parse(o.created_at ?? "") < NEW)) return true
      // Asking again changes nothing.
      if (!isOurs(shop, o, from) || !o.email) { log("order_email_skipped", "not an order of this shop"); return true }
      const what = await plan(o)
      if ("again" in what) { log("order_email_failed", what.again); return false }
      if ("skip" in what) { if (what.skip) log("order_email_skipped", what.skip); return true }
      // Nobody knows whether the back end has it, so from then on only the back end may send it, whatever the settings say.
      const handed = `${shop.id}|${key}|handed`
      if (handsOver(shop)) {
        try { await handOver(shop, key, o.email, what.letter, at) } catch (error) {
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
    if (said === "sent") await settle({ shop: shop.id, id, parcel, news })
    return said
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
export const emailOrder = (shop: Storefront, id: string, from: Owed["from"], at?: number) => tell(shop, { id, from, at }, async (o) => {
  // Made before it is paid. Once it is cancelled there is nothing left to ask for.
  const momo = await unpaidMomo(shop, o), unpaid = Boolean(momo && !/^(rejected|over)$/.test(stateOf(momo, o.payment_status)))
  if (momo && !unpaid) return { skip: "cancelled before it was paid" }
  const each = await soldEach(shop, o), sellers = [...new Set(each.values())]
  return { letter: letter(shop, o, sellers, { unpaid, by: shop.marketplace && sellers.length > 1 ? each : undefined }) }
})

/**
 * Tells a customer that goods stand ready for them: once for each time staff set some aside, so an
 * order collected in two parts gets two. Staff may have taken them back, or handed them over, since
 * Medusa's notice left.
 */
export const emailReady = (shop: Storefront, id: string, parcel: string, from: { channel?: string | null }, at?: number) => tell(shop, { id, parcel, from, at }, async (o) => {
  const found = o.fulfillments?.find((f) => f.id === parcel)
  if (!found) return { again: "Medusa does not know these goods" }
  if (!found.metadata?.cetech_ready_to_collect || !pickedUp(o)) return { skip: "nobody said that a customer can come for it" }
  if (found.canceled_at || found.delivered_at) return { skip: "taken back or collected already" }
  return { letter: readyLetter(shop, o, await soldBy(shop, o)) }
})

/**
 * What happened to an order after it was placed. Notices can be late and come in any order, so each email says how the
 * order stands now, and none goes out about something that is over.
 */
export const emailNews = (shop: Storefront, id: string, news: News, from: { channel?: string | null }, at?: number) => tell(shop, { id, news, from, at }, async (o) => {
  const over = o.status === "canceled", sums = (of: "captured_amount" | "refunded_amount") => (o.payment_collections ?? []).reduce((all, c) => all + Number(c[of] ?? 0), 0)
  const paid = sums("captured_amount"), back = sums("refunded_amount")
  if (news.kind === "paid") {
    if (over) return { skip: "cancelled already" }
    if (!paid) return { again: "Medusa does not call this order paid" }
    // Any other way to pay was finished before there was an order, and its first email came at the same moment.
    return (await momo(shop, id, o.email)) ? { letter: newsLetter(shop, o, { kind: "paid" }) } : { skip: null }
  }
  if (news.kind === "sent") {
    const parcel = o.fulfillments?.find((f) => f.id === news.about)
    if (!parcel) return { again: "Medusa does not know this parcel" }
    return over || parcel.canceled_at || parcel.delivered_at || pickedUp(o) ? { skip: "nothing is on its way" } : { letter: newsLetter(shop, o, { kind: "sent", tracking: news.tracking }) }
  }
  if (news.kind === "refunded") return back > 0 ? (over ? { skip: "the email about the cancelling says it" } : { letter: newsLetter(shop, o, { kind: "refunded", back }) }) : { again: "Medusa knows of no refund" }
  return over ? { letter: newsLetter(shop, o, { kind: "cancelled", paid, back, byHand: !paid && Boolean(await momo(shop, id, o.email)) }) } : { again: "Medusa does not call this order cancelled" }
})

/** Tries an email again that is still to be handed over (owed.ts). True once it is settled. */
export async function owedAgain({ shop: name, id, parcel, news, from, at }: Owed) {
  const shop = await anyStorefront(name)
  if (!shop) return false
  if (!shop.orderEmails || (news && !shop.orderEmails.news)) { await settle({ shop: name, id, parcel, news }); return true }
  const channel = from === "customer" ? {} : from
  return (await (news ? emailNews(shop, id, news, channel, at) : parcel ? emailReady(shop, id, parcel, channel, at) : emailOrder(shop, id, from, at))) === "sent"
}
