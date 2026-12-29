import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { sellable } from "@/components/catalogue/offer"
import { once } from "@/order-email/once"
import { post } from "@/order-email/post"
import { productWords } from "@/seo/words"
import { type Buyer, BUYERS, MESSAGE, type Missing, MISSING, MOST_WANTED, SHORT, type Wanted } from "@/settings/support"
import { shownCode } from "./catalogue"
import type { Storefront } from "./config"
import { helpTo, readContacts, tellStaff } from "./help"
import { market, NoAnswer, type Product, product, Refused, type Variant } from "./medusa"
import { goTo, type place } from "./page"
import { beginNew, keepsList, leave, markOf, openTalk, samePrint, talkLink } from "./requests"
import { seal, unseal } from "./session"
import { togetherAtMost } from "./shared-count"
import { text } from "./text"
import { lock, ROOM, unlock } from "./typed"

/**
 * A customer asks for something the shop doesn't have: sold out, another size or kind, or a product it
 * doesn't sell yet. It goes into the dashboard's list of customers' requests, where the same wish of
 * many people is one line. It is no order: nothing is paid, kept aside or bought by it.
 */
type Where = ReturnType<typeof place>

/** Whether customers of this shop can ask. The list is a must: it groups the requests and writes to everybody. */
export const asksFor = (shop: Storefront) => Boolean(shop.support?.wanted && !shop.closed && keepsList(shop) && helpTo(shop))
/** The way to the form. Null while the shop doesn't take such requests. */
export const wantLink = ({ shop, path }: Pick<Where, "shop" | "path">, about: { product?: string; v?: string; missing?: Missing; what?: string } = {}) =>
  asksFor(shop) ? `${path}/wanted${Object.keys(about).length ? `?${new URLSearchParams(Object.entries(about).filter(([, x]) => x) as [string, string][])}` : ""}` : null

export type Known = { p: Product; v?: Variant; title: string; /** It can be bought now, so nobody has to ask. */ here: boolean }
/** The product as this shop has it now. Null when it has none by that name. An error when Medusa is silent. */
export async function known({ shop, country, lang }: Pick<Where, "shop" | "country" | "lang">, handle: string, variant?: string): Promise<Known | null> {
  const m = await market(shop, country), p = m && (await product(shop, m.region.id, handle))
  if (!m || !p) return null
  const v = p.variants.find((x) => x.id === variant) ?? (p.variants.length === 1 ? p.variants[0] : undefined), { title } = productWords(p, country, lang)
  return { p, v, title: v && p.variants.length > 1 ? `${title}, ${v.title}` : title, here: Boolean(v && sellable(shop, m.region.currency_code, p).some((x) => x.id === v.id)) }
}

// ---- The form ----
export const BOXES = ["mark", "missing", "product", "variant", "what", "quantity", "buyer", "place", "by", "name", "email", "phone", "message"] as const
type Box = (typeof BOXES)[number]
export type Asked = { missing: Missing; handle?: string; variant?: string; what: string; quantity: number; buyer: Buyer; place?: string; by?: string; name: string; email?: string; phone?: string; words: string; /** The form it came from. */ mark: string }
const line = (form: FormData, box: Box) => String(form.get(box) ?? "").replace(/[\s\p{Cc}]+/gu, " ").trim()
const WHAT = 200
/** Null unless every part is right. */
export function readAsked(form: FormData, today = new Date().toISOString().slice(0, 10)): Asked | null {
  const who = readContacts(form), missing = MISSING.find((x) => x === line(form, "missing")), handle = line(form, "product"), variant = line(form, "variant"), what = line(form, "what"), quantity = Number(line(form, "quantity") || 1)
  const buyer = BUYERS.find((x) => x === (line(form, "buyer") || "retail")), place = line(form, "place"), by = line(form, "by"), words = String(form.get("message") ?? "").replace(/\r\n?/g, "\n").trim()
  if (!who || !missing || !buyer || !Number.isInteger(quantity) || quantity < 1 || quantity > MOST_WANTED || what.length > WHAT || place.length > SHORT || words.length > MESSAGE) return null
  if (missing === "new" ? !what : !/^[^\s/?#]{1,200}$/.test(handle) || (missing === "version" && !what)) return null
  // A day that has gone by, or that isn't one, is a slip: better asked again than bought for the wrong day.
  if (by && (!/^\d{4}-\d\d-\d\d$/.test(by) || Number.isNaN(Date.parse(by)) || new Date(by).toISOString().slice(0, 10) !== by || by < today)) return null
  return { ...who, missing, what, quantity, buyer, words, mark: markOf(form), ...(missing !== "new" ? { handle } : {}), ...(missing === "back" && variant ? { variant } : {}), ...(place ? { place } : {}), ...(by ? { by } : {}) }
}

/** The whole request by email to staff, for when the dashboard can't be reached. */
export function wantLetter(w: Pick<Where, "shop" | "lang" | "country" | "url">, a: Asked, x: Wanted) {
  const t = text(w.shop.defaultLanguage), facts = [[t.wantMailMissing, t[`missing_${a.missing}`]], [t.wantPieces, a.quantity], [t.wantBuyer, t[`buyer_${a.buyer}`]], [t.wantMailBy, a.by]] as const
  // Marked line by line, so that nothing a customer writes looks like the shop's own words.
  const said = [a.what, `${t.helpName}: ${a.name}`, a.email && `${t.email}: ${a.email}`, a.phone && `${t.phone}: ${a.phone}`, a.place, ...a.words.split("\n")]
  return { subject: `${w.shop.name}: ${t.wantMail}`.slice(0, 200), text: [t.wantMail, "", ...(x.handle ? [`${t.wantThis} ${x.title}${x.code ? ` (${x.code})` : ""}`, `${w.url}/products/${encodeURIComponent(x.handle)}`] : []), ...facts.filter(([, v]) => v).map(([k, v]) => `${k} ${v}`), "",
    t.helpMailWrote, ...said.filter(Boolean).map((l) => `> ${l}`), "", `${t.helpMailLanguage} ${w.lang}, ${w.country.toUpperCase()}`, t.wantMailLost, a.email ? t.helpMailEmail : t.helpMailPhone].join("\n") }
}

/** In a day: from one person, from one internet address, and to one shop. Counted over all copies of the shop (shared-count.ts). */
const DAY = 86_400_000, PERSON = 20, VISITOR = 250, SHOP = 1000
const byPerson = togetherAtMost("wanted-person", DAY), byVisitor = togetherAtMost("wanted-visitor", DAY), byShop = togetherAtMost("wanted-shop", DAY)
async function send(w: Where, a: Asked, x: Wanted, visitor: string | null): Promise<{ how: "sent" | "busy" | "failed" | "enough"; ref?: string }> {
  const { shop } = w, to = helpTo(shop), t = text(shop.defaultLanguage)
  if (!to) return { how: "failed" }
  const print = samePrint("wanted", a), key = `want|${shop.id}|${createHash("sha256").update(print).digest("hex")}`
  // The customer's own page shows this as what they wrote.
  const words = [a.what, a.words].filter(Boolean).join("\n\n") || `${text(w.lang).wantBack}: ${x.title}`
  const keep = () => beginNew(shop, { same: print, kind: "wanted", topic: "product", name: a.name, email: a.email, phone: a.phone, words, lang: w.lang, country: w.country, product: x.handle ? { handle: x.handle, title: x.title } : undefined, wanted: x })
  let full = false, ref: string | undefined
  try {
    const how = await once(key, async () => {
      if (!await byPerson(`${shop.id}|${(a.email ?? a.phone!).toLowerCase()}`, PERSON) || (visitor && !await byVisitor(`${shop.id}|${visitor}`, VISITOR)) || !await byShop(shop.id, SHOP)) { full = true; return false }
      const kept = await keep(); ref = kept?.ref
      // Many people wait for the same sold-out product. Staff hear of the first; the list counts the others.
      if (!kept) await post(shop, to.by, key, to.address, wantLetter(w, a, x), { answerTo: a.email, person: true })
      else if (a.missing !== "back" || kept.first || a.words) await tellStaff(shop, kept.ref, t.wantMail)
      return true
    })
    if (how === "sent") { ref ??= (await keep())?.ref; console.log(JSON.stringify({ event: "wanted_sent", storefront: shop.id, missing: a.missing })) }
    return { how: full ? "enough" : how, ref }
  } catch (error) {
    // Never who asked, or for what.
    console.error(JSON.stringify({ event: "wanted_failed", storefront: shop.id, reason: (error as { code?: string }).code ?? (error as Error).name }))
    return { how: "failed" }
  }
}

// ---- What somebody typed in a request that didn't go out: back to their own browser only, encrypted, for a short while ----
export type Draft = Partial<Record<Box, string>>
const cookieOf = (shop: Storefront) => `sf_${shop.id}_want`, draftScope = (shop: Storefront) => Buffer.from(`${shop.id}|want-draft`)
export const wantDraft = async (shop: Storefront) => unlock<Draft>(draftScope(shop), (await cookies()).get(cookieOf(shop))?.value)
async function keepDraft(shop: Storefront, form?: FormData) {
  const jar = await cookies(), at = { path: shop.publicPath || "/" }
  if (!form) { if (jar.has(cookieOf(shop))) jar.set(cookieOf(shop), "", { ...at, maxAge: 0 }); return }
  const all: Draft = Object.fromEntries(BOXES.map((b) => [b, String(form.get(b) ?? "").slice(0, b === "message" ? MESSAGE : WHAT)]).filter(([, v]) => v)), { message: _, ...rest } = all
  const sealed = [all, rest].map((d) => lock(draftScope(shop), d)).find((x) => x.length <= ROOM)
  if (sealed) jar.set(cookieOf(shop), sealed, { ...at, httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), maxAge: 900 })
}

const sentScope = (shop: Storefront) => `${shop.id}|wanted`
/** Signed, so a link somebody else made can't show a request that was never sent. */
export const wantSent = (shop: Storefront, sent: string | undefined) => unseal(sentScope(shop), sent) !== undefined

/** Answers the form. */
export async function takeWanted(w: Where, form: FormData, visitor: string | null = null) {
  const { shop } = w, here = `${w.url}/wanted`, done = () => goTo(`${here}?sent=${encodeURIComponent(seal(sentScope(shop), "yes"))}`)
  // A box that no person sees. A program that fills it in learns nothing.
  if (form.get("website")) return done()
  const back = async (error: string) => {
    await keepDraft(shop, form)
    return goTo(`${here}?${new URLSearchParams(Object.entries({ product: line(form, "product"), v: line(form, "variant"), missing: line(form, "missing"), error: `want_${error}` }).filter(([, x]) => x))}`)
  }
  const a = readAsked(form)
  if (!a) return back("details")
  let found: Known | null = null
  // What is wanted is named by Medusa's record, never by what a form says. In its silence nobody loses what they typed.
  if (a.handle) try { found = await known(w, a.handle, a.variant) } catch (error) { if (error instanceof NoAnswer || error instanceof Refused) return back("silent"); throw error }
  if (a.handle && !found) return back("details")
  const { p, v } = found ?? {}
  // Which one of several kinds is sold out has to be said.
  if (a.missing === "back" && !v) return back("details")
  if (a.missing === "back" && found?.here) { await keepDraft(shop); return goTo(`${w.url}/products/${encodeURIComponent(p!.handle)}?v=${encodeURIComponent(v!.id)}`) }
  const title = found && p ? (a.missing === "back" ? found.title : `${productWords(p, w.country, w.lang).title}: ${a.what}`) : a.what
  const { how, ref } = await send(w, a, { missing: a.missing, title: title.slice(0, 300), quantity: a.quantity, buyer: a.buyer, place: a.place, by: a.by, handle: p?.handle, product: p?.id, ...(p?.metadata?.core ? { outside: true } : {}), ...(a.missing === "back" && !a.words ? { quiet: true } : {}), ...(a.missing === "back" && v ? { variant: v.id, code: shownCode(v)?.slice(0, SHORT), ...(v.sku && v.sku.length <= SHORT ? { sku: v.sku } : {}) } : {}) }, visitor)
  if (how !== "sent") return back(how)
  await keepDraft(shop)
  return ref ? goTo(`${w.url}/help/talk/${talkLink(shop, ref)}?new=1`) : done()
}
/** "I don't need it any more", from the customer's own page. */
export async function takeLeave(w: Where, link: string) {
  const ref = openTalk(w.shop, link), here = `${w.url}/help/talk/${link}`
  if (!ref) return goTo(`${w.url}/help`)
  // It promises that nobody writes again, so a failure has to be said.
  try { await leave(w.shop, ref) } catch { return goTo(`${here}?error=talk_failed`) }
  return goTo(here)
}
