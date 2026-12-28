import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { pictureOf, Price, storesFor, wayTo } from "@/components/all-stores"
import { offersOf, searchesAll } from "@/lib/all-stores"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { Picture } from "@/media/picture"

type Props = { params: Params; searchParams: Search }
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await where(params)).t.offersTitle, robots: { index: false } }
}
/** One product, and what each shop that sells it asks. Only offers that are proven to be the same product, never ones with a similar name. */
export default async function Offers({ params, searchParams }: Props) {
  const w = await where(params), { t, shop, country } = w
  if (!searchesAll(shop)) notFound()
  const raw = await searchParams, stores = storesFor(w), store = one(raw.shop) ?? "", handle = one(raw.product) ?? ""
  if (!stores.has(store) || !handle || handle.length > 300) notFound()
  const m = await market(shop, country), currency = m?.region.currency_code
  const answer = currency ? await offersOf({ stores: [...stores.keys()], country, currency, store, handle }) : [], offers = answer?.filter((x) => stores.has(x.store)) ?? []
  const first = offers.find((x) => x.store === store && x.handle === handle) ?? offers[0]
  if (!first) return <><h1>{t.offersTitle}</h1><div className="nothing"><p role="status">{answer ? t.offersNone : t.allSilent}</p><p><a className="button" href={`${w.path}/shops/search`}>{t.allTitle}</a></p></div></>
  return <>
    <div className="same"><Picture picture={pictureOf(stores, first)} alt="" sizes="8rem" /><div><p className="soft">{t.offersTitle}</p><h1 lang={stores.get(first.store)!.language}>{first.title}</h1>{first.brand && <p className="soft">{first.brand}</p>}</div></div>
    <p className="intro">{t.offersWhy}</p>
    <ul className="offers">{offers.map((x) => { const s = stores.get(x.store)!; return <li className="panel" key={`${x.store} ${x.currency}`}>
      <div><h2>{s.name}</h2>{s.own && <p className="soft">{t.allThis}</p>}{x.seller && x.seller.title.toLowerCase() !== s.name.toLowerCase() && <p className="soft">{t.soldBy} {x.seller.title}</p>}</div>
      <p><Price w={w} x={x} /></p><p className={`stock ${x.inStock ? "yes" : "no"}`}>{x.inStock ? t.inStock : t.outOfStock}</p>
      <a className="button" href={wayTo(stores, x)} hrefLang={s.language}>{t.offersGo}<span className="unseen">: {s.name}</span></a>
    </li> })}</ul>
    {new Set(offers.map((x) => x.currency)).size > 1 && <p className="soft">{t.offersMoney}</p>}
  </>
}
