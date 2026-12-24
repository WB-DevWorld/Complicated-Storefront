import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Notice } from "@/components"
import { addressDone, checkoutBasket } from "@/lib/basket"
import { deliveries } from "@/lib/medusa"
import { money } from "@/lib/money"
import { one, type Params, type Search } from "@/lib/page"

export const metadata: Metadata = { robots: { index: false } }
export default async function DeliveryPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { shop, lang, t, path, url, c } = await checkoutBasket(params)
  if (!addressDone(c)) redirect(`${url}/checkout`)
  const options = await deliveries(shop, c.id)
  const chosen = c.shipping_methods[0]?.shipping_option_id
  return <>
    <h1>{t.chooseDelivery}</h1><Notice t={t} code={one((await searchParams).error)} />
    {options.length === 0 ? <p className="panel">{t.noDelivery}</p> :
      <form className="form panel" method="post" action={`${path}/checkout/save-delivery`}>
        {options.map((o) => {
          const amount = o.amount ?? o.calculated_price?.calculated_amount
          return amount === undefined ? null : <label className="radio" key={o.id}>
            <input type="radio" name="option" value={o.id} defaultChecked={o.id === chosen} required />
            <span><strong>{o.name}</strong><br /><span className="soft">{o.type?.description}</span></span>
            <span className="price">{amount === 0 ? t.free : money(amount, c.currency_code, lang)}</span>
          </label>
        })}
        <button>{t.next}</button>
      </form>}
  </>
}
