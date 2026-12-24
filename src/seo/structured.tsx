import { publicBase } from "@/lib/config"
import { countryName } from "@/lib/countries"
import { brandOf, specificationsOf } from "@/lib/catalogue"
import { isAvailable, type Product, type Variant } from "@/lib/medusa"
import { sellerFor } from "@/lib/seller"
import { outside } from "@/media/address"
import { seoText } from "@/text/seo"
import { productTail, type Where } from "./addresses"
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
  const contact = { telephone: brand.phone, email: brand.email }
  return <Data value={{ "@graph": [
    {
      "@type": "OnlineStore", "@id": shopId(w), name, url: publicBase(w.shop), logo: outside(w.shop, brand.logoUrl), description: seo.about, ...contact,
      ...(contact.telephone || contact.email ? { contactPoint: { "@type": "ContactPoint", contactType: "customer service", ...contact } } : {}),
      ...(brand.sameAs?.length ? { sameAs: brand.sameAs } : {}),
    },
    { "@type": "WebSite", "@id": `${w.url}#website`, name: `${name} ${countryName(w.country, w.lang)}`, url: w.url, inLanguage: `${w.lang}-${w.country.toUpperCase()}`, publisher: { "@id": shopId(w) } },
  ] }} />
}

// Google knows these kinds of choice. Any other is still told apart by the variant's name.
const VARIES: [RegExp, string][] = [[/^(colou?rs?|couleurs?)$/i, "color"], [/^(sizes?|tailles?)$/i, "size"], [/^(materials?|mati[eè]res?)$/i, "material"], [/^(patterns?|motifs?)$/i, "pattern"]]
const choices = (p: Product, v: Variant) => (v.options ?? []).flatMap((o) => {
  const title = p.options?.find((x) => x.id === o.option_id)?.title.trim() ?? ""
  const kind = VARIES.find(([name]) => name.test(title))?.[1]
  return kind && o.value ? [[kind, o.value] as const] : []
})

/**
 * The product as search engines and AI search read it. It says only what the page shows: no
 * reviews, ratings, return rules or delivery times are made up. A variant without a price is left
 * out. `canPay` false leaves the stock out too, because nobody can buy it here yet.
 */
export function ProductData({ where: w, product: p, canPay = true }: { where: Where; product: Product; canPay?: boolean }) {
  const priced = p.variants.filter((v) => (v.calculated_price?.calculated_amount ?? 0) > 0)
  if (!priced.length) return null
  const words = productWords(p, w.country, w.lang), url = w.url + productTail(p)
  const brand = brandOf(p)
  const images = p.images?.length ? p.images.map((i) => i.url) : p.thumbnail ? [p.thumbnail] : undefined
  const facts = specificationsOf(p)
  const about = {
    description: clip(plain(words.description), 5000) || undefined, image: images,
    ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
    ...(facts.length ? { additionalProperty: facts.map((f) => ({ "@type": "PropertyValue", name: f.name, value: f.value, unitText: f.unit })) } : {}),
  }
  const offer = (v: Variant, at: string) => {
    const { sold, name: seller } = sellerFor(w.shop, v.calculated_price!.currency_code, p, v)
    return {
      "@type": "Offer", url: at, price: v.calculated_price!.calculated_amount, priceCurrency: v.calculated_price!.currency_code.toUpperCase(),
      ...(canPay ? { availability: `https://schema.org/${isAvailable(v) && sold ? "InStock" : "OutOfStock"}` } : {}),
      ...(seller ? { seller: { "@type": "Organization", name: seller } } : {}),
    }
  }
  const only = priced[0]!
  if (p.variants.length === 1) return <Data value={{ "@type": "Product", "@id": `${url}#product`, name: words.title, sku: only.sku ?? undefined, ...about, offers: offer(only, url) }} />
  const varies = [...new Set(priced.flatMap((v) => choices(p, v)).map(([kind]) => `https://schema.org/${kind}`))]
  return <Data value={{
    "@type": "ProductGroup", "@id": `${url}#product`, name: words.title, url, productGroupID: p.external_id || p.id, ...about,
    ...(varies.length ? { variesBy: varies } : {}),
    hasVariant: priced.map((v) => {
      const at = `${url}?v=${encodeURIComponent(v.id)}`
      return { "@type": "Product", name: `${words.title}, ${v.title}`, sku: v.sku ?? undefined, image: v.thumbnail ? [v.thumbnail] : images, ...Object.fromEntries(choices(p, v)), offers: offer(v, at) }
    }),
  }} />
}

/** The products on one page of a list, in the order shown. `start` is the first one's place in the whole list. */
export function ListingData({ where: w, tail, title, products, start = 1 }: { where: Where; tail: string; title: string; products: Product[]; start?: number }) {
  if (!products.length) return null
  return <Data value={{ "@type": "CollectionPage", name: title, url: w.url + tail, isPartOf: { "@id": `${w.url}#website` }, mainEntity: { "@type": "ItemList", itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: start + i, url: w.url + productTail(p), name: productWords(p, w.country, w.lang).title })) } }} />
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
