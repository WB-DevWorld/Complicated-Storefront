import type { Delivery, Region } from "@/lib/medusa"
import { byRider, offeredFor, priceOf, wordsFor } from "@/lib/delivery"
import { deliveryAhead } from "@/lib/delivery-ahead"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { Icon } from "../icons"

type Where = Pick<ReturnType<typeof place>, "lang" | "t">

/** What delivery costs and when it comes, from Medusa, before anything is in the basket. Nothing when Medusa offers no choice. */
export async function Sending({ w, region, company }: { w: ReturnType<typeof place>; region: Region; /** Who sells the product, as Medusa writes it. */ company?: string | null }) {
  const list = offeredFor(w.shop, { companies: company ? [company] : [] }, await deliveryAhead(w.shop, region.id, w.country), "any")
  return list.length > 0 && <section className="panel sending" aria-labelledby="sending">
    <h2 id="sending">{w.t.delivery}</h2>
    <Choices w={w} list={list} currency={region.currency_code} />
    <p className="soft">{w.t.deliveryAhead}</p>
  </section>
}

/** The same in the basket, under its total: the prices for what is in it now. */
export const SendingBasket = ({ w, list, currency }: { w: Where; list: Delivery[]; currency: string }) =>
  list.length > 0 && <section className="sending" aria-labelledby="sending">
    <h3 id="sending">{w.t.deliveryChoices}</h3>
    <Choices w={w} list={list} currency={currency} />
    <p className="soft">{w.t.deliveryNow}</p>
  </section>

const Choices = ({ w: { lang, t }, list, currency }: { w: Where; list: Delivery[]; currency: string }) =>
  <ul>{list.map((o) => {
    const amount = priceOf(o)!, words = wordsFor(o, t, lang)
    const line = <><strong>{words.name}</strong><span className="price">{byRider(o) ? t.toRider : amount === 0 ? t.free : money(amount, currency, lang)}</span></>
    // Medusa's words are long: until what time, where, free from how much. They open one by one.
    return <li key={o.id}>{words.description ? <details><summary>{line}<Icon name="next" /></summary><p className="soft">{words.description}</p></details> : <div>{line}</div>}</li>
  })}</ul>
