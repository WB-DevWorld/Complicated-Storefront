import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Away } from "@/components/away"
import { Once } from "@/components/catalogue/once"
import { OrderRows } from "@/components/catalogue/order-rows"
import { today } from "@/components/catalogue/today"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { ownCart } from "@/lib/settle"
import { readShared } from "@/lib/shared-basket"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.sharedTitle, robots: { index: false, follow: false } }
}
/** Goods somebody else picked. Opening the page changes nothing, as a chat opens every link too, for its preview: the button puts them in the basket. */
export default async function Shared({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, t, path } = w
  if (!shop.shareBasket) notFound()
  const goods = readShared(one((await searchParams).p))
  if (!goods) return <div className="panel"><h1>{t.sharedBroken}</h1><p>{t.sharedBrokenBody}</p><p><Link className="button" href={path}>{t.keepShopping}</Link></p></div>
  const m = await market(shop, country)
  if (!m) return <><h1>{t.sharedTitle}</h1><Away w={w} /></>
  if (!m.canPay) return <><h1>{t.sharedTitle}</h1><p className="panel">{t.noCheckout}</p></>
  const [{ can, not }, mine] = await Promise.all([today(w, m.region, goods), ownCart(w)])
  return <>
    <h1>{t.sharedTitle}</h1>
    {can.length > 0 && <p>{t.sharedBody}</p>}
    {can.length > 0 && Boolean(mine?.items.length) && <p className="panel" role="status">{t.sharedHave}</p>}
    {not.length > 0 && <div className="notice" role="status"><h2>{t.sharedNot}</h2><ul>{not.map((x, i) => <li key={i}>{x.name ?? t.sharedGone}</li>)}</ul></div>}
    {can.length > 0 ? <Once className="sizes" method="post" action={`${path}/basket/add`}>
      <section className="panel"><OrderRows w={w} currency={m.region.currency_code} list={can} /></section>
      <button>{t.sharedAdd}</button>
    </Once> : <p><Link className="button" href={path}>{t.keepShopping}</Link></p>}
  </>
}
