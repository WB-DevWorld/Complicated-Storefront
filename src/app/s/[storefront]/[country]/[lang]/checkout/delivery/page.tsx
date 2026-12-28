import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Icon, Notice } from "@/components"
import { Arrives } from "@/components/arrives"
import { addressLines, CheckoutTop, Parts, Summary, Way } from "@/components/checkout"
import { buyerOf } from "@/lib/buyer"
import { addressDone, checkoutBasket, type Choices, choicesFor } from "@/lib/basket"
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
  const { t, path, url, c, collect, sellers, by } = w
  if (!addressDone(c)) redirect(`${url}/checkout`)
  countBasket(w, "delivery", c.id)
  const choices = await choicesFor(w.shop, c, w), several = choices.length > 1, open = choices.every((x) => x.options.length)
  const error = one((await searchParams).error), station = error === "station"
  return <>
    <CheckoutTop w={w} /><Way w={w} at={1} /><Notice t={t} code={error} />
    <div className="till">
    <Summary w={w} of={c} edit by={by} />
    <Parts w={w} at={2} done={[addressLines(c.shipping_address!, c.email, buyerOf(c))]}>{collect && !several && <p>{t.collectOrder}</p>}{!several && !open ? <p>{t.noDelivery}</p> :
      <form className="form" method="post" action={`${path}/checkout/save-delivery`}>
        {sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}
        {!several ? <Options w={w} x={choices[0]!} sellers={sellers} station={station} /> : <><p>{t.sellersEach}</p>{choices.map((x, i) => <fieldset key={x.place ?? ""}>
          <legend>{x.seller ?? t.sellerOther}</legend>
          <p className="soft">{c.items.filter((l) => x.lines.includes(l.id)).map((l) => `${l.quantity} × ${l.product_title}`).join(", ")}</p>
          {x.collect && <p>{t.sellerCollect}</p>}
          {x.options.length ? <Options w={w} x={x} sellers={x.seller ? [x.seller] : []} station={station} n={i || ""} /> : <p className="notice">{t.sellerNoDelivery} <a href={`${path}/basket`}>{t.basket}</a></p>}
        </fieldset>)}</>}
        {open && <button>{t.next}</button>}
      </form>}</Parts></div>
  </>
}

/** What one seller offers for its goods. `n` keeps the answers of several sellers apart. */
function Options({ w, x, sellers, station, n = "" }: { w: Awaited<ReturnType<typeof checkoutBasket>>; x: Choices; sellers: string[]; /** Sent back, because no bus station was named. */ station: boolean; n?: number | "" }) {
  const { shop, lang, t, c } = w, days = daysLine(w, x.options)
  // Sent back for the bus station only: "by bus" stays chosen.
  const chosen = (station && x.options.find(byBus)?.id) || x.chosen?.id
  return <>
    {days && <p>{days}</p>}
    {x.options.map((o) => {
      const amount = priceOf(o)!, { name, note, more } = shortFor(o, t, lang, sellers), clock = clockOf(shop, o, t, lang, x.options)
      return <div className="way-to" key={o.id}><label className="radio">
        <input type="radio" name={`option${n}`} value={o.id} defaultChecked={o.id === chosen} required />
        <strong>{name}</strong>
        <span className="price">{byRider(o) ? t.toRider : amount === 0 ? t.free : money(amount, c.currency_code, lang)}</span>
        {note && <span className="soft note">{clock ? <Arrives terms={clock} now={Date.now()} /> : note}</span>}
      </label>
        {more && <details><summary>{t.conditions}<span className="unseen">: {name}</span><Icon name="next" /></summary><p className="soft">{more}</p></details>}
        {byBus(o) && <label>{t.station}<input name={`station${n}`} maxLength={80} defaultValue={stationOf(c.shipping_address?.address_2).station} aria-invalid={station || undefined} autoFocus={station && n === ""} /></label>}
      </div>
    })}
  </>
}
