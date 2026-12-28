import { publicBase } from "@/lib/config"
import { type Article, articleTail, changedOn, type Topic, topicTail } from "@/lib/articles"
import { countryName } from "@/lib/countries"
import { brandOf, inWords, specificationsOf } from "@/lib/catalogue"
import { saidNew, stateOf } from "@/lib/condition"
import { isAvailable, type Product, type Variant } from "@/lib/medusa"
import type { Rating } from "@/lib/reviews"
import { sellerFor } from "@/lib/seller"
import { outside } from "@/media/address"
import { pagesOf } from "@/lib/pages"
import { contentText } from "@/text/content"
import { seoText } from "@/text/seo"
import { productTail, type Where } from "./addresses"
import { countWords } from "@/lib/reading"
import type { Block } from "@/settings/content"
import { clip, plain, productWords } from "./words"

/** `<` is escaped, so nothing in the catalogue can end the script early. */
function Data({ value }: { value: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...value }).replace(/</g, "\\u003c") }} />
}
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const shopId = (w: Where) => `${publicBase(w.shop)}#shop`

/** Who runs the shop, for the home page. */
export function ShopData({ where: w }: { where: Where }) {
  const { brand, seo, name } = w.shop
  const rule = seo.returns?.countries.includes(w.country) ? seo.returns : null
  const saidOn = rule?.page && pagesOf(w.shop).some((p) => p.name === rule.page) ? `${w.url}/pages/${rule.page}` : undefined
  const contact = { telephone: brand.phone, email: brand.email }
  return <Data value={{ "@graph": [
    {
      "@type": "OnlineStore", "@id": shopId(w), name, url: publicBase(w.shop), logo: outside(w.shop, brand.logoUrl), description: seo.about, ...contact,
      ...(contact.telephone || contact.email ? { contactPoint: { "@type": "ContactPoint", contactType: "customer service", ...contact } } : {}),
      ...(rule ? { hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy", applicableCountry: w.country.toUpperCase(), merchantReturnLink: saidOn,
        ...(rule.days ? {
          returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow", merchantReturnDays: rule.days,
          returnMethod: rule.how.map((h) => `https://schema.org/${h === "mail" ? "ReturnByMail" : "ReturnInStore"}`),
          returnFees: `https://schema.org/${rule.paidBy === "shop" ? "FreeReturn" : "ReturnFeesCustomerResponsibility"}`,
        } : { returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted" }),
      } } : {}),
      ...(brand.sameAs?.length ? { sameAs: brand.sameAs } : {}),
    },
    { "@type": "WebSite", "@id": `${w.url}#website`, name: `${name} ${countryName(w.country, w.lang)}`, url: w.url, inLanguage: `${w.lang}-${w.country.toUpperCase()}`, publisher: { "@id": shopId(w) } },
  ] }} />
}

// Google knows these kinds of choice. Any other is still told apart by the variant's name.
const VARIES: [RegExp, string][] = [[/^(colou?rs?|couleurs?)$/i, "color"], [/^(sizes?|tailles?)$/i, "size"], [/^(materials?|mati[eè]res?)$/i, "material"], [/^(patterns?|motifs?)$/i, "pattern"]]
/** A barcode that the makers' numbering body gives out, with a right last digit. Shops also put their own codes in these fields, and those must not be passed off as one. */
export function gtinOf(v: Pick<Variant, "sku" | "ean" | "upc" | "barcode">): string | undefined {
  return [v.ean, v.upc, v.barcode !== v.sku ? v.barcode : null].map((x) => x?.trim() ?? "").find((x) => {
    if (!/^(\d{8}|\d{12,14})$/.test(x)) return false
    // Numbers kept for use inside one shop.
    if (x.length === 8 ? /^[02]/.test(x) : /^(2|0[24])/.test(x.padStart(14, "0").slice(1))) return false
    const long = x.padStart(14, "0"), sum = [...long.slice(0, 13)].reduce((n, d, i) => n + Number(d) * (i % 2 ? 1 : 3), 0)
    return (10 - (sum % 10)) % 10 === Number(long[13])
  })
}
const choices = (p: Product, v: Variant) => (v.options ?? []).flatMap((o) => {
  const title = p.options?.find((x) => x.id === o.option_id)?.title.trim() ?? ""
  const kind = VARIES.find(([name]) => name.test(title))?.[1]
  return kind && o.value ? [[kind, o.value] as const] : []
})

/**
 * The product as search engines and AI search read it. It says only what the page shows: no
 * return rules or delivery times are made up, and `rating` is only what customers of this product said. A variant without a price is left
 * out. `canPay` false leaves the stock out too, because nobody can buy it here yet.
 */
export function ProductData({ where: w, product: p, canPay = true, rating = null, kinds = [], seller }: { where: Where; product: Product; canPay?: boolean; rating?: Rating | null; kinds?: string[]; /** Who sells it, where Medusa names no company. */ seller?: string }) {
  const priced = p.variants.filter((v) => (v.calculated_price?.calculated_amount ?? 0) > 0)
  if (!priced.length) return null
  const words = productWords(p, w.country, w.lang), url = w.url + productTail(p)
  const brand = brandOf(p)
  const images = p.images?.length ? p.images.map((i) => outside(w.shop, i.url)!) : p.thumbnail ? [outside(w.shop, p.thumbnail)!] : undefined
  const facts = specificationsOf(p), state = stateOf(p)?.schema ?? (saidNew(p) ? "NewCondition" : undefined)
  const about = {
    description: clip(plain(words.description), 5000) || undefined, image: images,
    ...(kinds.length ? { category: kinds.join(" > ") } : {}),
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    ...(facts.length ? { additionalProperty: facts.map((f) => ({ "@type": "PropertyValue", name: f.name, value: inWords(f.value, w.t), unitText: f.unit })) } : {}),
    // On the whole product, never on one kind of it: people review the product.
    ...(rating ? {
      aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average, bestRating: 5, reviewCount: rating.count },
      review: rating.list.slice(0, 10).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.name }, datePublished: r.at.slice(0, 10), reviewBody: r.words, inLanguage: r.lang, reviewRating: { "@type": "Rating", ratingValue: r.stars, bestRating: 5 } })),
    } : {}),
  }
  const offer = (v: Variant, at: string) => {
    const { sold, name = null } = sellerFor(w.shop, v.calculated_price!.currency_code, p, v)
    return {
      "@type": "Offer", url: at, price: v.calculated_price!.calculated_amount, priceCurrency: v.calculated_price!.currency_code.toUpperCase(),
      ...(canPay ? { availability: `https://schema.org/${isAvailable(v) && sold ? "InStock" : "OutOfStock"}` } : {}),
      ...(state ? { itemCondition: `https://schema.org/${state}` } : {}),
      ...(name ?? seller ? { seller: { "@type": "Organization", name: name ?? seller } } : {}),
    }
  }
  const only = priced[0]!
  if (p.variants.length === 1) return <Data value={{ "@type": "Product", "@id": `${url}#product`, name: words.title, sku: only.sku ?? undefined, gtin: gtinOf(only), ...about, offers: offer(only, url) }} />
  const varies = [...new Set(priced.flatMap((v) => choices(p, v)).map(([kind]) => `https://schema.org/${kind}`))]
  return <Data value={{
    "@type": "ProductGroup", "@id": `${url}#product`, name: words.title, url, productGroupID: p.external_id || p.id, ...about,
    ...(varies.length ? { variesBy: varies } : {}),
    hasVariant: priced.map((v) => {
      const at = `${url}?v=${encodeURIComponent(v.id)}`
      return { "@type": "Product", name: `${words.title}, ${v.title}`, sku: v.sku ?? undefined, gtin: gtinOf(v), image: v.thumbnail ? [v.thumbnail] : images, ...Object.fromEntries(choices(p, v)), offers: offer(v, at) }
    }),
  }} />
}

/** The products on one page of a list, in the order shown. `start` is the first one's place in the whole list. */
export function ListingData({ where: w, tail, title, products, start = 1 }: { where: Where; tail: string; title: string; products: Product[]; start?: number }) {
  if (!products.length) return null
  return <Data value={{ "@type": "CollectionPage", name: title, url: w.url + tail, isPartOf: { "@id": `${w.url}#website` }, mainEntity: { "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: start + i, url: w.url + productTail(p), name: productWords(p, w.country, w.lang).title })) } }} />
}

/** An article as search engines read it. The shop publishes it; a person is its author only when staff gave a name. */
export function ArticleData({ where: w, article: a, words, topics = [], products = [] }: { where: Where; article: Article; words: { title: string; description: string; foreign?: string; body: Block[] }; /** Its topics, and the products named with it that are sold here. */ topics?: Topic[]; products?: Product[] }) {
  const url = w.url + articleTail(a), image = outside(w.shop, a.picture?.src)
  const cited = words.body.flatMap((b) => (b.kind === "sources" ? b.sources.map((s) => (s.to ? { "@type": "CreativeWork", name: s.name, url: s.to.startsWith("/") ? w.url + s.to : s.to } : s.name)) : []))
  const publisher = { "@type": "Organization", "@id": shopId(w), name: w.shop.name, url: publicBase(w.shop), logo: outside(w.shop, w.shop.brand.logoUrl) }
  return <Data value={{
    "@type": "BlogPosting", "@id": `${url}#article`, mainEntityOfPage: url, headline: words.title, description: clip(plain(words.description), 300) || undefined, image: image ? [image] : undefined,
    datePublished: a.date, dateModified: changedOn(a), inLanguage: words.foreign ?? w.lang, wordCount: countWords(words.body), ...(cited.length ? { citation: cited } : {}), author: a.author ? { "@type": "Person", name: a.author } : publisher, publisher,
    ...(topics.length ? { about: topics.map((x) => ({ "@type": "Thing", name: x.title[w.lang] ?? Object.values(x.title)[0], url: w.url + topicTail(x) })) } : {}),
    // "Thing", because a "Product" here would have no price and count as a faulty one.
    ...(products.length ? { mentions: products.map((p) => ({ "@type": "Thing", name: productWords(p, w.country, w.lang).title, url: w.url + productTail(p) })) } : {}),
  }} />
}
/** A landing page. It has no date: only staff know when it last changed. */
export function PageData({ where: w, tail, title, lang }: { where: Where; tail: string; title: string; lang: string }) {
  return <Data value={{ "@type": "WebPage", name: title, url: w.url + tail, inLanguage: lang, isPartOf: { "@id": `${w.url}#website` } }} />
}
/** The articles on one page of /articles, or about one topic. */
export function ArticlesData({ where: w, list, topic }: { where: Where; list: Article[]; topic?: { tail: string; title: string } }) {
  if (topic) return <Data value={{ "@type": "CollectionPage", name: topic.title, url: w.url + topic.tail, isPartOf: { "@id": `${w.url}#website` },
    mainEntity: { "@type": "ItemList", itemListElement: list.map((a, i) => ({ "@type": "ListItem", position: i + 1, url: w.url + articleTail(a), name: a.title[w.lang] ?? Object.values(a.title)[0] })) } }} />
  return <Data value={{ "@type": "Blog", "@id": `${w.url}/articles#blog`, url: `${w.url}/articles`, name: `${contentText(w.lang).articles}, ${w.shop.name}`, publisher: { "@id": shopId(w) },
    blogPost: list.map((a) => ({ "@type": "BlogPosting", "@id": `${w.url}${articleTail(a)}#article`, url: w.url + articleTail(a), headline: a.title[w.lang] ?? Object.values(a.title)[0], datePublished: a.date })) }} />
}

/** The way from the home page to here. `items` leaves out Home; the last one is this page. `tail` starts with a slash. */
export function Breadcrumbs({ where: w, items }: { where: Where; items: { name: string; tail: string }[] }) {
  const t = seoText(w.lang), all = [{ name: t.home, tail: "" }, ...items]
  return <>
    <nav className="breadcrumbs" aria-label={t.trail}><ol>{all.map((x, i) =>
      <li key={x.tail}>{i === all.length - 1 ? <span aria-current="page">{x.name}</span> : <a href={w.path + x.tail}>{x.name}</a>}</li>)}</ol></nav>
    <Data value={{ "@type": "BreadcrumbList", itemListElement: all.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, item: w.url + x.tail })) }} />
  </>
}
