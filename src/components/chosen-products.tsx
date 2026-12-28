import { Suspense } from "react"
import { byHandle } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { ratesFor } from "@/lib/rates"
import { Products, WaitingRail } from "./catalogue/product-card"

/** The products staff named in a text, with today's prices. Nothing where none of them is sold. */
type Props = { w: ReturnType<typeof place>; handles: string[]; title?: string }
export const ChosenProducts = (props: Props) => <Suspense fallback={<WaitingRail />}><Row {...props} /></Suspense>
async function Row({ w, handles, title }: Props) {
  const [m, rates] = await Promise.all([market(w.shop, w.country), ratesFor(w.shop)]), list = m ? await byHandle(w.shop, m.region, handles) : []
  return m && list.length > 0 && <section className="chosen" aria-label={title ?? w.t.products}>{title && <h2>{title}</h2>}<Products list={list} rail w={w} currency={m.region.currency_code} rates={rates} /></section>
}
