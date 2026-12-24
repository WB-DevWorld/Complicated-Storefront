import type { Metadata } from "next"
import Link from "next/link"
import { Notice } from "@/components"
import { cart } from "@/lib/medusa"
import { money } from "@/lib/money"
import { about, one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { read } from "@/lib/session"

export const metadata: Metadata = { robots: { index: false } }
export default async function Basket({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { shop, country, lang, t, path } = await where(params)
  const id = await read(shop, "cart", country)
  const [c, rates] = await Promise.all([id ? cart(shop, id) : null, ratesFor(shop)])
  const notice = <Notice t={t} code={one((await searchParams).error)} />
  if (!c || c.completed_at || !c.items.length) return <><h1>{t.basket}</h1>{notice}<p>{t.basketEmpty}</p><p><Link className="button" href={path}>{t.keepShopping}</Link></p></>
  const local = about(rates, c.item_total, c.currency_code, country, lang)
  return <>
    <h1>{t.basket}</h1>{notice}
    {c.items.map((i) => <div className="panel" key={i.id}>
      <h2><Link href={`${path}/products/${i.product_handle}`}>{i.product_title}</Link></h2>
      <p className="soft">{i.variant_title} · {money(i.unit_price, c.currency_code, lang)} {t.each}</p>
      <form className="row" method="post" action={`${path}/basket/update`}>
        <input type="hidden" name="line" value={i.id} />
        <label>{t.quantity} <input type="number" name="quantity" min={1} max={100000} defaultValue={i.quantity} required /></label>
        <button>{t.update}</button><button className="plain" name="remove" value="1" formNoValidate>{t.remove}</button>
        <span className="price">{money(i.total, c.currency_code, lang)}</span>
      </form>
    </div>)}
    <p className="price">{t.items}: {money(c.item_total, c.currency_code, lang)}</p>
    {local && <p className="soft">{t.about} {local}</p>}
    <p className="row"><Link className="button" href={`${path}/checkout`} prefetch={false}>{t.checkout}</Link><Link href={path}>{t.keepShopping}</Link></p>
  </>
}
