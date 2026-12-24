import Link from "next/link"
import { brandOf } from "@/lib/catalogue"
import { isAvailable, type Product } from "@/lib/medusa"
import { money, quantitySteps } from "@/lib/money"
import { about, type place } from "@/lib/page"
import type { Rates } from "@/lib/rates"
import { Picture } from "@/media/picture"
import { picturesOf } from "@/media/pictures"
import { productWords } from "@/seo/words"
import { Pending } from "../pending"

export type Selling = { w: ReturnType<typeof place>; currency: string; rates: Rates | null }

function Card({ p, first, fresh, w, currency, rates }: Selling & { p: Product; first?: boolean; fresh?: boolean }) {
  const { country, lang, t, path } = w
  const priced = p.variants.filter((v) => v.calculated_price).sort((a, b) => a.calculated_price!.calculated_amount - b.calculated_price!.calculated_amount)
  const low = priced[0]
  const amount = low?.calculated_price?.calculated_amount
  const local = amount === undefined ? null : about(rates, amount, currency, country, lang)
  const step = quantitySteps(low?.prices, currency).sort((a, b) => a.amount - b.amount || a.from - b.from)[0]
  const brand = brandOf(p)
  return <li className="card"><Link href={`${path}/products/${encodeURIComponent(p.handle)}`} prefetch={false}>
    <Picture picture={picturesOf(p, null, w.shop)[0]} alt="" sizes="(min-width: 640px) 15rem, 50vw" priority={first} />
    {brand && <span className="soft maker">{brand}</span>}
    <h3>{productWords(p, country, lang).title}</h3>
    <div className="cost">
      {amount === undefined ? <span className="soft">{t.noPrice}</span> : <>
        {priced.at(-1)!.calculated_price!.calculated_amount > amount && <span className="soft">{t.from} </span>}
        <span className="price">{money(amount, currency, lang)}</span>
        {low?.public_amount !== undefined && <div className="soft">{t.yourPrice}</div>}
        {local && <div className="soft">{t.about} {local}</div>}
        {step && step.amount < amount && <div><span className="bulk">{money(step.amount, currency, lang)} {t.bulkFrom} {step.from}{step.to === null ? "+" : ` – ${step.to}`}</span></div>}
      </>}
    </div>
    {p.variants.length > 0 && !p.variants.some(isAvailable) && <span className="gone">{t.outOfStock}</span>}
    {fresh && <span className="fresh">{t.isNew}</span>}
    <Pending />
  </Link></li>
}
/** `first` marks the picture most likely to be the largest on a phone's first screen. Set it once on a page. */
export function Products({ list, rail, first, fresh, ...selling }: Selling & { list: Product[]; rail?: boolean; first?: boolean; fresh?: boolean }) {
  return <ul className={rail ? "grid rail" : "grid"}>{list.map((p, i) => <Card key={p.id} p={p} first={first && i === 0} fresh={fresh} {...selling} />)}</ul>
}
export function WaitingRail() {
  return <ul className="grid rail" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <li className="card" key={i}><a><span className="pic wait" /><h3><span className="wait">&nbsp;</span></h3><span className="wait">&nbsp;</span></a></li>)}</ul>
}
