import { publicBase, type Language, type Storefront } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import type { Product } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { writtenIn } from "./words"

export type Where = ReturnType<typeof place>
export type Version = { country: string; lang: Language }

/** Every country and language that search engines may list. */
export const listedVersions = (shop: Storefront): Version[] =>
  shop.seo.indexedCountries.flatMap((country) => languagesFor(shop, country).map((lang) => ({ country, lang })))
export const isListed = (w: Where) => w.shop.seo.indexedCountries.includes(w.country)
export const versionUrl = (shop: Storefront, v: Version, tail = "") => `${publicBase(shop)}/${v.country}/${v.lang}${tail}`

export const productTail = (p: Pick<Product, "handle">) => `/products/${encodeURIComponent(p.handle)}`
/** The versions of a product whose words exist in that version's language. */
export const productVersions = (shop: Storefront, p: Pick<Product, "metadata">) => listedVersions(shop).filter((v) => writtenIn(shop, p, v.country, v.lang))
export const hreflang = (shop: Storefront, versions: Version[], tail: string): Record<string, string> =>
  Object.fromEntries(versions.map((v) => [`${v.lang}-${v.country.toUpperCase()}`, versionUrl(shop, v, tail)]))
