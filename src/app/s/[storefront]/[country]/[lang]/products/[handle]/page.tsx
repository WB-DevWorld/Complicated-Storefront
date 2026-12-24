import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Notice } from "@/components"
import { publicBase } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import { market, product, type Variant } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, one, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }
const available = (v: Variant) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0
const words = (v: unknown) => (typeof v === "string" && v ? v : undefined)

async function find({ params }: Props) {
  const w = await where(params)
  const m = await market(w.shop, w.country)
  const handle = decodeURIComponent((await params).handle)
  const p = m && (await product(w.shop, m.region.id, handle))
  if (!m || !p) notFound()
  return { ...w, m, p, handle }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { shop, country, p, url, handle } = await find(props)
  const tail = `/products/${encodeURIComponent(handle)}`
  const languages: Record<string, string> = {}
  if (shop.indexedCountries.includes(country))
    for (const c of shop.indexedCountries) for (const l of languagesFor(shop, c)) languages[`${l}-${c.toUpperCase()}`] = `${publicBase(shop)}/${c}/${l}${tail}`
  return {
    title: p.title, description: p.description?.slice(0, 160),
    alternates: { canonical: url + tail, languages },
    openGraph: { title: p.title, images: p.thumbnail ? [p.thumbnail] : [] },
  }
}

export default async function ProductPage(props: Props) {
  const { shop, country, lang, t, path, url, m, p, handle } = await find(props)
  const s = await props.searchParams
  const rates = await ratesFor(shop)
  const v = p.variants.find((x) => x.id === one(s.v)) ?? p.variants.find((x) => x.calculated_price && available(x)) ?? p.variants[0]
  const here = `${path}/products/${encodeURIComponent(handle)}`
  const currency = m.region.currency_code
  const price = v?.calculated_price?.calculated_amount
  const steps = quantitySteps(v?.prices, currency)
  const local = price === undefined ? null : about(rates, price, currency, country, lang)
  const seller = words(p.metadata?.company_name)
  const data = v && price !== undefined && {
    "@context": "https://schema.org", "@type": "Product", name: p.title, sku: v.sku ?? undefined, image: p.images?.map((i) => i.url), description: p.description ?? undefined,
    offers: { "@type": "Offer", url: `${url}/products/${encodeURIComponent(handle)}`, price, priceCurrency: currency.toUpperCase(), availability: `https://schema.org/${available(v) ? "InStock" : "OutOfStock"}`, ...(seller ? { seller: { "@type": "Organization", name: seller } } : {}) },
  }
  return <article className="two">
    {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />}
    <div>{p.thumbnail ? <img className="pic" src={p.thumbnail} alt={p.title} /> : <span className="pic" />}</div>
    <div className="big">
      <Notice t={t} code={one(s.error)} />
      <h1>{p.title}</h1>
      {price === undefined ? <p>{t.noPrice}</p> : <p>
        <span className="price">{money(price, currency, lang)}</span>
        {local && rates && <span className="soft"><br />{t.about} {local}. {t.rateAt} {rates.at.toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. {t.yourBank}</span>}
      </p>}
      {p.variants.length > 1 && <><h2>{t.choices}</h2><ul className="choices">{p.variants.map((x) =>
        <li key={x.id}><Link href={`${here}?v=${x.id}`} replace scroll={false} aria-current={x.id === v?.id ? "true" : undefined}>{x.title}</Link></li>)}</ul></>}
      {v && <p className="soft">{available(v) ? t.inStock : t.outOfStock}{seller && ` · ${t.soldBy} ${seller}`}</p>}
      {steps.length > 0 && <div className="panel"><h2>{t.bulk}</h2><table>
        <thead><tr><th scope="col">{t.pieces}</th><th scope="col">{t.priceEach}</th></tr></thead>
        <tbody>{steps.map((x) => <tr key={x.from}><td>{x.to === null ? `${x.from} ${t.andMore}` : x.from === x.to ? x.from : `${x.from} – ${x.to}`}</td><td>{money(x.amount, currency, lang)}</td></tr>)}</tbody>
      </table></div>}
      {v && price !== undefined && available(v) && (m.canPay
        ? <form className="row" method="post" action={`${path}/basket/add`}>
            <input type="hidden" name="variant" value={v.id} /><input type="hidden" name="handle" value={handle} />
            <label>{t.quantity} <input type="number" name="quantity" min={1} max={100000} defaultValue={1} required /></label>
            <button>{t.add}</button>
          </form>
        : <p className="panel">{t.noCheckout}</p>)}
      {p.description && <div className="description">{p.description.replace(/<[^>]+>/g, " ")}</div>}
    </div>
  </article>
}
