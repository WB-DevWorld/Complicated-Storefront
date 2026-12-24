import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { countryName } from "@/lib/countries"
import { market, products } from "@/lib/medusa"
import { money } from "@/lib/money"
import { about, one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { homeMeta, listingMeta, searchMeta } from "@/seo/metadata"
import { ListingData, ShopData } from "@/seo/structured"

const PER_PAGE = 24
type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const w = await where(params), s = await searchParams, page = Number(one(s.page)) || 1
  if (one(s.q)) return searchMeta(w, w.t.search)
  return page > 1 ? listingMeta(w, { tail: "", title: w.t.products, page }) : homeMeta(w)
}

export default async function Catalogue({ params, searchParams }: Props) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  const s = await searchParams
  const q = one(s.q)?.trim().slice(0, 100)
  const page = Math.min(Math.max(1, Math.floor(Number(one(s.page)) || 1)), 10_000)
  const [m, rates] = await Promise.all([market(shop, country), ratesFor(shop)])
  if (!m) return <p>{t.empty}</p>
  const { products: list, count } = await products(shop, m.region, { q, limit: PER_PAGE, offset: (page - 1) * PER_PAGE })
  // A page past the end is not a page. Answering it with an empty list would make endless ones.
  if (page > 1 && !list.length) notFound()
  const link = (n: number) => `${path}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`
  return <>
    {!q && page === 1 && <ShopData where={w} />}
    {!q && <ListingData where={w} tail="" title={t.products} products={list} start={(page - 1) * PER_PAGE + 1} />}
    <h1>{q ? `${t.search}: ${q}` : `${shop.name} ${countryName(country, lang)}`}</h1>
    {q && <p className="soft">{count} {t.results}</p>}
    {!m.canPay && <p className="panel">{t.noCheckout}</p>}
    {list.length === 0 && <p>{q ? t.none : t.empty}</p>}
    <ul className="grid">{list.map((p) => {
      const amounts = p.variants.flatMap((v) => (v.calculated_price ? [v.calculated_price.calculated_amount] : []))
      const low = amounts.length ? Math.min(...amounts) : null
      const local = low === null ? null : about(rates, low, m.region.currency_code, country, lang)
      return <li className="card" key={p.id}><Link href={`${path}/products/${p.handle}`}>
        <Picture picture={picturesOf(p, null, shop)[0]} alt="" sizes="(min-width: 800px) 200px, 50vw" />
        <h2>{p.title}</h2>
        {low === null ? <span className="soft">{t.noPrice}</span> : <>
          <span className="price">{new Set(amounts).size > 1 && `${t.from} `}{money(low, m.region.currency_code, lang)}</span>
          {local && <div className="soft">{t.about} {local}</div>}
        </>}
      </Link></li>
    })}</ul>
    {count > PER_PAGE && <p className="row">
      {page > 1 && <Link href={link(page - 1)}>{t.prev}</Link>}
      <span>{page} / {Math.ceil(count / PER_PAGE)}</span>
      {page * PER_PAGE < count && <Link href={link(page + 1)}>{t.nextPage}</Link>}
    </p>}
  </>
}
