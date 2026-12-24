import type { Metadata } from "next"
import Link from "next/link"
import { publicBase } from "@/lib/config"
import { countryName, languagesFor } from "@/lib/countries"
import { market, products } from "@/lib/medusa"
import { money } from "@/lib/money"
import { about, one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"

const PER_PAGE = 24
type Props = { params: Params; searchParams: Search }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { shop, country, url } = await where(params)
  const s = await searchParams
  const languages: Record<string, string> = { "x-default": publicBase(shop) }
  for (const c of shop.indexedCountries) for (const l of languagesFor(shop, c)) languages[`${l}-${c.toUpperCase()}`] = `${publicBase(shop)}/${c}/${l}`
  const page = Number(one(s.page)) || 1
  if (one(s.q)) return { robots: { index: false, follow: true } }
  return { alternates: { canonical: page > 1 ? `${url}?page=${page}` : url, ...(page === 1 && shop.indexedCountries.includes(country) ? { languages } : {}) } }
}

export default async function Catalogue({ params, searchParams }: Props) {
  const { shop, country, lang, t, path } = await where(params)
  const s = await searchParams
  const q = one(s.q)?.trim().slice(0, 100)
  const page = Math.min(Math.max(1, Math.floor(Number(one(s.page)) || 1)), 10_000)
  const [m, rates] = await Promise.all([market(shop, country), ratesFor(shop)])
  if (!m) return <p>{t.empty}</p>
  const { products: list, count } = await products(shop, m.region, { q, limit: PER_PAGE, offset: (page - 1) * PER_PAGE })
  const link = (n: number) => `${path}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(n) })}`
  return <>
    <h1>{q ? `${t.search}: ${q}` : `${shop.name} ${countryName(country, lang)}`}</h1>
    {q && <p className="soft">{count} {t.results}</p>}
    {!m.canPay && <p className="panel">{t.noCheckout}</p>}
    {list.length === 0 && <p>{q ? t.none : t.empty}</p>}
    <ul className="grid">{list.map((p) => {
      const amounts = p.variants.flatMap((v) => (v.calculated_price ? [v.calculated_price.calculated_amount] : []))
      const low = amounts.length ? Math.min(...amounts) : null
      const local = low === null ? null : about(rates, low, m.region.currency_code, country, lang)
      return <li className="card" key={p.id}><Link href={`${path}/products/${p.handle}`}>
        {p.thumbnail ? <img className="pic" src={p.thumbnail} alt="" loading="lazy" /> : <span className="pic" />}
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
