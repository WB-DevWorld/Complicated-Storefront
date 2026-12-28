import { today, type Today } from "@/components/catalogue/today"
import { mostOf } from "@/components/catalogue/offer"
import { kindOf, type Line, market, NoAnswer, Refused } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { Once } from "./catalogue/once"

/** The most kinds that one form to `basket/add` may carry. */
const MOST = 100
/**
 * One button that puts the goods of an order in the basket again, as many of them as there are now, at
 * today's prices. What can't be bought any more is named beside it. Never a reason to lose the order's page.
 */
export async function BuyAgain({ w, items, always }: { w: ReturnType<typeof place>; items: Line[]; /** Also in a shop that doesn't offer it with every order. */ always?: boolean }) {
  const { shop, country, t, path } = w
  if (!(shop.buyAgain || always) || shop.closed || !items.length) return null
  const bought = new Map<string, { variant_id: string; product_id: string; quantity: number; name: string }>()
  for (const i of items) bought.set(i.variant_id ?? i.id, { variant_id: i.variant_id, product_id: i.product_id, quantity: i.quantity + (bought.get(i.variant_id)?.quantity ?? 0), name: [i.product_title, kindOf(i)].filter(Boolean).join(", ") })
  let found: Today
  try {
    const m = await market(shop, country)
    if (!m?.canPay || bought.size > MOST) return null
    found = await today(w, m.region, [...bought.values()])
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return null
  }
  const { can, not } = found, fewer = can.filter((x) => x.quantity > mostOf(x.v))
  return <section className="again"><h2>{t.againTitle}</h2>
    {not.length + fewer.length > 0 && <ul>
      {not.map((x, i) => <li key={i}>{x.name}: {t.cannotOrder}</li>)}
      {fewer.map(({ v, quantity }) => <li key={v.id}>{bought.get(v.id)!.name}: {t.againOnly} {mostOf(v)} ({t.againHad} {quantity})</li>)}</ul>}
    {can.length > 0 && <Once method="post" action={`${path}/basket/add`}>
      {can.map(({ v, quantity }) => <input key={v.id} type="hidden" name={`q.${v.id}`} value={Math.min(quantity, mostOf(v))} />)}
      <button className="quiet">{t.againAdd}</button><p className="soft">{t.againWhy}</p>
    </Once>}
  </section>
}
