import type { Metadata } from "next"
import Link from "next/link"
import { Icon, Notice } from "@/components"
import { LinePicture, Way } from "@/components/checkout"
import { cart } from "@/lib/medusa"
import { money } from "@/lib/money"
import { about, one, type Params, type Search, where } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { read } from "@/lib/session"

export const metadata: Metadata = { robots: { index: false } }
export default async function Basket({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, country, lang, t, path } = w
  const id = await read(shop, "cart", country)
  const [c, rates] = await Promise.all([id ? cart(shop, id) : null, ratesFor(shop)])
  const notice = <Notice t={t} code={one((await searchParams).error)} />
  if (!c || c.completed_at || !c.items.length) return <><Way w={w} at={0} />{notice}<div className="nothing"><Icon name="basket" /><h1>{t.basketEmpty}</h1><p><Link className="button" href={path}>{t.keepShopping}</Link></p></div></>
  const local = about(rates, c.item_total, c.currency_code, country, lang)
  return <>
    <Way w={w} at={0} />
    <h1>{t.basket}</h1>{notice}
    <div className="till">
      <ul className="panel bag">{c.items.map((i) => <li key={i.id}>
        <LinePicture w={w} line={i} />
        <div><h2><Link href={`${path}/products/${i.product_handle}`}>{i.product_title}</Link></h2>
          <p className="soft">{i.variant_title} · {money(i.unit_price, c.currency_code, lang)} {t.each}</p></div>
        <form className="row" method="post" action={`${path}/basket/update`}>
          <input type="hidden" name="line" value={i.id} />
          <label><span className="unseen">{t.quantity}, {i.product_title} </span><input type="number" name="quantity" min={1} max={100000} defaultValue={i.quantity} required /></label>
          <button className="quiet">{t.update}</button><button className="plain" name="remove" value="1" formNoValidate>{t.remove}</button>
          <span className="price">{money(i.total, c.currency_code, lang)}</span>
        </form>
      </li>)}</ul>
      <section className="panel sum"><h2>{t.yourOrder}</h2>
        <dl><div className="all"><dt>{t.items}</dt><dd className="price">{money(c.item_total, c.currency_code, lang)}</dd></div>
          <div><dt>{t.delivery}</dt><dd className="soft">{t.deliveryNext}</dd></div></dl>
        {local && <p className="soft">{t.about} {local}</p>}
        <p><Link className="button" href={`${path}/checkout`} prefetch={false}>{t.checkout}</Link></p><p><Link href={path}>{t.keepShopping}</Link></p>
      </section>
    </div>
  </>
}
