import type { Metadata } from "next"
import { publicBase, type Storefront } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import type { Product } from "@/lib/medusa"
import type { place } from "@/lib/page"

type Where = ReturnType<typeof place>

/** The same page in every country and language that search engines may list. */
export function versions(shop: Storefront, tail: string): Record<string, string> {
  return Object.fromEntries(shop.seo.indexedCountries.flatMap((c) => languagesFor(shop, c).map((l) => [`${l}-${c.toUpperCase()}`, `${publicBase(shop)}/${c}/${l}${tail}`])))
}
const listed = (w: Where) => w.shop.seo.indexedCountries.includes(w.country)

export function chooseMetadata(shop: Storefront, title: string): Metadata {
  return { title, alternates: { canonical: publicBase(shop), languages: { "x-default": publicBase(shop), ...versions(shop, "") } } }
}
/** What every page of a country says unless the page says otherwise. */
export function countryMetadata(w: Where, name: string): Metadata {
  return { title: { default: `${w.shop.name} ${name}`, template: `%s | ${w.shop.name}` }, manifest: `${w.shop.publicPath}/manifest.webmanifest?at=${w.country}/${w.lang}`, robots: listed(w) ? undefined : { index: false, follow: true } }
}
export function listMetadata(w: Where, o: { page: number; q?: string }): Metadata {
  if (o.q) return { robots: { index: false, follow: true } }
  return { alternates: { canonical: o.page > 1 ? `${w.url}?page=${o.page}` : w.url, ...(o.page === 1 && listed(w) ? { languages: { "x-default": publicBase(w.shop), ...versions(w.shop, "") } } : {}) } }
}
export const productTail = (p: Product) => `/products/${encodeURIComponent(p.handle)}`
export function productMetadata(w: Where, p: Product): Metadata {
  const tail = productTail(p)
  return {
    title: p.title, description: p.description?.slice(0, 160),
    alternates: { canonical: w.url + tail, languages: listed(w) ? versions(w.shop, tail) : {} },
    openGraph: { title: p.title, images: p.thumbnail ? [p.thumbnail] : [] },
  }
}
