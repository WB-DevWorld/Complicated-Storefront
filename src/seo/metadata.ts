import type { Metadata } from "next"
import { type Language, publicBase, type Storefront } from "@/lib/config"
import { countryName, languagesFor } from "@/lib/countries"
import type { Product } from "@/lib/medusa"
import { outside } from "@/media/address"
import { fill, seoText } from "@/text/seo"
import { hreflang, isListed, listedVersions, productTail, productVersions, versionUrl, type Where } from "./addresses"
import { catalogueLanguage, clip, isMainVersion, plain, productWords, writtenIn } from "./words"

/**
 * One function for each kind of page. Three rules hold everywhere:
 * - an address in a canonical, language link or preview is built from the shop's record, never from the Host header;
 * - a page names its other versions only when it is itself one that search engines may list;
 * - a closed country is noindex and nofollow, so a crawler doesn't walk one catalogue for each country in the world.
 */
const values = (w: Where, product = "") => ({ shop: w.shop.name, country: countryName(w.country, w.lang), product })
const robots = (w: Where, index: boolean): Metadata["robots"] => (isListed(w) ? (index ? { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } : { index: false, follow: true }) : { index: false, follow: false })

/** The page's own words, cut to what a result shows. Very short ones are helped by a plain sentence. */
function describe(own: string | null | undefined, plainly: string) {
  const text = clip(plain(own), 155)
  return text.length >= 50 ? text : text ? `${text.replace(/[.…]$/, "")}. ${plainly}` : plainly
}
function page(w: Where, o: { title: Metadata["title"]; preview: string; description: string; url: string; languages?: Record<string, string>; image?: string | null; index?: boolean }): Metadata {
  return {
    title: o.title, description: o.description, robots: robots(w, o.index ?? true),
    alternates: { canonical: o.url, ...(isListed(w) && o.languages ? { languages: o.languages } : {}) },
    openGraph: { type: "website", siteName: w.shop.name, locale: `${w.lang}_${w.country.toUpperCase()}`, title: o.preview, description: o.description, url: o.url, ...(o.image ? { images: [{ url: o.image, alt: o.preview }] } : {}) },
    twitter: { card: o.image ? "summary_large_image" : "summary" },
  }
}

/** The country chooser: the version for everybody no other version fits. */
export function chooseMeta(shop: Storefront, title: string): Metadata {
  const url = publicBase(shop)
  return { metadataBase: new URL(shop.publicOrigin), title, ...(shop.seo.about ? { description: clip(shop.seo.about, 155) } : {}), alternates: { canonical: url, languages: { "x-default": url, ...hreflang(shop, listedVersions(shop), "") } }, robots: { index: shop.seo.indexedCountries.length > 0, follow: true } }
}
/** For the country layout: what a page says unless it says otherwise. */
export function countryMeta(w: Where): Metadata {
  const name = fill(seoText(w.lang).homeTitle, values(w))
  return { metadataBase: new URL(w.shop.publicOrigin), title: { default: name, template: `%s | ${name}` }, manifest: `${w.shop.publicPath}/manifest.webmanifest?at=${w.country}/${w.lang}`, robots: robots(w, true) }
}
export function homeMeta(w: Where): Metadata {
  const t = seoText(w.lang), own = w.shop.seo.home[w.lang]
  const title = fill(own?.title ?? t.homeTitle, values(w))
  return page(w, {
    title: { absolute: title }, preview: title, description: fill(own?.description ?? t.homeDescription, values(w)), url: w.url, image: outside(w.shop, w.shop.content.home.flatMap((x) => (x.kind === "banner" && x.picture ? [x.picture.src] : []))[0] ?? w.shop.brand.logoUrl),
    languages: { "x-default": publicBase(w.shop), ...hreflang(w.shop, listedVersions(w.shop), "") },
  })
}
/**
 * A category, a collection, or all products. `tail` is its address after the language, such as
 * /categories/paint. `filtered` says that a filter or a sort is on: that view works, but it is not
 * a page of its own for search engines. `empty` says that the list has no product at all today.
 * `translated` says that the list's name is in this page's
 * language; without it, a second language is a copy of the version the catalogue is written in.
 */
export function listingMeta(w: Where, o: { tail: string; title: string; description?: string | null; page?: number; filtered?: boolean; empty?: boolean; translated?: boolean; image?: string | null }): Metadata {
  const t = seoText(w.lang), number = o.page && o.page > 1 ? o.page : 1
  const title = number > 1 ? `${o.title}, ${t.page} ${number}` : o.title
  const written = o.translated || isMainVersion(w.shop, w.country, w.lang)
  const url = written ? w.url + o.tail : versionUrl(w.shop, { country: w.country, lang: catalogueLanguage(w.shop) }, o.tail)
  return page(w, {
    title, preview: title, image: o.image, index: !o.filtered && !o.empty,
    description: describe(o.description, fill(t.listDescription, values(w, title))),
    // Each numbered page is its own page. Its neighbours are found by the links on it.
    url: number > 1 ? `${url}?page=${number}` : url,
    languages: number > 1 || o.filtered || o.empty || !written ? undefined : hreflang(w.shop, listedVersions(w.shop).filter((v) => o.translated || isMainVersion(w.shop, v.country, v.lang)), o.tail),
  })
}
/** A page the shop's staff wrote, such as returns. `languages` are the ones it is written in; in any other it is a copy. */
export function writtenMeta(w: Where, o: { tail: string; title: string; description: string; languages: Language[] }): Metadata {
  const spoken = languagesFor(w.shop, w.country)
  const lang = o.languages.includes(w.lang) ? w.lang : (o.languages.find((l) => spoken.includes(l)) ?? w.lang)
  return page(w, {
    title: o.title, preview: o.title, description: describe(o.description, fill(seoText(w.lang).pageDescription, values(w, o.title))),
    url: versionUrl(w.shop, { country: w.country, lang }, o.tail),
    languages: o.languages.includes(w.lang) ? hreflang(w.shop, listedVersions(w.shop).filter((v) => o.languages.includes(v.lang)), o.tail) : undefined,
  })
}
/** Search results: useful to people, endless to a crawler. */
export function searchMeta(w: Where, title: string): Metadata {
  return { title, robots: robots(w, false) }
}
export function productMeta(w: Where, p: Product): Metadata {
  const words = productWords(p, w.country, w.lang), tail = productTail(p)
  const written = writtenIn(w.shop, p, w.country, w.lang)
  const main = { country: w.country, lang: catalogueLanguage(w.shop) }
  return page(w, {
    title: words.seoTitle ?? words.title, preview: words.title, image: p.thumbnail,
    description: describe(words.metaDescription ?? words.description, fill(seoText(w.lang).productDescription, values(w, words.title))),
    // Without words of its own in this language, the page is a copy of the version it was written in.
    url: written ? w.url + tail : versionUrl(w.shop, main, tail),
    languages: written ? hreflang(w.shop, productVersions(w.shop, p), tail) : undefined,
  })
}
