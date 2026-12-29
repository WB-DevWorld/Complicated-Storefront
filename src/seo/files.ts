import { articlesOf, articleTail } from "@/lib/articles"
import { publicBase, type Storefront } from "@/lib/config"
import { countryName } from "@/lib/countries"
import type { Product } from "@/lib/medusa"
import { pageLanguages, pagesOf } from "@/lib/pages"
import { contentText } from "@/text/content"
import { fill, seoText } from "@/text/seo"
import { outside } from "@/media/address"
import { listedVersions, productTail, versionUrl, type Version, type Where } from "./addresses"
import { clip, writtenIn } from "./words"

/** What search and AI crawlers fetch instead of a page: robots.txt, sitemaps and llms.txt. */

/** How every parameter that filters, sorts or searches a list begins. A new filter goes here too. Specifications are s.<name>=. */
export const ENDLESS = ["q=", "sort=", "brand=", "stock=", "sale=", "min=", "max=", "show=", "s."]
/** Products in one sitemap. Search engines take 50,000 addresses in a file; a smaller file answers quickly. */
export const PER_SITEMAP = 1000

/**
 * The rules a shop needs in the robots.txt at the top of its public host name. A shop on its own
 * host name serves them itself. A shop under a path of another website can't: crawlers read only
 * that website's file, so its owner copies these lines there. Search and AI crawlers are all
 * welcome, and filters, sorting and search results are closed to all of them, because every
 * combination would be one more address to crawl.
 */
export function robotsTxt(shop: Storefront): string {
  const p = shop.publicPath
  return [
    "User-agent: *",
    ...ENDLESS.flatMap((start) => [`Disallow: ${p}/*?${start}`, `Disallow: ${p}/*&${start}`]),
    ...(shop.seo.indexedCountries.length ? ["", `Sitemap: ${publicBase(shop)}/sitemap.xml`] : []), "",
  ].join("\n")
}

const xml = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`)
const HEAD = `<?xml version="1.0" encoding="UTF-8"?>\n`
const w3cDate = (s: string | undefined) => (s && !Number.isNaN(Date.parse(s)) ? `<lastmod>${new Date(s).toISOString()}</lastmod>` : "")

export const sitemapName = (v: Version, part: number) => `${v.country}-${v.lang}-${part}.xml`
/** The file names a sitemap index lists: one for each version and each thousand products. */
export const sitemapNames = (shop: Storefront, products: number) =>
  listedVersions(shop).flatMap((v) => Array.from({ length: Math.max(1, Math.ceil(products / PER_SITEMAP)) }, (_, i) => sitemapName(v, i + 1)))
export function readSitemapName(shop: Storefront, name: string): (Version & { part: number }) | null {
  const [, country, lang, part] = /^([a-z]{2})-([a-z]{2})-([1-9]\d{0,3})\.xml$/.exec(name) ?? []
  const version = listedVersions(shop).find((v) => v.country === country && v.lang === lang)
  return version ? { ...version, part: Number(part) } : null
}
export const sitemapIndex = (shop: Storefront, products: number) =>
  `${HEAD}<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitemapNames(shop, products).map((n) => `<sitemap><loc>${xml(`${publicBase(shop)}/sitemaps/${n}`)}</loc></sitemap>`).join("")}</sitemapindex>`

export type Listed = Pick<Product, "handle" | "updated_at" | "thumbnail" | "metadata">
/** The address of a page after the language, with the day its words changed when that is known. */
export type Tail = string | { tail: string; changed: string; /** Its own picture, with the whole address. */ image?: string }
/** Only pages that are their own canonical: a product without words in this language is left out. `tails` are the version's other pages, such as its categories. */
export function sitemap(shop: Storefront, v: Version, products: Listed[], tails: Tail[] = []): string {
  const rows = [
    ...tails.map((t) => (typeof t === "string" ? { tail: t, changed: undefined, image: undefined } : t)).map(({ tail, changed, image }) => `<url><loc>${xml(versionUrl(shop, v, tail))}</loc>${w3cDate(changed)}${image ? `<image:image><image:loc>${xml(image)}</image:loc></image:image>` : ""}</url>`),
    ...products.filter((p) => writtenIn(shop, p, v.country, v.lang)).map((p) =>
      `<url><loc>${xml(versionUrl(shop, v, productTail(p)))}</loc>${w3cDate(p.updated_at)}${p.thumbnail ? `<image:image><image:loc>${xml(outside(shop, p.thumbnail)!)}</image:loc></image:image>` : ""}</url>`),
  ]
  return `${HEAD}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${rows.join("")}</urlset>`
}

/** How many articles the feed and llms.txt name. */
const NEWEST = 20
/** RSS for people and programs that follow the shop's articles, in the language of the page. Hidden ones and those outside their time stay out. */
export function articlesFeed(w: Where): string {
  const t = seoText(w.lang), names = { shop: w.shop.name, country: countryName(w.country, w.lang), product: "" }
  const items = articlesOf(w.shop).filter((a) => !a.hidden && a.body[w.lang] && a.title[w.lang]).slice(0, NEWEST).map((a) => {
    const url = xml(w.url + articleTail(a))
    return `<item><title>${xml(a.title[w.lang]!)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${new Date(a.date).toUTCString()}</pubDate>${a.description[w.lang] ? `<description>${xml(a.description[w.lang]!)}</description>` : ""}</item>`
  })
  return `${HEAD}<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${xml(`${contentText(w.lang).articles}, ${w.shop.name}`)}</title><link>${xml(`${w.url}/articles`)}</link><description>${xml(fill(t.articlesDescription, names))}</description><language>${w.lang}-${w.country}</language><atom:link href="${xml(`${w.url}/articles/feed.xml`)}" rel="self" type="application/rss+xml"/>${items.join("")}</channel></rss>`
}

/**
 * A short guide for AI assistants. Google says it doesn't use this file; some assistants and
 * coding agents do. It holds only what the shop's record says, so it can't drift from the shop.
 */
export function llmsTxt(shop: Storefront): string {
  const base = publicBase(shop), { brand, seo } = shop
  const contact = [brand.phone && `Phone: ${brand.phone}`, brand.whatsapp && `WhatsApp: https://wa.me/${brand.whatsapp}`, brand.email && `Email: ${brand.email}`].filter(Boolean)
  const versions = listedVersions(shop)
  // The shop's own pages, such as returns, in the first version they are written in.
  const pages = pagesOf(shop).flatMap((p) => { const v = versions.find((x) => pageLanguages(p).includes(x.lang)); return v && !p.hidden ? [`- [${p.title[v.lang] ?? p.name}](${versionUrl(shop, v, `/pages/${p.name}`)})`] : [] })
  const articles = articlesOf(shop).filter((a) => !a.hidden).flatMap((a) => { const v = versions.find((x) => a.body[x.lang]); return v ? [`- [${a.title[v.lang] ?? a.name}](${versionUrl(shop, v, articleTail(a))})${a.description[v.lang] ? `: ${clip(a.description[v.lang]!, 200)}` : ""}`] : [] }).slice(0, NEWEST)
  return [
    `# ${shop.name}`, "",
    ...(seo.about ? [`> ${seo.about}`, ""] : []),
    "Prices, stock and delivery differ by country. Read them on the country's own page, at the time they are needed.",
    ...(versions.length ? ["", "## Shops by country", "", ...versions.map((v) => `- [${countryName(v.country, "en")}, ${new Intl.DisplayNames(["en"], { type: "language" }).of(v.lang)}](${versionUrl(shop, v)})`)] : []),
    "", "## Finding a product", "",
    `- [All countries](${base})`,
    ...(versions.length ? [`- [Sitemap of every product](${base}/sitemap.xml)`] : []),
    // Not the categories: before products are sorted into them, that address only leads on to this one.
    ...versions.slice(0, 1).map((v) => `- [All products](${versionUrl(shop, v, "/products")})`),
    "- Each product page has its price, stock and quantity prices as text and as schema.org Product data.",
    ...(pages.length ? ["", "## Rules and help", "", ...pages] : []),
    ...(articles.length ? ["", "## Guides and advice", "", ...articles] : []),
    ...(contact.length ? ["", "## Contact", "", ...contact.map((c) => `- ${c}`)] : []), "",
  ].join("\n")
}

export const answerXml = (body: string) => new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=900" } })
/** Half a sitemap would say that the rest is gone. This asks the crawler to come back. */
export const laterXml = () => new Response("Please try again later", { status: 503, headers: { "retry-after": "600", "cache-control": "no-store" } })
