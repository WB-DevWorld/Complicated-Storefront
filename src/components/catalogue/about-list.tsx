import Link from "next/link"
import { type Brand, listFacts, type Scope } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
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
/** Links to the brands of one category. */
export function ByBrand({ w, tail, title, brands }: { w: Where; tail: string; title: string; brands: Brand[] }) {
  if (!brands.length) return null
  return <nav aria-label={fill(seoText(w.lang).byBrand, { product: title })}><ul className="subs">{brands.slice(0, 24).map((b) =>
    <li key={b.handle}><Link href={`${w.path}${tail}/${b.handle}`} prefetch={false}>{b.name}<Pending /></Link></li>)}</ul></nav>
}
