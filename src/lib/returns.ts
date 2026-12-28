import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { once } from "@/order-email/once"
import { type OrderEmail, post } from "@/order-email/post"
import { secret, type Storefront } from "./config"
import { kindOf, type Line, type PastOrder } from "./medusa"
import { stillOpen } from "./order-link"
import { tellStaff } from "./help"
import { goTo, type place } from "./page"
import { askSeller, type Part, partsOf } from "./order-parts"
import { begin, samePrint, talkLink } from "./requests"
import { seal, unseal } from "./session"
import { text } from "./text"
import { lock, ROOM, unlock } from "./typed"

/**
 * A customer asks to return goods, and the shop's staff get it as an email. It is a question: the shop
 * changes nothing in Medusa and promises nothing. Medusa's own `POST /store/returns` is not used,
 * because it makes the return itself at once, with a delivery for it, before anybody has decided.
 */
type Where = ReturnType<typeof place>
export type Returnable = Pick<PastOrder, "id" | "display_id" | "created_at" | "payment_status"> & { items: Line[] }
export const REASONS = ["mind", "faulty", "wrong", "late", "damaged"] as const
export type Reason = (typeof REASONS)[number]
/** How the goods are, as the customer sees them. The first means that nothing has reached them yet. */
export const CONDITIONS = ["not_here", "unopened", "opened", "damaged"] as const
export type Condition = (typeof CONDITIONS)[number]
export const LONGEST_NOTE = 1000
/** How many requests one order may send in a day (the marks of src/order-email/once.ts last that long). */
const MOST = 3

/** Where a request goes. Null when it is off, or when no email could leave. */
export function returnsTo(shop: Storefront): { by: OrderEmail; address: string } | null {
  if (!shop.returnRequests || !shop.orderEmails || !shop.brand.email) return null
  try { secret(shop.orderEmails.passwordEnv, shop) } catch { return null }
  return { by: shop.orderEmails, address: shop.brand.email }
}
/** Whether the page with the form opens at all. Where several businesses sell, the seller is asked, and no email has to leave. */
export const takesReturns = (shop: Storefront) => returnsTo(shop) !== null || (shop.marketplace && shop.returnRequests)
/** For half a year, as long as an order's private link opens. How long goods may come back is in the shop's own terms, and staff decide. */
export const mayAsk = (shop: Storefront, o: Returnable) => Boolean(returnsTo(shop)) && o.items.length > 0 && !/^(canceled|refunded)$/.test(o.payment_status ?? "") && stillOpen(o.created_at)

export type Asked = { lines: { item: Line; quantity: number }[]; reason: Reason; /** Left out when the form didn't say it: a request is never refused for that. */ condition?: Condition; note: string }
/** What the form asks for, or null unless every part of it fits the order. */
export function readReturn(form: FormData, items: Line[]): Asked | null {
  const lines: Asked["lines"] = [], reason = REASONS.find((r) => r === form.get("reason")), condition = CONDITIONS.find((c) => c === form.get("condition")), note = String(form.get("note") ?? "").replace(/\r\n?/g, "\n").trim()
  for (const [name, value] of form) {
    if (!name.startsWith("r.") || value === "" || value === "0") continue
    const item = items.find((i) => i.id === name.slice(2)), quantity = Number(value)
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity || lines.some((l) => l.item === item)) return null
    lines.push({ item, quantity })
  }
  return lines.length && reason && note.length <= LONGEST_NOTE ? { lines, reason, ...(condition ? { condition } : {}), note } : null
}

/** The email to staff, in the shop's own language. No name, address or phone number: those are in Medusa. */
export function staffLetter(shop: Storefront, o: Returnable, { lines, reason, condition, note }: Asked, w: Pick<Where, "lang">, signedIn: boolean) {
  const t = text(shop.defaultLanguage), number = `${t.orderNo} ${o.display_id}`
  const placed = new Date(o.created_at).toLocaleDateString(shop.defaultLanguage, { dateStyle: "long", timeZone: "UTC" })
  return {
    subject: `${shop.name}: ${t.returnMail}, ${number}`,
    text: [t.returnMail, `${number}, ${t.placedOn.toLowerCase()} ${placed}`, "",
      ...lines.map(({ item, quantity }) => `${quantity} / ${item.quantity} × ${[item.product_title, kindOf(item)].filter(Boolean).join(", ")}`), "",
      `${t.returnReason} ${t[`return_${reason}`]}`, ...(condition ? [`${t.returnCondition} ${t[`goods_${condition}`]}`] : []),
      // Marked line by line, so that nothing a customer writes looks like the shop's own words.
      ...(note ? ["", t.returnMailNote, ...note.split("\n").map((l) => `> ${l}`)] : []), "",
      signedIn ? t.returnMailAccount : t.returnMailLink, `${t.returnMailLanguage} ${w.lang}`, t.returnMailAnswer].join("\n"),
  }
}

type Outcome = "sent" | "busy" | "failed" | "enough"
/** Sends it once, however often the same form comes. Only a clear yes of the mail service is "sent". */
async function tell(w: Where, o: Returnable & { email?: string | null }, asked: Asked, signedIn: boolean): Promise<{ how: Outcome; ref?: string | null }> {
  const { shop } = w, to = returnsTo(shop)
  if (!to) return { how: "failed" }
  // Staff read it in the shop's own language, as in the email. The customer sees it again on the page of the conversation.
  const t = text(shop.defaultLanguage), number = String(o.display_id)
  const words = [...asked.lines.map(({ item, quantity }) => `${quantity} / ${item.quantity} × ${[item.product_title, kindOf(item)].filter(Boolean).join(", ")}`), `${t.returnReason} ${t[`return_${asked.reason}`]}`, ...(asked.condition ? [`${t.returnCondition} ${t[`goods_${asked.condition}`]}`] : []), ...(asked.note ? ["", asked.note] : [])].join("\n").slice(0, 4000)
  const list = async () => (o.email ? begin(shop, { same: samePrint("return", o.id, words), kind: "return", topic: "return", name: `${t.orderNo} ${number}`, email: o.email, words, lang: w.lang, country: w.country, order: { number, own: true } }) : null)
  const log = (event: string, reason?: string) => console[reason ? "error" : "log"](JSON.stringify({ event, storefront: shop.id, order: o.id, reason }))
  const key = `return|${shop.id}|${o.id}`, same = createHash("sha256").update(JSON.stringify([asked.lines.map((l) => [l.item.id, l.quantity]).sort(), asked.reason, asked.condition, asked.note])).digest("hex")
  let full = false, ref: string | null = null
  try {
    const answer = await once(`${key}|${same}`, async () => {
      for (let i = 1; i <= MOST; i++) {
        let mine = false
        const place = await once(`${key}|${i}`, async () => {
          mine = true
          ref = await list()
          if (ref) await tellStaff(shop, ref, `${t.returnMail}, ${t.orderNo} ${number}`)
          else await post(shop, to.by, `${key}|${same}`, to.address, staffLetter(shop, o, asked, w, signedIn), { answerTo: o.email, person: true })
          return true
        })
        if (mine) return place === "sent"
      }
      full = true
      return false
    })
    if (answer === "sent") { log("return_request_sent"); ref ??= await list() }
    return { how: full ? "enough" : answer, ref }
  } catch (error) {
    // Also when nobody knows: staff can see two of one request, and a customer must never wait for an answer to a lost one.
    log("return_request_failed", (error as { code?: string }).code ?? (error as Error).name)
    return { how: "failed" }
  }
}

/**
 * What somebody chose in a request that didn't go out, so that they need not type it again. Like the address form
 * (src/lib/typed.ts) it goes back to their own browser only, encrypted, for a short while, and opens for this order alone.
 */
const KEEP = 15 * 60
export type Draft = { fields: Record<string, string>; /** The note had no room, so it has to be written again. */ noteLost?: true }
const cookieOf = (shop: Storefront) => `sf_${shop.id}_return`
const draftScope = (shop: Storefront, o: Pick<Returnable, "id">) => Buffer.from(`${shop.id}|return-draft|${o.id}`)
/** The sealed draft: all of it, or all but the note, or nothing when an order has too many lines. */
export function sealDraft(shop: Storefront, o: Pick<Returnable, "id" | "items">, form: FormData): string | undefined {
  const at = (name: string, most: number) => String(form.get(name) ?? "").replace(/\r\n?/g, "\n").slice(0, most), note = at("note", LONGEST_NOTE)
  // A line left at 0 says nothing, except where the form would start with 1.
  const amounts = o.items.map((i) => [`r.${i.id}`, at(`r.${i.id}`, 10)] as const).filter(([, v]) => v && (v !== "0" || o.items.length === 1))
  const condition = at("condition", 20), fields = { reason: at("reason", 20), ...(condition ? { condition } : {}), ...Object.fromEntries(amounts) }, tries: Draft[] = note ? [{ fields: { ...fields, note } }, { fields, noteLost: true }] : [{ fields }]
  return tries.map((d) => lock(draftScope(shop, o), d)).find((sealed) => sealed.length <= ROOM)
}
export const openDraft = (shop: Storefront, o: Pick<Returnable, "id">, sealed: string | undefined) => unlock<Draft>(draftScope(shop, o), sealed)
export const draftOf = async (shop: Storefront, o: Returnable) => openDraft(shop, o, (await cookies()).get(cookieOf(shop))?.value)
async function keepDraft(shop: Storefront, o: Returnable, form: FormData) {
  const sealed = sealDraft(shop, o, form)
  if (!sealed) return forgetDraft(shop)
  ;(await cookies()).set(cookieOf(shop), sealed, { httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path: shop.publicPath || "/", maxAge: KEEP })
}
async function forgetDraft(shop: Storefront) {
  const jar = await cookies()
  if (jar.has(cookieOf(shop))) jar.set(cookieOf(shop), "", { path: shop.publicPath || "/", maxAge: 0 })
}

const scope = (shop: Storefront, o: Returnable) => `${shop.id}|return|${o.id}`
/** Signed, so a link somebody else made can't show a request that was never sent. */
export const wasSent = (shop: Storefront, o: Returnable, sent: string | undefined) => unseal(scope(shop, o), sent) !== undefined

/** Answers the form of either page. `here` is that page's address. */
export async function takeReturn(w: Where, o: Returnable & { email?: string | null }, form: FormData, here: string, signedIn: boolean) {
  const { shop } = w, asked = readReturn(form, o.items)
  if (asked) {
    const { how, ref } = await tell(w, o, asked, signedIn)
    if (how === "sent") { await forgetDraft(shop); return goTo(ref ? `${w.url}/help/talk/${talkLink(shop, ref)}?new=1` : `${here}?sent=${encodeURIComponent(seal(scope(shop, o), "yes"))}`) }
    await keepDraft(shop, o, form)
    return goTo(`${here}?error=return_${how}`)
  }
  await keepDraft(shop, o, form)
  return goTo(`${here}?error=return_details`)
}

/** The lines of one seller's part that can still come back, with so many of each as can. */
export const canGoBack = (p: Part): Line[] => p.items.flatMap((i) => { const quantity = p.known?.lines.find((l) => l.line === i.id)?.back ?? 0; return quantity > 0 ? [{ ...i, quantity }] : [] })
/** The same for one seller's part, which goes to that seller. `here` is the form's page. A form sent again with the same `key` asks once. */
export async function takeSellerReturn(w: Where, o: Returnable, part: Part, form: FormData, here: string) {
  const { shop } = w, id = part.known!.id, own = { ...o, items: canGoBack(part) }, asked = readReturn(form, own.items), key = String(form.get("key") ?? ""), to = (more: Record<string, string>) => goTo(`${here}?${new URLSearchParams({ part: id, ...more })}`)
  if (!asked || !UUID.test(key)) { await keepDraft(shop, own, form); return to({ error: "return_details" }) }
  const { lines, reason, condition, note } = asked
  const how = await askSeller(shop, { order: o.id, part: id, lines: lines.map((l) => ({ line: l.item.id, pieces: l.quantity })), reason: reason === "late" ? "other" : reason, ...(condition ? { condition } : {}), ...(note ? { note } : {}), key })
  if (how === "sent") { await forgetDraft(shop); return to({ sent: seal(scope(shop, o), "yes") }) }
  await keepDraft(shop, own, form)
  // Nobody knows whether it arrived: the page sends the same key again.
  return to(how === "failed" ? { error: "return_failed", again: key } : { error: "return_over" })
}
export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** The form of either kind. One that names a part goes to its seller, and never to staff instead. */
export async function answerReturn(w: Where, o: Returnable & Pick<PastOrder, "currency_code"> & { email?: string | null }, form: FormData, here: string, signedIn: boolean) {
  const asked = w.shop.marketplace && form.get("part")
  if (!asked) return mayAsk(w.shop, o) ? takeReturn(w, o, form, here, signedIn) : goTo(here)
  const part = (await partsOf(w.shop, o))?.find((p) => p.known?.id === asked)
  if (part) return w.shop.returnRequests ? takeSellerReturn(w, o, part, form, here) : goTo(here)
  await keepDraft(w.shop, o, form)
  return goTo(`${here}?${new URLSearchParams({ part: String(asked), error: "return_failed", again: String(form.get("key") ?? "") })}`)
}
