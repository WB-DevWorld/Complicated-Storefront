import type { Metadata } from "next"
import Link from "next/link"
import { ownPrices } from "@/auth/trade"
import { Icon } from "@/components"
import { FromMemory, TakeAway } from "@/components/catalogue/keep"
import { idsIn } from "@/components/catalogue/keep-words"
import { NewRow } from "@/components/catalogue/new-row"
import { offered, sellable } from "@/components/catalogue/offer"
import { AddOrChoose } from "@/components/catalogue/product-card"
import { brief } from "@/components/catalogue/brief"
import { brandOf, productsById, specificationLines } from "@/lib/catalogue"
import { market, type Product } from "@/lib/medusa"
import { one, type Params, type Search, where } from "@/lib/page"
import { Icon } from "@/components"
import { Picture } from "@/media/picture"

const MOST = 4
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.compare, robots: { index: false } }
}
/** Up to four products side by side, with every specification that one of them has. */
export default async function Compare({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, country, t, path } = w, here = `${path}/compare`
  const ids = idsIn(one((await searchParams).p), MOST), m = await market(shop, country)
  const list = m ? await ownPrices(shop, m.region, await productsById(shop, m.region, ids)) : []
  if (!m || !list.length) return <><h1>{t.compare}</h1>
    <div className="nothing"><Icon name="compare" /><p>{t.compareNone}</p><p><Link className="button" href={`${path}/products`} prefetch={false}>{t.allProducts}</Link></p></div>
    {!ids.length && <FromMemory shop={shop.id} list="compare" here={here} />}<NewRow w={w} /></>
  const currency = m.region.currency_code
  const facts = (p: Product) => new Map(specificationLines(p, t).map((s) => [s.name, s.value]))
  const all = list.map((p) => ({ p, b: brief(w, m.region, p), facts: facts(p) }))
  const rows: { name: string; of: (x: (typeof all)[number]) => string | null | undefined }[] = [
    { name: t.brand, of: (x) => brandOf(x.p) }, { name: t.availability, of: (x) => (sellable(shop, currency, x.p).length ? t.inStock : t.outOfStock) },
    ...[...new Set(all.flatMap((x) => [...x.facts.keys()]))].map((name) => ({ name, of: (x: (typeof all)[number]) => x.facts.get(name) })),
  ]
  return <><h1>{t.compare}</h1>
    <div className="beside-each-other" tabIndex={0} role="region" aria-label={t.compare}><table>
      <thead><tr><td />{all.map(({ p, b }) => <th scope="col" key={p.id}>
        <Link href={b.href} prefetch={false}><Picture picture={b.picture} alt="" sizes="12rem" />{b.name}</Link>
        <span className="price">{b.price}</span>
        {m.canPay && <AddOrChoose p={p} kinds={offered(shop, country, currency, p)} title={b.name} w={w} />}
        <TakeAway shop={shop.id} list="compare" id={p.id} here={here} others={list.filter((x) => x.id !== p.id).map((x) => x.id)} words={{ takeAway: t.takeAway, name: b.name }} />
      </th>)}</tr></thead>
      <tbody>{rows.filter((r) => all.some((x) => r.of(x))).map((r) => <tr key={r.name}><th scope="row">{r.name}</th>{all.map((x) => <td key={x.p.id}>{r.of(x) ?? <span className="soft">–</span>}</td>)}</tr>)}</tbody>
    </table></div></>
}
