import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Notice } from "@/components"
import { isAvailable, market, product } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, one, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productMeta } from "@/seo/metadata"
import { Breadcrumbs, ProductData } from "@/seo/structured"
import { plain, productWords } from "@/seo/words"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

async function find({ params }: Props) {
  const w = await where(params)
  const m = await market(w.shop, w.country)
  const handle = decodeURIComponent((await params).handle)
  const p = m && (await product(w.shop, m.region.id, handle))
  if (!m || !p) notFound()
  return { ...w, m, p, handle }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const w = await find(props)
  return productMeta(w, w.p)
}

export default async function ProductPage(props: Props) {
  const w = await find(props)
  const { shop, country, lang, t, path, m, p, handle } = w
  const s = await props.searchParams
  const rates = await ratesFor(shop)
  const v = p.variants.find((x) => x.id === one(s.v)) ?? p.variants.find((x) => x.calculated_price && isAvailable(x)) ?? p.variants[0]
  const here = `${path}/products/${encodeURIComponent(handle)}`
  const currency = m.region.currency_code
  const price = v?.calculated_price?.calculated_amount
  const steps = quantitySteps(v?.prices, currency)
  const local = price === undefined ? null : about(rates, price, currency, country, lang)
  const seller = typeof p.metadata?.company_name === "string" ? p.metadata.company_name : ""
  const words = productWords(p, country, lang)
  return <article className="two">
    <Breadcrumbs where={w} items={[{ name: words.title, tail: `/products/${encodeURIComponent(handle)}` }]} />
    <ProductData where={w} product={p} canPay={m.canPay} />
    <div><Picture picture={picturesOf(p, v, shop)[0]} alt={words.title} sizes="(min-width: 800px) 50vw, 100vw" priority /></div>
    <div className="big">
      <Notice t={t} code={one(s.error)} />
      <h1>{words.title}</h1>
      {price === undefined ? <p>{t.noPrice}</p> : <p>
        <span className="price">{money(price, currency, lang)}</span>
        {local && rates && <span className="soft"><br />{t.about} {local}. {t.rateAt} {rates.at.toLocaleString(lang, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC. {t.yourBank}</span>}
      </p>}
      {p.variants.length > 1 && <><h2>{t.choices}</h2><ul className="choices">{p.variants.map((x) =>
        <li key={x.id}><Link href={`${here}?v=${x.id}`} replace scroll={false} aria-current={x.id === v?.id ? "true" : undefined}>{x.title}</Link></li>)}</ul></>}
      {v && <p className="soft">{isAvailable(v) ? t.inStock : t.outOfStock}{seller && ` · ${t.soldBy} ${seller}`}</p>}
      {steps.length > 0 && <div className="panel"><h2>{t.bulk}</h2><table>
        <thead><tr><th scope="col">{t.pieces}</th><th scope="col">{t.priceEach}</th></tr></thead>
        <tbody>{steps.map((x) => <tr key={x.from}><td>{x.to === null ? `${x.from} ${t.andMore}` : x.from === x.to ? x.from : `${x.from} – ${x.to}`}</td><td>{money(x.amount, currency, lang)}</td></tr>)}</tbody>
      </table></div>}
      {v && price !== undefined && isAvailable(v) && (m.canPay
        ? <form className="row" method="post" action={`${path}/basket/add`}>
            <input type="hidden" name="variant" value={v.id} /><input type="hidden" name="handle" value={handle} />
            <label>{t.quantity} <input type="number" name="quantity" min={1} max={100000} defaultValue={1} required /></label>
            <button>{t.add}</button>
          </form>
        : <p className="panel">{t.noCheckout}</p>)}
      {words.description && <div className="description">{plain(words.description)}</div>}
    </div>
  </article>
}
