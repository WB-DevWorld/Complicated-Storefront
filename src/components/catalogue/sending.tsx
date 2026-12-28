import type { Choices as Offered } from "@/lib/basket"
import type { Delivery, Region } from "@/lib/medusa"
import { byRider, clockOf, dearDelivery, offeredFor, priceOf, shortFor } from "@/lib/delivery"
import { deliveryAhead } from "@/lib/delivery-ahead"
import { money } from "@/lib/money"
import { daysLine } from "@/lib/signals"
import type { place as pageOf } from "@/lib/page"
import { Arrives } from "../arrives"
import { Icon } from "../icons"

type Where = Pick<ReturnType<typeof pageOf>, "shop" | "country" | "lang" | "t">

/** What delivery costs and when it comes, from Medusa, before anything is in the basket. Nothing when Medusa offers no choice. */
export async function Sending({ w, region, company, place, collect, seller }: { w: ReturnType<typeof pageOf>; region: Region; /** Who sells the product, as Medusa writes it. */ company?: string | null; /** The other business that sells it, where several do. */ place?: string | null; /** The customer has to come for it. */ collect: boolean; /** Their name, when the page says it elsewhere: then no choice repeats it. */ seller?: string }) {
  const list = offeredFor(w.shop, { place, companies: company ? [company] : [], collect }, await deliveryAhead(w.shop, region.id, w.country), "any")
  return (collect || list.length > 0) && <section className="panel sending" aria-labelledby="sending">
    <h2 id="sending">{w.t.delivery}</h2>
    {collect && <p>{w.t.collectOnly}</p>}
    <Choices w={w} list={list} currency={region.currency_code} sellers={seller ? [seller] : []} />
    {!collect && <p className="soft">{w.t.deliveryAhead}</p>}
  </section>
}

/** The same in the basket, under its total: the prices for what is in it now. `goods` is what those cost, and `sellers` who sells them, as the basket says above. */
export function SendingBasket({ w, choices, currency, goods, sellers }: { w: Where; /** For each seller in it. */ choices: Offered[]; currency: string; goods: number; sellers: string[] }) {
  const list = choices.flatMap((x) => x.options), several = choices.length > 1, dear = !several && dearDelivery(list, goods)
  return list.length > 0 && <section className="sending" aria-labelledby="sending">
    <h3 id="sending">{w.t.deliveryChoices}</h3>
    {dear && <p>{w.t.oneDelivery}{dear.pickup && ` ${w.t.orPickup}`}</p>}
    {several && <p>{w.t.sellersPay}</p>}
    {!several ? <Choices w={w} list={list} currency={currency} sellers={sellers} /> : choices.map((x) => x.options.length > 0 && <div key={x.place ?? ""}>
      <h4>{x.seller ?? w.t.sellerOther}</h4><Choices w={w} list={x.options} currency={currency} sellers={x.seller ? [x.seller] : []} /></div>)}
    <p className="soft">{w.t.deliveryNow}</p>
  </section>
}

function Choices({ w, list, currency, sellers }: { w: Where; list: Delivery[]; currency: string; sellers: string[] }) {
  const { shop, lang, t } = w, days = daysLine(w, list)
  return <><ul>{list.map((o) => {
    const amount = priceOf(o)!, { name, note, more } = shortFor(o, t, lang, sellers), clock = clockOf(shop, o, t, lang, list)
    const line = <><strong>{name}</strong><span className="price">{byRider(o) ? t.toRider : amount === 0 ? t.free : money(amount, currency, lang)}</span></>, small = note && <span className="soft note">{clock ? <Arrives terms={clock} now={Date.now()} /> : note}</span>
    // Medusa's words are long. What counts now is in sight, and the rest opens one by one.
    return <li key={o.id}>{more ? <details><summary>{line}<Icon name="next" />{small}</summary><p className="soft">{more}</p></details> : <div>{line}{small}</div>}</li>
  })}</ul>{days && <p>{days}</p>}</>
}
