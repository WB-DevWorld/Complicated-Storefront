import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Icon, Notice } from "@/components"
import { Arrives } from "@/components/arrives"
import { addressLines, CheckoutTop, Parts, Summary, Way } from "@/components/checkout"
import { buyerOf } from "@/lib/buyer"
import { addressDone, checkoutBasket, choicesFor } from "@/lib/basket"
import { byBus, byRider, clockOf, priceOf, shortFor, stationOf } from "@/lib/delivery"
import { money } from "@/lib/money"
import { one, type Params, type Search, where } from "@/lib/page"
import { soldLine } from "@/lib/seller"
import { daysLine } from "@/lib/signals"
import { countBasket } from "@/measure/tally"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: `${t.checkout}: ${t.delivery}`, robots: { index: false } }
}
export default async function DeliveryPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await checkoutBasket(params)
  const { shop, lang, t, path, url, c, collect, sellers } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  countBasket(w, "delivery", c.id)
  const options = await choicesFor(shop, c, w), days = daysLine(w, options)
  const error = one((await searchParams).error), station = error === "station"
  // Sent back for the bus station only: "by bus" stays chosen.
  const chosen = station ? options.find(byBus)?.id : c.shipping_methods[0]?.shipping_option_id
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} /><Notice t={t} code={error} />
    <div className="till">
    <Summary w={w} of={c} edit />
    <Parts w={w} at={2} done={[addressLines(c.shipping_address!, c.email, buyerOf(c))]}>{collect && <p>{t.collectOrder}</p>}{options.length === 0 ? <p>{t.noDelivery}</p> :
      <form className="form" method="post" action={`${path}/checkout/save-delivery`}>
        {sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}
        {days && <p>{days}</p>}
        {options.map((o) => {
          const amount = priceOf(o)!, { name, note, more } = shortFor(o, t, lang, sellers), clock = clockOf(shop, o, t, lang, options)
          return <div className="way-to" key={o.id}><label className="radio">
            <input type="radio" name="option" value={o.id} defaultChecked={o.id === chosen} required />
            <strong>{name}</strong>
            <span className="price">{byRider(o) ? t.toRider : amount === 0 ? t.free : money(amount, c.currency_code, lang)}</span>
            {note && <span className="soft note">{clock ? <Arrives terms={clock} now={Date.now()} /> : note}</span>}
          </label>
            {more && <details><summary>{t.conditions}<span className="unseen">: {name}</span><Icon name="next" /></summary><p className="soft">{more}</p></details>}
            {byBus(o) && <label>{t.station}<input name="station" maxLength={80} defaultValue={stationOf(c.shipping_address?.address_2).station} aria-invalid={station || undefined} autoFocus={station} /></label>}
          </div>
        })}
        <button>{t.next}</button>
      </form>}</Parts></div>
  </>
}
