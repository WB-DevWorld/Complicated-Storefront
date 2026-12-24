import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Pending } from "@/components"
import { market } from "@/lib/medusa"
import { money } from "@/lib/money"
import { where } from "@/lib/page"
import { type PriceList, priceList, priceLists, priceRows } from "@/lib/price-lists"
import { factsText, priceListHidden } from "@/seo/lists"
import { listingMeta } from "@/seo/metadata"
import { Breadcrumbs, ListingData } from "@/seo/structured"
import { productWords } from "@/seo/words"
import { fill, seoText } from "@/text/seo"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; list: string[] }> }

/** What a category, a brand or a size costs today, such as /prices/paint/20-l. Only the lists `priceLists` finds exist. */
async function find({ params }: Props) {
  const w = await where(params), m = await market(w.shop, w.country)
  const l = m && (await priceList(w.shop, m.region, (await params).list))
  if (!m || !l) notFound()
  const found = await priceRows(w.shop, m.region, l)
  if (!found.rows.length) notFound()
  return { w, m, l, ...found, tail: `/prices/${l.path}`, currency: m.region.currency_code }
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { w, l, facts, currency, tail } = await find(props)
  return listingMeta(w, { tail, title: l.name, own: { hidden: priceListHidden(w.shop, l, w.lang) }, facts: { ...facts, currency }, as: "prices" })
}
export default async function PriceListPage(props: Props) {
  const { w, m, l, rows, cut, facts, currency, tail } = await find(props)
  const { t, lang, path } = w, say = seoText(lang), title = fill(say.priceOf, { product: l.name })
  const all = [...(await priceLists(w.shop, m.region)).values()], day = new Date()
  const whole = l.category && (l.brand || l.size) ? all.find((x) => x.category?.id === l.category!.id && !x.brand && !x.size) : undefined
  const near = l.category ? all.filter((x) => x.category?.id === l.category!.id && x !== l && x !== whole) : all.filter((x) => x.category && x.brand?.handle === l.brand!.handle)
  const products = [...new Map(rows.map((r) => [r.product.id, r.product])).values()]
  const shop = l.category ? `/categories/${encodeURIComponent(l.category.handle)}` : `/brands/${l.brand!.handle}`
  const Links = ({ name, some }: { name: string; some: PriceList[] }) => some.length > 0 && <nav aria-label={name}><h2>{name}</h2>
    <ul className="subs">{some.map((x) => <li key={x.path}><Link href={`${path}/prices/${x.path}`} prefetch={false}>{x.size ?? x.name}<Pending /></Link></li>)}</ul></nav>
  return <>
    <ListingData where={w} tail={tail} title={title} products={products} />
    <Breadcrumbs where={w} items={[{ name: say.priceLists, tail: "/prices" }, ...(whole ? [{ name: whole.name, tail: `/prices/${whole.path}` }] : []), { name: l.name, tail }]} />
    <h1>{title}</h1>
    <p>{factsText(facts, currency, lang)}{cut && ` ${fill(say.priceCut, { count: String(rows.length) })}`}</p>
    <p className="soft">{fill(say.priceRead, { day: day.toLocaleDateString(`${lang}-${w.country.toUpperCase()}`, { dateStyle: "long", timeZone: "UTC" }) })}</p>
    <p><Link className="button quiet" href={`${path}${shop}`} prefetch={false}>{fill(say.priceShop, { product: (l.category ?? l.brand!).name })}<Pending /></Link></p>
    <table>
      <thead><tr><th scope="col">{t.products}</th><th scope="col">{t.price}</th></tr></thead>
      <tbody>{rows.map(({ product: p, variant: v, price, inStock }) => <tr key={v.id}>
        <td><Link href={`${path}/products/${encodeURIComponent(p.handle)}${p.variants.length > 1 ? `?v=${encodeURIComponent(v.id)}` : ""}`} prefetch={false}>{productWords(p, w.country, lang).title}</Link>
          <br /><small className="soft">{p.variants.length > 1 && `${v.title} · `}{inStock ? t.inStock : t.outOfStock}</small></td><td>{money(price, currency, lang)}</td>
      </tr>)}</tbody>
    </table>
    <Links name={say.pricesByBrand} some={near.filter((x) => x.brand)} />
    <Links name={say.pricesBySize} some={near.filter((x) => x.size)} />
  </>
}
