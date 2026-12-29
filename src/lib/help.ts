import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { said } from "@/components/content"
import { once } from "@/order-email/once"
import { type OrderEmail, post } from "@/order-email/post"
import type { Block } from "@/settings/content"
import { MESSAGE, SHORT, type Topic, TOPICS } from "@/settings/support"
import { fill } from "@/text/seo"
import { articlesOf } from "./articles"
import { secret, type Storefront } from "./config"
import { goTo, type place } from "./page"
import { pagesOf } from "./pages"
import { begin, markOf, notice, openTalk, rate, samePrint, talkLink, writeOn } from "./requests"
import { seal, unseal } from "./session"
import { togetherAtMost } from "./shared-count"
import { text } from "./text"
import { lock, ROOM, unlock } from "./typed"

/**
 * A customer writes to the shop, before or after buying, and its staff get it as an email with the
 * customer's address to answer to. One shop's messages only ever go to that shop's own address.
 */
type Where = ReturnType<typeof place>

/** Where a message goes. Null when the shop has no help page, or when no email could leave. */
export function helpTo(shop: Storefront): { by: OrderEmail; address: string } | null {
  if (!shop.support || shop.preview || !shop.orderEmails || !shop.brand.email) return null
  try { secret(shop.orderEmails.passwordEnv, shop) } catch { return null }
  return { by: shop.orderEmails, address: shop.brand.email }
}

// ---- Which order it is about ----
type Order = { number: number; id: string }
const orderScope = (shop: Storefront) => Buffer.from(`${shop.id}|help-order`)
/** For the link on an order's own page. Locked, because Medusa shows an order with its address to whoever knows its long id. */
export const sealHelpOrder = (shop: Storefront, o: { id: string; display_id: number }) => lock(orderScope(shop), { number: o.display_id, id: o.id } satisfies Order)
/** Whoever has this came from the order's own page. Nothing else about the order is known here, or shown. */
export const helpOrder = (shop: Storefront, sealed: string | undefined) => unlock<Order>(orderScope(shop), sealed)

// ---- The questions the shop's own pages answer ----
export type Asked = { ask: string; answer: Block[]; from: { title: string; to: string }; lang: Storefront["defaultLanguage"] }
const wordsOf = (b: Block): string => b.kind === "list" ? b.items.flat().map((r) => r.text).join(" ") : b.kind === "paragraph" || b.kind === "heading" ? b.text.map((r) => r.text).join("") : ""
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
/** Every question with an answer in the shop's pages and articles, in the visitor's language or else the shop's own. With `find`, those that have all of its words. */
export function questionsOf(shop: Storefront, lang: Where["lang"], find = ""): Asked[] {
  const texts = [...pagesOf(shop).map((p) => ({ ...p, to: `/pages/${p.name}` })), ...articlesOf(shop).map((a) => ({ ...a, to: `/articles/${a.name}` }))], wanted = plain(find).split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 1)
  return texts.flatMap((x) => {
    const body = said(shop, x.body, lang), title = body && (x.title[body.lang] ?? said(shop, x.title, lang)?.words)
    return !body || !title ? [] : body.words.flatMap((b) => (b.kind === "questions" ? b.questions : [])).map((q) => ({ ask: q.ask, answer: q.answer as Block[], from: { title, to: x.to }, lang: body.lang }))
  }).filter((q) => { const all = plain([q.ask, ...q.answer.map(wordsOf)].join(" ")); return wanted.every((x) => all.includes(x)) })
}

// ---- The form ----
export type Message = { topic: Topic; product?: string; order?: { number: string; own: boolean }; name: string; email?: string; phone?: string; words: string; /** The form it came from. */ mark?: string }
const EMAIL = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]{2,}$/, PHONE = /^\+?[\d\s().-]{7,24}$/
/** One line, whatever was sent. */
const line = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/[\s\p{Cc}]+/gu, " ").trim()
/** Who writes, and how to answer them. Null without a name, or without one right email or number. */
export function readContacts(form: FormData): { name: string; email?: string; phone?: string } | null {
  const name = line(form, "name"), email = line(form, "email"), phone = line(form, "phone")
  if (!name || (!email && !phone) || [name, email, phone].some((x) => x.length > SHORT) || (email && !EMAIL.test(email)) || (phone && !(PHONE.test(phone) && phone.replace(/\D/g, "").length >= 7))) return null
  return { name, ...(email ? { email } : {}), ...(phone ? { phone } : {}) }
}
/** Null unless every part is right. */
export function readMessage(shop: Storefront, form: FormData): Message | null {
  const topic = TOPICS.find((x) => x === form.get("topic")), who = readContacts(form), typed = line(form, "number").replace(/^#/, "")
  const words = String(form.get("message") ?? "").replace(/\r\n?/g, "\n").trim(), product = line(form, "product"), own = helpOrder(shop, line(form, "o"))
  if (!topic || !who || !words || words.length > MESSAGE || typed.length > 40) return null
  const order = own ? { number: String(own.number), own: true } : typed ? { number: typed, own: false } : undefined
  return { topic, ...who, words, mark: markOf(form), ...(order ? { order } : {}), ...(/^[^\s/?#]{1,200}$/.test(product) ? { product } : {}) }
}
/** The email to staff, in the shop's own language. `title` is the product's, when the shop still has it. */
export function helpLetter(w: Pick<Where, "shop" | "lang" | "url">, m: Message, title?: string) {
  const t = text(w.shop.defaultLanguage), about = t[`topic_${m.topic}`]
  const chat = m.phone?.startsWith("+") ? ` (https://wa.me/${m.phone.replace(/\D/g, "")})` : ""
  return {
    subject: `${w.shop.name}: ${t.helpMail}: ${title ?? (m.order ? `${t.orderNo} ${m.order.number}` : about)}`.slice(0, 200),
    text: [`${t.helpMail}: ${about}`, "", ...(m.product ? [`${t.helpMailProduct} ${title ?? m.product}`, `${w.url}/products/${encodeURIComponent(m.product)}`, ""] : []),
      ...(m.order ? [fill(m.order.own ? t.helpMailOrder : t.helpMailTyped, { number: m.order.number }), ""] : []),
      `${t.helpName}: ${m.name}`, ...(m.email ? [`${t.email}: ${m.email}`] : []), ...(m.phone ? [`${t.phone}: ${m.phone}${chat}`] : []), "",
      // Marked line by line, so that nothing a customer writes looks like the shop's own words.
      t.helpMailWrote, ...m.words.split("\n").map((l) => `> ${l}`), "", `${t.helpMailLanguage} ${w.lang}`, m.email ? t.helpMailEmail : t.helpMailPhone].join("\n"),
  }
}

/** How many messages one person, one internet address and everybody together may send to a shop in a day. Many people of one phone network share an address, but none of them can use up the shop's whole day. Counted over all copies of the shop (shared-count.ts). */
const DAY = 86_400_000, PERSON = 8, VISITOR = 100, SHOP = 400
const byPerson = togetherAtMost("help-person", DAY), byVisitor = togetherAtMost("help-visitor", DAY), byShop = togetherAtMost("help-shop", DAY)
type Outcome = "sent" | "busy" | "failed" | "enough"
/** Sends it once, however often the same form comes. "sent" is a clear yes of the dashboard, which then gives a number, or else of the mail service. */
async function tell(w: Where, m: Message, title: string | undefined, visitor: string | null): Promise<{ how: Outcome; ref?: string | null }> {
  const { shop } = w, to = helpTo(shop)
  if (!to) return { how: "failed" }
  const product = m.product ? { handle: m.product, title: (title ?? m.product).slice(0, 300) } : undefined
  const list = () => begin(shop, { same: samePrint(m.topic, m.product, m.order, m.email, m.phone, m.words, m.mark), kind: "question", topic: m.topic, name: m.name, email: m.email, phone: m.phone, words: m.words, lang: w.lang, country: w.country, product, order: m.order })
  const same = createHash("sha256").update(JSON.stringify([m.topic, m.product, m.order, m.email, m.phone, m.words, m.mark])).digest("hex"), key = `help|${shop.id}|${same}`
  let full = false, ref: string | null = null
  try {
    const answer = await once(key, async () => {
      if (!await byPerson(`${shop.id}|${(m.email ?? m.phone!).toLowerCase()}`, PERSON) || (visitor && !await byVisitor(`${shop.id}|${visitor}`, VISITOR)) || !await byShop(shop.id, SHOP)) { full = true; return false }
      ref = await list()
      if (ref) await tellStaff(shop, ref, title ?? text(shop.defaultLanguage)[`topic_${m.topic}`])
      else await post(shop, to.by, key, to.address, helpLetter(w, m, title), { answerTo: m.email, person: true })
      return true
    })
    // The same form again: the list knows it and gives the same number.
    if (answer === "sent") ref ??= await list()
    if (answer === "sent") console.log(JSON.stringify({ event: "help_message_sent", storefront: shop.id, topic: m.topic }))
    return { how: full ? "enough" : answer, ref }
  } catch (error) {
    // Never who wrote, or what.
    console.error(JSON.stringify({ event: "help_message_failed", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    return { how: "failed" }
  }
}
/** An email that something waits in the dashboard. It is there already, so an email that fails loses nothing. */
export async function tellStaff(shop: Storefront, ref: string, about: string) {
  const to = helpTo(shop) ?? (shop.orderEmails && shop.brand.email ? { by: shop.orderEmails, address: shop.brand.email } : null)
  if (to) try { await post(shop, to.by, `notice|${shop.id}|${ref}|${Date.now()}`, to.address, notice(shop, ref, about)) } catch (error) { console.error(JSON.stringify({ event: "help_message_failed", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name })) }
}

// ---- What somebody typed in a message that didn't go out: back to their own browser only, encrypted, for a short while ----
const BOXES = ["mark", "topic", "number", "name", "email", "phone", "message"] as const
export type Draft = { fields: Partial<Record<(typeof BOXES)[number], string>>; /** The message had no room, so it has to be written again. */ lost?: true }
const cookieOf = (shop: Storefront) => `sf_${shop.id}_help`, draftScope = (shop: Storefront) => Buffer.from(`${shop.id}|help-draft`)
export function sealHelp(shop: Storefront, form: FormData) {
  const fields = Object.fromEntries(BOXES.map((b) => [b, String(form.get(b) ?? "").replace(/\r\n?/g, "\n").slice(0, b === "message" ? MESSAGE : SHORT)]).filter(([, v]) => v)), { message, ...rest } = fields
  const tries: Draft[] = message ? [{ fields }, { fields: rest, lost: true }] : [{ fields }]
  return tries.map((d) => lock(draftScope(shop), d)).find((x) => x.length <= ROOM)
}
export const helpDraft = async (shop: Storefront) => unlock<Draft>(draftScope(shop), (await cookies()).get(cookieOf(shop))?.value)
async function keep(shop: Storefront, sealed: string | undefined) {
  const jar = await cookies()
  if (sealed) jar.set(cookieOf(shop), sealed, { httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), path: shop.publicPath || "/", maxAge: 900 })
  else if (jar.has(cookieOf(shop))) jar.set(cookieOf(shop), "", { path: shop.publicPath || "/", maxAge: 0 })
}

const sentScope = (shop: Storefront) => `${shop.id}|help`
/** Signed, so a link somebody else made can't show a message that was never sent. */
export const helpSent = (shop: Storefront, sent: string | undefined) => unseal(sentScope(shop), sent) !== undefined

/** Answers the form. `titleOf` looks up a product's name; without an answer its address has to do. */
export async function takeMessage(w: Where, form: FormData, titleOf: (handle: string) => Promise<string | undefined>, visitor: string | null = null) {
  const { shop } = w, here = `${w.url}/help`, done = () => goTo(`${here}?sent=${encodeURIComponent(seal(sentScope(shop), "yes"))}`)
  // A box that no person sees. A program that fills it in learns nothing.
  if (line(form, "website")) return done()
  const m = readMessage(shop, form), { how, ref } = m ? await tell(w, m, m.product ? await titleOf(m.product) : undefined, visitor) : { how: "details", ref: null }
  if (how === "sent") { await keep(shop, undefined); return ref ? goTo(`${here}/talk/${talkLink(shop, ref)}?new=1`) : done() }
  await keep(shop, sealHelp(shop, form))
  const about = new URLSearchParams({ ...(m?.product ?? line(form, "product") ? { product: m?.product ?? line(form, "product") } : {}), ...(line(form, "o") ? { o: line(form, "o") } : {}), error: `help_${how}` })
  return goTo(`${here}?${about}#write`)
}

// ---- Going on with a conversation ----
const byTalk = togetherAtMost("help-talk", DAY), TALK = 20
/** Answers the form on a conversation's own page. `link` opened it, so whoever sends this may write there. */
export async function takeMore(w: Where, link: string, form: FormData) {
  const { shop } = w, here = `${w.url}/help/talk/${link}`, ref = openTalk(shop, link), words = String(form.get("message") ?? "").replace(/\r\n?/g, "\n").trim()
  if (!ref) return goTo(`${w.url}/help`)
  if (!words || words.length > MESSAGE) return goTo(`${here}?error=talk_empty#write`)
  if (!await byTalk(`${shop.id}|${ref}`, TALK)) return goTo(`${here}?error=talk_enough#write`)
  try {
    if (!await writeOn(shop, ref, words)) return goTo(`${w.url}/help`)
  } catch (error) {
    console.error(JSON.stringify({ event: "request_not_kept", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    return goTo(`${here}?error=talk_failed#write`)
  }
  await tellStaff(shop, ref, text(shop.defaultLanguage).talkMore)
  return goTo(here)
}
export async function takeRating(w: Where, link: string, form: FormData) {
  const ref = openTalk(w.shop, link), said = form.get("helped")
  // Saying it twice changes nothing, so an answer that didn't come is asked for once more. A yes or no that is lost even then is no reason to trouble the customer.
  if (ref && (said === "yes" || said === "no")) { const say = () => rate(w.shop, ref, said === "yes"); await say().catch(say).catch(() => null) }
  return goTo(`${w.url}/help/talk/${link}`)
}
