import type { ReactNode } from "react"
import { clockNearby } from "@/lib/delivery"
import type { place } from "@/lib/page"
import { countsOf, customersOf, placeOf, sameDayOf } from "@/lib/signals"
import { TURN } from "@/measure/viewing"
import { Arrives } from "../arrives"
import { foreign, Go, said } from "../content"
import { Icon } from "../icons"
import { Viewing } from "./viewing"

type Where = ReturnType<typeof place>

/** How often a product was ordered and how many look at it now. Counted, and only once there are enough. */
export function Counts({ w, product, icons, brief }: { w: Where; product: string; /** Drawings to put before them. */ icons?: { sold: ReactNode; viewing: ReactNode }; /** Only "126 sold" in sight. The days are still there for a mouse and a screen reader. */ brief?: boolean }) {
  const { t, lang, path } = w, { sold, viewing } = countsOf(w.shop, product), days = sold ? t.inDays.replace("{days}", String(sold.days)) : undefined
  return (sold || viewing) && <p className="counts">
    {sold && <span className="sold" title={brief ? days : undefined}>{icons?.sold}{sold.pieces.toLocaleString(lang)} {new Intl.PluralRules(lang).select(sold.pieces) === "one" ? t.pieceSold : t.piecesSold}{brief ? <span className="unseen"> {days}</span> : ` ${days}`}</span>}
    {viewing && <Viewing key={product} to={`${path}/viewing`} product={product} every={TURN} now={viewing.now?.toLocaleString(lang) ?? null} words={t.viewingNow} icon={icons?.viewing} />}
  </p>
}
/** What the shop does for people nearby, as staff wrote it: delivery the same day, and a place to come to. */
export function Nearby({ w, buy }: { w: Where; /** Whether this product can be ordered now and is brought to the customer. */ buy: boolean }) {
  const { t } = w, day = buy && sameDayOf(w), areas = day && said(w.shop, day.areas, w.lang), spot = placeOf(w), clock = clockNearby(w.shop, t, w.lang)
  return (areas || spot) && <section className="panel nearby">
    {day && areas && <div><h2><Icon name="delivery" />{t.sameDay}</h2><p lang={foreign(w, areas.lang)}>{areas.words}</p><p className="soft">{clock ? <Arrives terms={clock} now={Date.now()} /> : `${t.orderBefore} ${day.before}.`} {day.days}. {day.to && <Go w={w} to={day.to}>{t.moreAbout}</Go>}</p></div>}
    {spot && <div><h2><Icon name="place" />{t.visitUs}</h2><Hours spot={spot} t={t} /></div>}
  </section>
}
/** How many customers the business has served, from its own records. */
export function Customers({ w }: { w: Where }) {
  const many = customersOf(w)
  return many && <p className="customers"><Icon name="quality" /><span><strong>{many}</strong> {w.t.customersServed}</span></p>
}
export function Hours({ spot, t }: { spot: NonNullable<ReturnType<typeof placeOf>>; t: Where["t"] }) {
  return <><p>{spot.address}</p>
    {spot.hours.length > 0 && <dl className="hours">{spot.hours.map((h) => <div key={h.days}><dt>{h.days}</dt><dd>{h.time}</dd></div>)}{spot.closed && <div><dt>{spot.closed}</dt><dd>{t.closed}</dd></div>}</dl>}
    <p><a href={spot.map} rel="noopener" target="_blank">{t.directions}</a></p></>
}
