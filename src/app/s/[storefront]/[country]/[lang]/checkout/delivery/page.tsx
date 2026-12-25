import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Notice } from "@/components"
import { addressLines, CheckoutTop, Parts, Summary, Way } from "@/components/checkout"
import { addressDone, checkoutBasket, choicesFor } from "@/lib/basket"
import { byBus, byRider, priceOf, stationOf, wordsFor } from "@/lib/delivery"
import { money } from "@/lib/money"
import { one, type Params, type Search, where } from "@/lib/page"
import { countBasket } from "@/measure/tally"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.delivery}`, robots: { index: false } }
}
export default async function DeliveryPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, lang, t, path, url, c, companies } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  countBasket(w, "delivery", c.id)
  const options = await choicesFor(shop, c, companies)
  const error = one((await searchParams).error), station = error === "station"
  // Sent back for the bus station only: "by bus" stays chosen.
  const chosen = station ? options.find(byBus)?.id : c.shipping_methods[0]?.shipping_option_id
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} /><Notice t={t} code={error} />
    <div className="till">
    <Summary w={w} of={c} edit />
    <Parts w={w} at={2} done={[addressLines(c.shipping_address!, c.email)]}>{options.length === 0 ? <p>{t.noDelivery}</p> :
      <form className="form" method="post" action={`${path}/checkout/save-delivery`}>
        {options.map((o) => {
          const amount = priceOf(o)!, words = wordsFor(o, t, lang)
          return <div key={o.id}><label className="radio">
            <input type="radio" name="option" value={o.id} defaultChecked={o.id === chosen} required />
            <span><strong>{words.name}</strong><br /><span className="soft">{words.description}</span></span>
            <span className="price">{byRider(o) ? t.toRider : amount === 0 ? t.free : money(amount, c.currency_code, lang)}</span>
          </label>
            {byBus(o) && <label>{t.station}<input name="station" maxLength={80} defaultValue={stationOf(c.shipping_address?.address_2).station} aria-invalid={station || undefined} autoFocus={station} /></label>}
          </div>
        })}
        <button>{t.next}</button>
      </form>}</Parts></div>
  </>
}
