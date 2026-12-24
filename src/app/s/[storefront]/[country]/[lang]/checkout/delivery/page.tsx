import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Notice } from "@/components"
import { addressLines, Parts, Summary, Way } from "@/components/checkout"
import { addressDone, checkoutBasket } from "@/lib/basket"
import { byBus, offered, priceOf, stationOf, wordsFor } from "@/lib/delivery"
import { deliveries } from "@/lib/medusa"
import { money } from "@/lib/money"
import { one, type Params, type Search } from "@/lib/page"
import { countBasket } from "@/measure/tally"

export const metadata: Metadata = { robots: { index: false } }
export default async function DeliveryPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, lang, t, path, url, c } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  countBasket(w, "delivery", c.id)
  const options = offered(await deliveries(shop, c.id))
  const chosen = c.shipping_methods[0]?.shipping_option_id
  return <>
    <Way w={w} at={1} /><Notice t={t} code={one((await searchParams).error)} />
    <div className="till">
    <Summary w={w} of={{ ...c, total: c.item_total }} edit />
    <Parts w={w} at={2} done={[addressLines(c.shipping_address!, c.email)]}>{options.length === 0 ? <p>{t.noDelivery}</p> :
      <form className="form" method="post" action={`${path}/checkout/save-delivery`}>
        {options.map((o) => {
          const amount = priceOf(o)!, words = wordsFor(o, t, lang)
          return <div key={o.id}><label className="radio">
            <input type="radio" name="option" value={o.id} defaultChecked={o.id === chosen} required />
            <span><strong>{words.name}</strong><br /><span className="soft">{words.description}</span></span>
            <span className="price">{amount === 0 ? t.free : money(amount, c.currency_code, lang)}</span>
          </label>
            {byBus(o) && <label>{t.station}<input name="station" maxLength={80} defaultValue={stationOf(c.shipping_address?.address_2).station} /></label>}
          </div>
        })}
        <button>{t.next}</button>
      </form>}</Parts></div>
  </>
}
