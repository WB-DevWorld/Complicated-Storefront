import type { Metadata } from "next"
import Link from "next/link"
import { ownPrices } from "@/auth/trade"
import { Icon } from "@/components"
import { CompareNow, FromMemory } from "@/components/catalogue/keep"
import { idsIn } from "@/components/catalogue/keep-words"
import { NewRow } from "@/components/catalogue/new-row"
import { Products } from "@/components/catalogue/product-card"
import { productsById } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"

const MOST = 60
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.saved, robots: { index: false } }
}
/** The products somebody saved. The browser remembers them and names them in the address, so a list can also be sent to a friend. */
export default async function Saved({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, t, path } = w
  const ids = idsIn(one((await searchParams).p), MOST)
  const [m, rates] = await Promise.all([market(shop, w.country), ratesFor(shop)])
  const list = m ? await ownPrices(shop, m.region, await productsById(shop, m.region, ids)) : []
  return <>
    <h1>{t.saved}</h1>
    <CompareNow shop={shop.id} href={`${path}/compare`} words={{ see: t.compareSee, count: [t.countOne, t.countMany] }} />
    {list.length > 0 ? <><p className="soft">{t.savedShare}</p><Products list={list} w={w} currency={m!.region.currency_code} rates={rates} first /></>
      : <div className="nothing"><Icon name="heart" /><p>{t.savedNone}</p><p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>}
    {!ids.length && <FromMemory shop={shop.id} list="saved" here={`${path}/saved`} />}
    {!list.length && <NewRow w={w} />}
  </>
}
