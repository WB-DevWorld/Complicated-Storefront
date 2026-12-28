import { notFound } from "next/navigation"
import { publicBase, storefront, type Language, type Storefront } from "./config"
import { countryOpen, languagesFor, localCurrency } from "./countries"
import { NoAnswer, Refused } from "./medusa"
import { money } from "./money"
import { convert, type Rates } from "./rates"
import { text } from "./text"

export type Params = Promise<{ storefront: string; country: string; lang: string }>
export type Search = Promise<Record<string, string | string[] | undefined>>

/** Everything a page or a form needs to know about where it is. */
export async function where(params: Params) {
  const p = await params
  const shop = storefront(p.storefront)
  if (!shop || !countryOpen(shop, p.country)) notFound()
  const lang = languagesFor(shop, p.country).find((l) => l === p.lang)
  if (!lang) notFound()
  return place(shop, p.country, lang)
}
export function place(shop: Storefront, country: string, lang: Language) {
  // Paths are for links on the page. Redirects use `url`, because the Host header may be the hosting address.
  const path = `${shop.publicPath}/${country}/${lang}`
  return { shop, country, lang, t: text(lang, shop.brand.words), path, url: `${publicBase(shop)}/${country}/${lang}` }
}
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export function about(rates: Rates | null, amount: number, from: string, country: string, lang: Language) {
  const to = localCurrency(country)
  if (!to || to.toLowerCase() === from.toLowerCase()) return null
  const value = convert(rates, amount, from, to)
  return value === null ? null : money(value, to, lang)
}

/** After a form: go to a page of the shop. 303 makes the browser ask for it with GET. */
export const goTo = (url: string) => new Response(null, { status: 303, headers: { location: url, "cache-control": "no-store" } })

const REASONS: Partial<Record<string, string>> = { total_changed: "total", no_price: "no_price", no_delivery: "delivery_again", insufficient_inventory: "stock" }
/** The step of the shop where the customer can do something about it: change the basket, choose the delivery again, or look and press again. */
export const stepFor = (code: string) =>
  ["stock", "not_sold", "seller", "no_price"].includes(code) ? "basket" : code === "delivery_again" ? "checkout/delivery" : "checkout/pay"

export function errorCode(error: unknown): string {
  if (error instanceof NoAnswer) return "no_answer"
  if (error instanceof Refused) {
    if (error.type === "left_out") return "left_out"
    // Medusa's own words for why a payment can't start (CETECH_Medusa issue 64). They come before any reading of its message.
    const known = REASONS[error.code]
    if (known) return known
    // What Medusa's core says when it looks up the prices of a basket.
    if (error.message.endsWith("do not have a price")) return "no_price"
    if (error.message.startsWith("Not sold in this shop")) return "not_sold"
    if (error.message.startsWith("The seller of an item")) return "seller"
    if (/inventory|stock/i.test(error.message)) return "stock"
    // An offer ended between the page and the button (CETECH_Medusa issue 78). The basket already has its new total.
    if (error.message.startsWith("An offer in this basket")) return "total"
    // The limits on orders paid by Mobile Money sent by hand (CETECH_Medusa CM-045, its src/lib/momo.ts).
    if (error.message.startsWith("An order paid by Mobile Money can have")) return "momo_many"
    if (error.message.startsWith("You already have a Mobile Money order")) return "momo_open"
    return "refused"
  }
  throw error
}
