import type { Storefront } from "@/lib/config"
import { countryOpen, languagesFor, openCountries } from "@/lib/countries"
import { place } from "@/lib/page"
import { localPath } from "./kit/index.mjs"

/** The country and language of a page of this shop, or null for any other address. */
export function placeOf(shop: Storefront, path: string) {
  if (!path.startsWith(`${shop.publicPath}/`)) return null
  const [country = "", lang] = path.slice(shop.publicPath.length + 1).split(/[/?#]/)
  const language = countryOpen(shop, country) ? languagesFor(shop, country).find((l) => l === lang) : undefined
  return language ? place(shop, country, language) : null
}

/** Where to go after signing in: a page of this shop, never of the website it shares its address with. */
export function returnPath(shop: Storefront, wanted: string | null) {
  const path = localPath(wanted)
  const there = placeOf(shop, path)
  return there ? { path, there } : null
}

/** Used only when the browser no longer says which country it came from. */
export function anyPlace(shop: Storefront) {
  const country = [...shop.checkoutCountries, ...shop.seo.indexedCountries, shop.priceCountry].find((c) => c && countryOpen(shop, c)) ?? openCountries(shop, shop.defaultLanguage)[0]!.code
  return place(shop, country, languagesFor(shop, country)[0]!)
}
