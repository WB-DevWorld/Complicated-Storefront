import { type SendingFacts, type Ways, waysOf } from "@/commerce/delivery"
import { offeredFor } from "@/lib/delivery"
import type { Region } from "@/lib/medusa"
import { deliveryAhead } from "@/lib/delivery-ahead"
import type { place as pageOf } from "@/lib/page"
import { Arrives } from "../arrives"
import { Icon } from "../icons"

type Where = Pick<ReturnType<typeof pageOf>, "t">

/** What delivery costs and when it comes, from Medusa, before anything is in the basket. Nothing when Medusa offers no choice. */
export async function Sending({ w, region, company, place, collect, seller }: { w: ReturnType<typeof pageOf>; region: Region; /** Who sells the product, as Medusa writes it. */ company?: string | null; /** The other business that sells it, where several do. */ place?: string | null; /** The customer has to come for it. */ collect: boolean; /** Their name, when the page says it elsewhere: then no choice repeats it. */ seller?: string }) {
  const list = offeredFor(w.shop, { place, companies: company ? [company] : [], collect }, await deliveryAhead(w.shop, region.id, w.country), "any")
  return (collect || list.length > 0) && <section className="panel sending" aria-labelledby="sending">
    <h2 id="sending">{w.t.delivery}</h2>
    {collect && <p>{w.t.collectOnly}</p>}
    <Listed ways={waysOf(w, list, region.currency_code, seller ? [seller] : [])} />
    {!collect && <p className="soft">{w.t.deliveryAhead}</p>}
  </section>
}

/** The same in the basket, under its total: the prices for what is in it now. */
export function SendingBasket({ w: { t }, sending: { told, groups } }: { w: Where; sending: SendingFacts }) {
  return <section className="sending" aria-labelledby="sending">
    <h3 id="sending">{t.deliveryChoices}</h3>
    {told && <p>{told}</p>}
    {groups.map((g) => g.seller === null ? <Listed key={g.key} ways={g} /> : <div key={g.key}><h4>{g.seller}</h4><Listed ways={g} /></div>)}
    <p className="soft">{t.deliveryNow}</p>
  </section>
}

function Listed({ ways }: { ways: Ways }) {
  return <><ul>{ways.list.map((o) => {
    const line = <><strong>{o.name}</strong><span className="price">{o.price}</span></>, small = o.note && <span className="soft note">{o.clock ? <Arrives terms={o.clock} now={Date.now()} /> : o.note}</span>
    // Medusa's words are long. What counts now is in sight, and the rest opens one by one.
    return <li key={o.id}>{o.more ? <details><summary>{line}<Icon name="next" />{small}</summary><p className="soft">{o.more}</p></details> : <div>{line}{small}</div>}</li>
  })}</ul>{ways.days && <p>{ways.days}</p>}</>
}
