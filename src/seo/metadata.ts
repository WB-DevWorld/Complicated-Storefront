import type { Metadata } from "next"
import { type Language, publicBase, type Storefront } from "@/lib/config"
import { type Article, articleLanguages, articlesOf, articleTail, changedOn, type Topic, topicLanguages, topicTail } from "@/lib/articles"
import { countryName, languagesFor } from "@/lib/countries"
import type { ListFacts } from "@/lib/catalogue"
import type { Product } from "@/lib/medusa"
import { outside } from "@/media/address"
import type { Job } from "@/settings/jobs"
import { contentText } from "@/text/content"
import { fill, seoText } from "@/text/seo"
import { hreflang, isListed, listedVersions, productTail, productVersions, versionUrl, type Where } from "./addresses"
import { factsText, type ListWords } from "./lists"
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
  // A very long product name would make even the plain sentence too long.
  return text.length >= 50 ? text : clip(text ? `${text.replace(/[.…]$/, "")}. ${plainly}` : plainly, 200)
}
/** A title a result shows whole, or nothing: the plain one is better than one cut in the middle. */
const short = (title: string, w: Where) => { const whole = `${title} | ${w.shop.name}`; return whole.length <= 65 ? whole : null }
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
  return { metadataBase: new URL(shop.publicOrigin), title, description: clip(shop.seo.about ?? fill(seoText(shop.defaultLanguage).chooseDescription, { shop: shop.name, country: "", product: "" }), 155), alternates: { canonical: url, languages: { "x-default": url, ...hreflang(shop, listedVersions(shop), "") } }, robots: { index: shop.seo.indexedCountries.length > 0, follow: true } }
}
/** For the country layout: what a page says unless it says otherwise. */
export function countryMeta(w: Where): Metadata {
  const name = fill(seoText(w.lang).homeTitle, values(w))
  return { metadataBase: new URL(w.shop.publicOrigin), title: { default: name, template: `%s | ${name}` }, manifest: `${w.shop.publicPath}/manifest.webmanifest?at=${w.country}/${w.lang}`, robots: robots(w, true) }
}
export function homeMeta(w: Where): Metadata {
  const t = seoText(w.lang), own = w.shop.seo.home[w.lang]
  const title = fill(own?.title ?? t.homeTitle, values(w)), says = w.shop.brand.tagline[w.lang]
  return page(w, {
    title: { absolute: title }, preview: title,
    // What the shop sells comes first, when its record says it.
    description: own?.description ? fill(own.description, values(w)) : clip(`${says ? `${says.replace(/[.\s]+$/, "")}. ` : ""}${fill(t.homeDescription, values(w))}`, 200), url: w.url, image: outside(w.shop, w.shop.content.home.flatMap((x) => (x.kind === "banner" && x.picture ? [x.picture.src] : []))[0] ?? w.shop.brand.logoUrl),
    languages: { "x-default": publicBase(w.shop), ...hreflang(w.shop, listedVersions(w.shop), "") },
  })
}
/**
 * A category, a collection, or all products. `tail` is its address after the language, such as
 * /categories/paint. `filtered` says that a filter or a sort is on: that view works, but it is not
 * a page of its own for search engines. `empty` says that the list has no product at all today.
 * `facts` are today's prices and brands, for the title and the description. `own` is what staff wrote.
 * `as` tells two pages about the same products apart, so that they don't answer the same search: the
 * price list (`prices`), and the list to shop from where there is a price list too (`shop`).
 * `translated` says that the list's name is in this page's
 * language; without it, a second language is a copy of the version the catalogue is written in.
 */
export function listingMeta(w: Where, o: { tail: string; title: string; description?: string | null; page?: number; filtered?: boolean; empty?: boolean; translated?: boolean; image?: string | null; facts?: (ListFacts & { currency: string }) | null; own?: ListWords; as?: "shop" | "prices" }): Metadata {
  const t = seoText(w.lang), number = o.page && o.page > 1 ? o.page : 1
  const plainName = o.as === "prices" ? fill(t.priceOf, { product: o.title }) : o.title
  const title = number > 1 ? `${plainName}, ${t.page} ${number}` : plainName
  const written = o.translated || isMainVersion(w.shop, w.country, w.lang)
  const url = written ? w.url + o.tail : versionUrl(w.shop, { country: w.country, lang: catalogueLanguage(w.shop) }, o.tail)
  const nth = number > 1 ? `, ${t.page} ${number}` : ""
  // A name of our own, such as "All products", is not what people search a price for.
  const full = o.own?.title ? fill(o.own.title, values(w)) + nth : o.facts?.price && !o.translated ? short(fill(o.as === "prices" ? t.priceTitle : o.as === "shop" ? t.shopTitle : t.listTitle, values(w, o.title)) + nth, w) : null
  const facts = o.facts && factsText(o.facts, o.facts.currency, w.lang), plainly = o.as === "prices" ? fill(t.priceDescription, values(w, o.title)) : fill(t.listDescription, values(w, title))
  const said = o.own?.description ? fill(o.own.description, values(w)) : o.description
  return page(w, {
    title: full ? { absolute: full } : title, preview: title, image: o.image, index: !o.filtered && !o.empty && !o.own?.hidden,
    // Every page of a long list has a description of its own.
    description: number > 1 ? clip(`${title}. ${plainly}`, 155) : describe(said, facts ? clip(`${title}: ${facts} ${plainly}`, 155) : plainly),
    // Each numbered page is its own page. Its neighbours are found by the links on it.
    url: number > 1 ? `${url}?page=${number}` : url,
    languages: number > 1 || o.filtered || o.empty || o.own?.hidden || !written ? undefined : hreflang(w.shop, listedVersions(w.shop).filter((v) => o.translated || isMainVersion(w.shop, v.country, v.lang)), o.tail),
  })
}
/** What staff wrote for a link in a chat or on social media. It changes nothing else. */
type Shared = { title?: string; description?: string; image?: string }
/** A page the shop's staff wrote, such as returns. `languages` are the ones it is written in; in any other it is a copy. */
export function writtenMeta(w: Where, o: { tail: string; title: string; description: string; languages: Language[]; hidden?: boolean; image?: string; /** Only for results; the heading and the preview keep the title. */ searchTitle?: string; share?: Shared }): Metadata {
  const spoken = languagesFor(w.shop, w.country)
  const lang = o.languages.includes(w.lang) ? w.lang : (o.languages.find((l) => spoken.includes(l)) ?? w.lang)
  const meta = page(w, {
    title: o.searchTitle ?? o.title, preview: o.share?.title ?? o.title, image: o.share?.image ?? o.image, index: !o.hidden, description: describe(o.description, fill(seoText(w.lang).pageDescription, values(w, o.title))),
    url: versionUrl(w.shop, { country: w.country, lang }, o.tail),
    languages: o.languages.includes(w.lang) && !o.hidden ? hreflang(w.shop, listedVersions(w.shop).filter((v) => o.languages.includes(v.lang)), o.tail) : undefined,
  })
  return o.share?.description ? { ...meta, openGraph: { ...meta.openGraph, description: o.share.description } } : meta
}
/** A job, such as painting a room. The page itself is for search engines; what comes out for one room is not. */
export function jobMeta(w: Where, job: Job, counted: boolean): Metadata {
  const usual = w.shop.defaultLanguage
  return writtenMeta(w, { tail: `/jobs/${job.name}`, title: job.title[w.lang] ?? job.title[usual] ?? job.name, description: job.description[w.lang] ?? job.description[usual] ?? "", languages: w.shop.languages.filter((l) => job.title[l]), hidden: counted })
}
/** One article. It follows the rule for a page staff wrote, and a preview shows its picture and dates. */
export function articleMeta(w: Where, a: Article, words: { title: string; description: string; searchTitle?: string; share?: Shared }): Metadata {
  const meta = writtenMeta(w, { tail: articleTail(a), title: words.title, description: words.description, searchTitle: words.searchTitle, share: words.share, languages: w.shop.languages.filter((l) => a.body[l]), hidden: a.hidden, image: outside(w.shop, a.picture?.src) })
  return { ...meta, openGraph: { ...meta.openGraph, type: "article", publishedTime: a.date, modifiedTime: changedOn(a), ...(a.author ? { authors: [a.author] } : {}) } }
}
/** The list of articles. Each numbered page is its own page; an empty list is not for search engines. */
export function articlesMeta(w: Where, number: number): Metadata {
  const title = contentText(w.lang).articles, meta = writtenMeta(w, {
    tail: "/articles", title: number > 1 ? `${title}, ${seoText(w.lang).page} ${number}` : title, description: fill(seoText(w.lang).articlesDescription, values(w)),
    languages: articleLanguages(w.shop), hidden: !articlesOf(w.shop).length,
  })
  // The feed of this page's own language, on every numbered page. Without an article in it the feed is empty, so it isn't named.
  const types = !articleLanguages(w.shop).includes(w.lang) ? undefined : { "application/rss+xml": `${w.url}/articles/feed.xml` }
  return number === 1 ? { ...meta, alternates: { ...meta.alternates, ...(types ? { types } : {}) } } : nth(meta, number, types)
}
/** A later page of a list is a page of its own, without other languages. */
function nth(meta: Metadata, number: number, types?: Record<string, string>): Metadata {
  const url = `${meta.alternates!.canonical}?page=${number}`
  return { ...meta, alternates: { canonical: url, ...(types ? { types } : {}) }, openGraph: { ...meta.openGraph, url } }
}
/** The articles about one topic. Search engines may list it in the languages that have enough of them (lib/articles.ts). */
export function topicMeta(w: Where, topic: Topic, title: { words: string; lang: Language }, number: number): Metadata {
  const languages = topicLanguages(w.shop, topic), nthWords = number > 1 ? `, ${seoText(w.lang).page} ${number}` : ""
  const meta = writtenMeta(w, {
    tail: topicTail(topic), title: title.words + nthWords, searchTitle: topic.searchTitle[title.lang] && topic.searchTitle[title.lang] + nthWords,
    description: (number === 1 && topic.description[title.lang]) || fill(seoText(w.lang).topicDescription, values(w, title.words + nthWords)), languages: languages.length ? languages : [title.lang],
    // Nor where nobody can read one of those languages.
    hidden: !languages.some((l) => languagesFor(w.shop, w.country).includes(l)),
  })
  return number === 1 ? meta : nth(meta, number)
}
/** Search results: useful to people, endless to a crawler. */
export function searchMeta(w: Where, title: string): Metadata {
  return { title, robots: robots(w, false) }
}
export function productMeta(w: Where, p: Product): Metadata {
  const words = productWords(p, w.country, w.lang), tail = productTail(p)
  const written = writtenIn(w.shop, p, w.country, w.lang)
  const main = { country: w.country, lang: catalogueLanguage(w.shop) }
  const priced = p.variants.some((v) => (v.calculated_price?.calculated_amount ?? 0) > 0)
  const full = !words.seoTitle && priced ? short(fill(seoText(w.lang).productTitle, values(w, words.title)), w) : null
  return page(w, {
    title: full ? { absolute: full } : words.seoTitle ?? words.title, preview: words.title, image: outside(w.shop, p.thumbnail ?? undefined),
    description: describe(words.metaDescription ?? words.description, fill(seoText(w.lang).productDescription, values(w, words.title))),
    // Without words of its own in this language, the page is a copy of the version it was written in.
    url: written ? w.url + tail : versionUrl(w.shop, main, tail),
    languages: written ? hreflang(w.shop, productVersions(w.shop, p), tail) : undefined,
  })
}
