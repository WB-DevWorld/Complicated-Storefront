import { createHash } from "node:crypto"
import { cookies } from "next/headers"
import { z } from "zod"
import { ownPrices } from "@/auth/trade"
import { once } from "@/order-email/once"
import { type OrderEmail, post } from "@/order-email/post"
import { productWords } from "@/seo/words"
import { SHORT, WORDS } from "@/settings/support"
import { productsById, shownCode } from "./catalogue"
import { secret, type Storefront } from "./config"
import { market, NoAnswer, type Product, productsOf, Refused, type Region, type Variant } from "./medusa"
import { money, quantitySteps } from "./money"
import { tellStaff } from "./help"
import { goTo, type place } from "./page"
import { begin, markOf, samePrint, talkLink } from "./requests"
import { sellerFor } from "./seller"
import { seal, unseal } from "./session"
import { togetherAtMost } from "./shared-count"
import { MOST_PIECES, MOST_SHARED, readShared, writeShared } from "./shared-basket"
import { text } from "./text"
import { lock, ROOM, unlock } from "./typed"

/**
 * Somebody who buys a lot asks for a price, and the shop's staff get it in the dashboard's list, or as an
 * email where the shop keeps no list or the dashboard is away. It is a question:
 * nothing is kept aside, no price is promised, and Medusa is not told. How many pieces there are in
 * stock is no limit here, because a large buyer often asks for more than that.
 */
type Where = ReturnType<typeof place>
type Goods = { variant_id: string; quantity: number }
export type Wanted = { p: Product; v: Variant; quantity: number; name: string; /** What the page says for this many, or null without a price. */ each: number | null; /** A business's own price: for this many, or only for one where Medusa didn't tell us its quantity prices. */ own: "many" | "one" | null }
const OWN = { all: "quoteMailPrice", one: "quoteMailOwn", many: "quoteMailOwnMany" } as const
export const LONGEST_NOTE = 1000
/** In a day: from one email address, from one visitor, and to one shop. Many customers of a phone network share one address. */
const DAY = 86_400_000, MOST = { address: 5, visitor: 20, shop: 200 }
const perVisitor = togetherAtMost("quote-visitor", DAY), perShop = togetherAtMost("quote-shop", DAY)

/** Where a request goes. Null when it is off, or when no email could leave. */
export function quotesTo(shop: Storefront): { by: OrderEmail; address: string } | null {
  if (!shop.quoteRequests || shop.closed || !shop.orderEmails || !shop.brand.email) return null
  try { secret(shop.orderEmails.passwordEnv, shop) } catch { return null }
  return { by: shop.orderEmails, address: shop.brand.email }
}
/** The page for these goods, or null when there is none. */
export function quoteLink({ shop, path }: Pick<Where, "shop" | "path">, goods: Goods[]): string | null {
  const list = quotesTo(shop) && goods.length ? writeShared(goods) : null
  return list && `${path}/quote?p=${list}`
}

/** What these goods are today, at the shopper's own prices. What this shop doesn't sell is left out and counted. */
export async function wanted({ shop, country, lang }: Pick<Where, "shop" | "country" | "lang">, region: Region, goods: Goods[]): Promise<{ list: Wanted[]; gone: number }> {
  const of = await productsOf(shop, goods.map((g) => g.variant_id))
  const products = new Map((await ownPrices(shop, region, await productsById(shop, region, [...new Set(of.values())]))).map((p) => [p.id, p]))
  const list = goods.flatMap(({ variant_id, quantity }) => {
    const p = products.get(of.get(variant_id) ?? ""), v = p?.variants.find((x) => x.id === variant_id)
    if (!p || !v || !sellerFor(shop, region.currency_code, p, v).sold) return []
    const title = productWords(p, country, lang).title, one = v.calculated_price?.calculated_amount
    const step = quantitySteps(v.prices, region.currency_code).find((s) => quantity >= s.from && (s.to === null || quantity <= s.to))
    return [{ p, v, quantity, name: p.variants.length > 1 ? `${title}, ${v.title}` : title, each: one === undefined ? null : Math.min(one, step?.amount ?? one), own: v.own_steps ? "many" as const : v.public_amount !== undefined ? "one" as const : null }]
  })
  return { list, gone: goods.length - list.length }
}

const line = z.string().trim().max(140)
const contact = z.object({
  name: line.min(1), business: line, tin: line, email: z.email().max(200), phone: line.regex(/^[+\d][\d\s().-]{6,24}$/), town: line.min(1),
  note: z.string().transform((s) => s.replace(/\r\n?/g, "\n").trim()).pipe(z.string().max(LONGEST_NOTE)),
})
export type Contact = z.infer<typeof contact>
export const BOXES = Object.keys(contact.shape) as (keyof Contact)[]
const typedIn = (form: FormData) => Object.fromEntries(BOXES.map((k) => [k, String(form.get(k) ?? "")])) as Contact
export const readContact = (form: FormData): Contact | null => { const all = typedIn(form); return contact.safeParse({ ...all, email: all.email.trim() }).data ?? null }
/** The quantities of the form. An empty box or 0 leaves the product out. Null when a box holds no quantity. */
export function readGoods(form: FormData): Goods[] | null {
  const list: Goods[] = []
  for (const [name, value] of form) {
    if (!name.startsWith("q.") || value === "" || value === "0") continue
    const quantity = Number(value), variant_id = name.slice(2)
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MOST_PIECES || list.length >= MOST_SHARED || list.some((g) => g.variant_id === variant_id)) return null
    list.push({ variant_id, quantity })
  }
  // Written and read back, so that nothing but the name of a kind gets through.
  return list.length ? readShared(writeShared(list) ?? undefined) : null
}

/** The email to staff, in the shop's own language. It holds what they need to answer, because then nothing is kept anywhere else. */
export function quoteLetter(w: Pick<Where, "shop" | "country" | "lang">, currency: string, reference: string, list: Wanted[], who: Contact, proven: boolean) {
  const { shop } = w, t = text(shop.defaultLanguage), quoted = (s: string) => s.split("\n").map((l) => `> ${l}`)
  const facts = [[t.quoteName, who.name], [t.quoteBusiness, who.business], [t.quoteTin, who.tin], [t.email, who.email], [t.phone, who.phone], [t.city, who.town]] as const
  return {
    subject: `${shop.name}: ${t.quoteMail}, ${reference}`,
    text: [t.quoteMail, `${t.quoteReference}: ${reference}`, "",
      ...list.flatMap(({ v, quantity, name, each, own }) => [`${quantity} × ${[name, shownCode(v)].filter(Boolean).join(", ")}`,
        `    ${each === null ? t.quoteMailNoPrice : `${t[OWN[own ?? "all"]]} ${money(each, currency, shop.defaultLanguage)}`}${v.manage_inventory ? `. ${t.quoteMailStock} ${v.inventory_quantity ?? 0}` : ""}`]), "",
      // Marked line by line, so that nothing a customer writes looks like the shop's own words.
      t.quoteMailWho, ...facts.filter(([, v]) => v).flatMap(([k, v]) => quoted(`${k}: ${v.replace(/\s+/g, " ")}`)),
      ...(who.note ? ["", t.quoteMailNote, ...quoted(who.note)] : []), "",
      proven ? t.quoteMailProven : t.quoteMailUnproven, `${t.quoteMailReads} ${w.lang}, ${w.country.toUpperCase()}`, t.quoteMailAnswer].join("\n"),
  }
}

/**
 * The same for the dashboard's list, where the customer reads it too. So it says nothing of the stock, which the
 * shop's pages don't show, and name, email and phone have places of their own there.
 */
export function quoteWords(w: Pick<Where, "shop">, currency: string, list: Wanted[], who: Contact, proven: boolean) {
  const t = text(w.shop.defaultLanguage), facts = [[t.quoteBusiness, who.business], [t.quoteTin, who.tin], [t.city, who.town]] as const
  // What we know comes first and what was typed comes last, so that a note can't pass for ours. Who is not confirmed is not told so: staff read that beside it.
  return [...(proven ? [t.quoteMailProven, ""] : []), ...list.map(({ v, quantity, name, each, own }) => `${quantity} × ${[name, shownCode(v)].filter(Boolean).join(", ")}\n    ${each === null ? t.quoteMailNoPrice : `${t[OWN[own ?? "all"]]} ${money(each, currency, w.shop.defaultLanguage)}`}`), "",
    ...facts.filter(([, v]) => v).map(([k, v]) => `${k.replace(/ \([^)]*\)$/, "")}: ${v.replace(/\s+/g, " ")}`), ...(who.note ? ["", who.note] : [])].join("\n")
}

type Outcome = "sent" | "busy" | "failed" | "enough"
async function tell(w: Where, currency: string, list: Wanted[], who: Contact, proven: boolean, visitor: string | null, mark = "", now = Date.now()): Promise<{ how: Outcome; reference: string; /** Its number in the dashboard's list. */ ref?: string | null }> {
  const { shop } = w, to = quotesTo(shop), inbox = who.email.toLowerCase().replace(/\+[^@]*@/, "@"), day = new Date(now).toISOString().slice(0, 10)
  const fingerprint = (of: unknown) => createHash("sha256").update(JSON.stringify([shop.id, of])).digest("hex")
  // The same request on the same day is the same request, so pressing twice makes one email with one number.
  const same = fingerprint([day, list.map((l) => [l.v.id, l.quantity]).sort(), who, mark]), reference = `Q-${same.slice(0, 8).toUpperCase()}`
  const log = (event: string, reason?: string) => console[reason ? "error" : "log"](JSON.stringify({ event, storefront: shop.id, reference, reason }))
  if (!to) return { how: "failed", reference }
  const words = quoteWords(w, currency, list, who, proven), only = list.length === 1 ? list[0]! : undefined
  // A list too long to be kept whole goes by email: staff must never answer half of what was asked.
  const keep = async () => (words.length <= WORDS && who.name.length <= SHORT && who.email.length <= SHORT
    ? begin(shop, { same: samePrint("quote", same), kind: "quote", topic: "product", name: who.name, email: who.email, phone: who.phone, words, lang: w.lang, country: w.country, product: only && { handle: only.p.handle, title: only.name.slice(0, 300) } }) : null)
  let full = false, ref: string | null = null
  try {
    const how = await once(`quote|${same}`, async () => {
      if ((visitor && !await perVisitor(`${shop.id}|${visitor}`, MOST.visitor, now)) || !await perShop(shop.id, MOST.shop, now)) { full = true; return false }
      for (let i = 1; i <= MOST.address; i++) {
        let mine = false
        const place = await once(`quote|${fingerprint(inbox)}|${i}`, async () => {
          mine = true
          ref = await keep()
          if (ref) await tellStaff(shop, ref, text(shop.defaultLanguage).quoteTitle)
          else await post(shop, to.by, `quote|${same}`, to.address, quoteLetter(w, currency, reference, list, who, proven), { answerTo: who.email, person: true })
          return true
        })
        if (mine) return place === "sent"
      }
      full = true
      return false
    })
    // The same form again: the list knows it and gives the same number.
    if (how === "sent") { log("quote_request_sent"); ref ??= await keep() }
    return { how: full ? "enough" : how, reference, ref }
  } catch (error) {
    log("quote_request_failed", (error as { code?: string }).code ?? (error as Error).name)
    return { how: "failed", reference }
  }
}

/** What somebody typed in a request that didn't go out: back to their own browser only, encrypted, for a short while. */
const KEEP = 15 * 60
const cookieOf = (shop: Storefront) => `sf_${shop.id}_quote`
const draftScope = (shop: Storefront) => Buffer.from(`${shop.id}|quote-draft`)
export type Draft = { fields: Partial<Contact>; /** The form it came from. */ mark?: string; noteLost?: true }
export function sealDraft(shop: Storefront, form: FormData): string {
  const { note, ...rest } = typedIn(form), fields = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, v.slice(0, 200)]))
  const mark = markOf(form), whole = lock(draftScope(shop), { mark, fields: { ...fields, note: note.slice(0, LONGEST_NOTE) } })
  if (whole.length <= ROOM) return whole
  const short = lock(draftScope(shop), { mark, fields, noteLost: true })
  return short.length <= ROOM ? short : lock(draftScope(shop), { fields: {}, noteLost: true })
}
export const openDraft = (shop: Storefront, sealed: string | undefined) => unlock<Draft>(draftScope(shop), sealed)
export const draftOf = async (shop: Storefront) => openDraft(shop, (await cookies()).get(cookieOf(shop))?.value)

const scope = (shop: Storefront) => `${shop.id}|quote`
/** The number of a request that was sent. Signed, so a link somebody else made can't show one that never was. */
export const sentAs = (shop: Storefront, sent: string | undefined) => unseal(scope(shop), sent)

/** Answers the form. `proven` is the confirmed address of the signed-in customer. */
export async function takeQuote(w: Where, form: FormData, proven: string | null, visitor: string | null) {
  const { shop } = w, here = `${w.url}/quote`, goods = readGoods(form), who = readContact(form), jar = await cookies(), at = { path: shop.publicPath || "/" }
  const back = (error: string) => {
    jar.set(cookieOf(shop), sealDraft(shop, form), { ...at, httpOnly: true, sameSite: "lax", secure: shop.publicOrigin.startsWith("https:"), maxAge: KEEP })
    // The goods as they were typed, or as they were when a quantity can't be read.
    const p = (goods && writeShared(goods)) ?? (readShared(String(form.get("p") ?? "")) ? String(form.get("p")) : null)
    return goTo(`${here}?${p ? `p=${p}&` : ""}error=${error}`)
  }
  if (!goods) return back("quote_goods")
  if (!who) return back("quote_details")
  // A silence of Medusa must not cost somebody what they typed.
  const found = await market(shop, w.country).then(async (m) => m && { currency: m.region.currency_code, ...(await wanted(w, m.region, goods)) })
    .catch((error) => { if (error instanceof NoAnswer || error instanceof Refused) return "silent" as const; throw error })
  if (found === "silent") return back("no_answer")
  if (!found) return back("quote_failed")
  const { list, gone } = found
  // Never send less than was asked for without a word: the page names what is missing.
  if (gone || !list.length) return back("quote_gone")
  const { how, reference, ref } = await tell(w, found.currency, list, who, proven !== null && proven.toLowerCase() === who.email.toLowerCase(), visitor, markOf(form))
  if (how !== "sent") return back(`quote_${how}`)
  jar.set(cookieOf(shop), "", { ...at, maxAge: 0 })
  if (ref) return goTo(`${w.url}/help/talk/${talkLink(shop, ref)}?new=1`)
  return goTo(`${here}?sent=${encodeURIComponent(seal(scope(shop), reference))}`)
}
