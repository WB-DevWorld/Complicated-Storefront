import Link from "next/link"
import { type Brand, listFacts, type Scope } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { priceLists } from "@/lib/price-lists"
import type { place } from "@/lib/page"
import { factsText } from "@/seo/lists"
import { fill, seoText } from "@/text/seo"
import { Pending } from "../pending"

type Where = ReturnType<typeof place>

/** A list's facts with their currency, for its title and description. */
export async function factsFor({ shop, country }: Where, scope: Scope) {
  const m = await market(shop, country)
  return m && { ...(await listFacts(shop, m.region, scope)), currency: m.region.currency_code }
}
/** What this list holds today, in words, for people and for the machines that answer their questions. */
export async function AboutList({ w, scope }: { w: Where; scope: Scope }) {
  const f = await factsFor(w, scope), said = f && factsText(f, f.currency, w.lang)
  return said ? <p className="soft">{said}</p> : null
}
/** The price list about the same products as a list, when there is one. */
export async function pricesFor({ shop, country }: Where, path: string) {
  const m = await market(shop, country)
  return m ? (await priceLists(shop, m.region)).get(path) : undefined
}
export async function PriceLink({ w, path }: { w: Where; path: string }) {
  const l = await pricesFor(w, path)
  return l ? <p><Link href={`${w.path}/prices/${l.path}`} prefetch={false}>{fill(seoText(w.lang).priceOf, { product: l.name })}<Pending /></Link></p> : null
}
/** Links to the brands of one category. */
export function ByBrand({ w, tail, title, brands }: { w: Where; tail: string; title: string; brands: Brand[] }) {
  if (!brands.length) return null
  return <nav aria-label={fill(seoText(w.lang).byBrand, { product: title })}><ul className="subs">{brands.slice(0, 24).map((b) =>
    <li key={b.handle}><Link href={`${w.path}${tail}/${b.handle}`} prefetch={false}>{b.name}<Pending /></Link></li>)}</ul></nav>
}
