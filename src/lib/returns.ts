import { createHash } from "node:crypto"
import { once } from "@/order-email/once"
import { type OrderEmail, post } from "@/order-email/post"
import { secret, type Storefront } from "./config"
import { kindOf, type Line, type PastOrder } from "./medusa"
import { stillOpen } from "./order-link"
import { goTo, type place } from "./page"
import { seal, unseal } from "./session"
import { text } from "./text"

/**
 * A customer asks to return goods, and the shop's staff get it as an email. It is a question: the shop
 * changes nothing in Medusa and promises nothing. Medusa's own `POST /store/returns` is not used,
 * because it makes the return itself at once, with a delivery for it, before anybody has decided.
 */
type Where = ReturnType<typeof place>
export type Returnable = Pick<PastOrder, "id" | "display_id" | "created_at" | "payment_status"> & { items: Line[] }
export const REASONS = ["mind", "faulty", "wrong", "late", "damaged"] as const
export type Reason = (typeof REASONS)[number]
export const LONGEST_NOTE = 1000
/** How many requests one order may send in a day (the marks of src/order-email/once.ts last that long). */
const MOST = 3

/** Where a request goes. Null when it is off, or when no email could leave. */
export function returnsTo(shop: Storefront): { by: OrderEmail; address: string } | null {
  if (!shop.returnRequests || !shop.orderEmails || !shop.brand.email) return null
  try { secret(shop.orderEmails.passwordEnv, shop) } catch { return null }
  return { by: shop.orderEmails, address: shop.brand.email }
}
/** For half a year, as long as an order's private link opens. How long goods may come back is in the shop's own terms, and staff decide. */
export const mayAsk = (shop: Storefront, o: Returnable) => Boolean(returnsTo(shop)) && o.items.length > 0 && !/^(canceled|refunded)$/.test(o.payment_status ?? "") && stillOpen(o.created_at)

export type Asked = { lines: { item: Line; quantity: number }[]; reason: Reason; note: string }
/** What the form asks for, or null unless every part of it fits the order. */
export function readReturn(form: FormData, items: Line[]): Asked | null {
  const lines: Asked["lines"] = [], reason = REASONS.find((r) => r === form.get("reason")), note = String(form.get("note") ?? "").replace(/\r\n?/g, "\n").trim()
  for (const [name, value] of form) {
    if (!name.startsWith("r.") || value === "" || value === "0") continue
    const item = items.find((i) => i.id === name.slice(2)), quantity = Number(value)
    if (!item || !Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity || lines.some((l) => l.item === item)) return null
    lines.push({ item, quantity })
  }
  return lines.length && reason && note.length <= LONGEST_NOTE ? { lines, reason, note } : null
}

/** The email to staff, in the shop's own language. No name, address or phone number: those are in Medusa. */
export function staffLetter(shop: Storefront, o: Returnable, { lines, reason, note }: Asked, w: Pick<Where, "lang">, signedIn: boolean) {
  const t = text(shop.defaultLanguage), number = `${t.orderNo} ${o.display_id}`
  const placed = new Date(o.created_at).toLocaleDateString(shop.defaultLanguage, { dateStyle: "long", timeZone: "UTC" })
  return {
    subject: `${shop.name}: ${t.returnMail}, ${number}`,
    text: [t.returnMail, `${number}, ${t.placedOn.toLowerCase()} ${placed}`, "",
      ...lines.map(({ item, quantity }) => `${quantity} / ${item.quantity} × ${[item.product_title, kindOf(item)].filter(Boolean).join(", ")}`), "",
      `${t.returnReason} ${t[`return_${reason}`]}`,
      // Marked line by line, so that nothing a customer writes looks like the shop's own words.
      ...(note ? ["", t.returnMailNote, ...note.split("\n").map((l) => `> ${l}`)] : []), "",
      signedIn ? t.returnMailAccount : t.returnMailLink, `${t.returnMailLanguage} ${w.lang}`, t.returnMailAnswer].join("\n"),
  }
}

type Outcome = "sent" | "busy" | "failed" | "enough"
/** Sends it once, however often the same form comes. Only a clear yes of the mail service is "sent". */
async function tell(w: Where, o: Returnable & { email?: string | null }, asked: Asked, signedIn: boolean): Promise<Outcome> {
  const { shop } = w, to = returnsTo(shop)
  if (!to) return "failed"
  const log = (event: string, reason?: string) => console[reason ? "error" : "log"](JSON.stringify({ event, storefront: shop.id, order: o.id, reason }))
  const key = `return|${shop.id}|${o.id}`, same = createHash("sha256").update(JSON.stringify([asked.lines.map((l) => [l.item.id, l.quantity]).sort(), asked.reason, asked.note])).digest("hex")
  let full = false
  try {
    const answer = await once(`${key}|${same}`, async () => {
      for (let i = 1; i <= MOST; i++) {
        let mine = false
        const place = await once(`${key}|${i}`, async () => {
          mine = true
          await post(shop, to.by, `${key}|${same}`, to.address, staffLetter(shop, o, asked, w, signedIn), { answerTo: o.email, person: true })
          return true
        })
        if (mine) return place === "sent"
      }
      full = true
      return false
    })
    if (answer === "sent") log("return_request_sent")
    return full ? "enough" : answer
  } catch (error) {
    // Also when nobody knows: staff can see two of one request, and a customer must never wait for an answer to a lost one.
    log("return_request_failed", (error as { code?: string }).code ?? (error as Error).name)
    return "failed"
  }
}

/** What somebody chose in a request that didn't go out, for a short while, so that they need not type it again. On globalThis because Next.js may bundle the page and the form's address apart. */
const KEEP = 15 * 60_000, MANY = 500
type Draft = { fields: Record<string, string>; until: number }
const drafts = ((globalThis as { __returnDrafts?: Map<string, Draft> }).__returnDrafts ??= new Map())
const nameOf = (shop: Storefront, o: Returnable) => `${shop.id}|${o.id}`
export function draftOf(shop: Storefront, o: Returnable): Record<string, string> {
  const had = drafts.get(nameOf(shop, o))
  return had && had.until > Date.now() ? had.fields : {}
}
function keepDraft(shop: Storefront, o: Returnable, form: FormData) {
  for (const [k, d] of drafts) if (d.until <= Date.now() || drafts.size >= MANY) drafts.delete(k)
  // Only the form's own fields, cut short, so nobody can fill the server's memory.
  drafts.set(nameOf(shop, o), { until: Date.now() + KEEP, fields: Object.fromEntries(["reason", "note", ...o.items.map((i) => `r.${i.id}`)].map((k) => [k, String(form.get(k) ?? "").slice(0, LONGEST_NOTE)])) })
}

const scope = (shop: Storefront, o: Returnable) => `${shop.id}|return|${o.id}`
/** Signed, so a link somebody else made can't show a request that was never sent. */
export const wasSent = (shop: Storefront, o: Returnable, sent: string | undefined) => unseal(scope(shop, o), sent) !== undefined

/** Answers the form of either page. `here` is that page's address. */
export async function takeReturn(w: Where, o: Returnable & { email?: string | null }, form: FormData, here: string, signedIn: boolean) {
  const { shop } = w, asked = readReturn(form, o.items)
  if (asked) {
    const how = await tell(w, o, asked, signedIn)
    if (how === "sent") { drafts.delete(nameOf(shop, o)); return goTo(`${here}?sent=${encodeURIComponent(seal(scope(shop, o), "yes"))}`) }
    keepDraft(shop, o, form)
    return goTo(`${here}?error=return_${how}`)
  }
  keepDraft(shop, o, form)
  return goTo(`${here}?error=return_details`)
}
