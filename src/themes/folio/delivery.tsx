import type { ProductFacts } from "@/commerce/product"
import { Icon } from "@/components"
import { Sending } from "@/components/catalogue/sending"
import { byRider, offeredFor, priceOf } from "@/lib/delivery"
import { deliveryAhead } from "@/lib/delivery-ahead"
import { money } from "@/lib/money"

/** What delivery costs, in one line under the other headings: the lowest price is in sight, and every choice opens under it. Nothing when Medusa offers no choice. */
export async function DeliveryFold({ facts: x, seller, open }: { facts: ProductFacts; seller?: string; open: boolean }) {
  const { shop, country, lang, t } = x.w
  const list = offeredFor(shop, { place: x.place, companies: x.company ? [x.company] : [], collect: x.collect }, await deliveryAhead(shop, x.region.id, country), "any")
  // Coming for it is free, and paying the rider has no price yet. Neither says what sending it costs.
  const paid = list.flatMap((o) => (byRider(o) ? [] : priceOf(o) || []))
  return (x.collect || list.length > 0) && <details className="facts" id="delivery" open={open}>
    <summary><h2>{t.delivery}</h2>{paid.length > 0 && <span className="soft">{t.from} {money(Math.min(...paid), x.region.currency_code, lang)}</span>}<Icon name="next" /></summary>
    <Sending w={x.w} region={x.region} company={x.company} place={x.place} collect={x.collect} seller={seller} />
  </details>
}
