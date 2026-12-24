import type { place } from "@/lib/page"
import { countsOf, customersOf, placeOf, sameDayOf } from "@/lib/signals"
import { TURN } from "@/measure/viewing"
import { foreign, Go, said } from "../content"
import { Icon } from "../icons"
import { Viewing } from "./viewing"

type Where = ReturnType<typeof place>

/** How often a product was ordered and how many look at it now. Counted, and only once there are enough. */
export function Counts({ w, product }: { w: Where; product: string }) {
  const { t, lang, path } = w, { sold, viewing } = countsOf(w.shop, product)
  return (sold || viewing) && <p className="counts">
    {sold && <span className="sold">{sold.pieces.toLocaleString(lang)} {t.soldIn.replace("{days}", String(sold.days))}</span>}
    {viewing && <Viewing key={product} to={`${path}/viewing`} product={product} every={TURN} now={viewing.now?.toLocaleString(lang) ?? null} words={t.viewingNow} />}
  </p>
}
/** What the shop does for people nearby, as staff wrote it: delivery the same day, and a place to come to. */
export function Nearby({ w, buy }: { w: Where; /** Whether this product can be ordered now. */ buy: boolean }) {
  const { t } = w, day = buy && sameDayOf(w), areas = day && said(w.shop, day.areas, w.lang), spot = placeOf(w)
  return (areas || spot) && <section className="panel nearby">
    {day && areas && <div><h2><Icon name="delivery" />{t.sameDay}</h2><p lang={foreign(w, areas.lang)}>{areas.words}</p><p className="soft">{t.orderBefore} {day.before}. {day.days}. {day.to && <Go w={w} to={day.to}>{t.moreAbout}</Go>}</p></div>}
    {spot && <div><h2><Icon name="place" />{t.visitUs}</h2><Hours spot={spot} t={t} /></div>}
  </section>
}
/** How many customers the business has served, from its own records. */
export function Customers({ w }: { w: Where }) {
  const many = customersOf(w)
  return many && <p className="customers"><Icon name="quality" /><span><strong>{many}</strong> {w.t.customersServed}</span></p>
}
function Hours({ spot, t }: { spot: NonNullable<ReturnType<typeof placeOf>>; t: Where["t"] }) {
  return <><p>{spot.address}</p>
    {spot.hours.length > 0 && <dl className="hours">{spot.hours.map((h) => <div key={h.days}><dt>{h.days}</dt><dd>{h.time}</dd></div>)}{spot.closed && <div><dt>{spot.closed}</dt><dd>{t.closed}</dd></div>}</dl>}
    <p><a href={spot.map} rel="noopener" target="_blank">{t.directions}</a></p></>
}
