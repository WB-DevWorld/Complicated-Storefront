import Link from "next/link"
import type { ReactNode } from "react"
import { tradeForm } from "@/auth/trade-request"
import { Brand, Icon } from "@/components"
import { Arrives } from "@/components/arrives"
import { Email } from "@/components/email"
import { PayMarks } from "@/components/catalogue/pay-marks"
import { foreign, Go, said } from "@/components/content"
import { SoldBy } from "@/components/sold-by"
import type { ProductFacts } from "@/commerce/product"
import { quoteLink } from "@/lib/quotes"
import { offeredFor, byBus, byPickup, byRider, clockNearby, clockOf, priceOf, shortFor, termsOf } from "@/lib/delivery"
import { deliveryAhead } from "@/lib/delivery-ahead"
import { money } from "@/lib/money"
import type { place } from "@/lib/page"
import { ratedShop } from "@/lib/reviews"
import { customersOf, daysLine, placeOf, sameDayOf } from "@/lib/signals"
import { Mark } from "./marks"
import { atlasText } from "./text"

/** The cards beside the deal: who sells it, how it gets to people, why to trust the shop, and how to pay. */
type Where = ReturnType<typeof place>
export type Policy = { name: string; title: string; foreign?: string }
const GOOGLE = 1

export function Seller({ w, seller, page }: { w: Where; /** The company that sells this product here, when the shop knows. */ seller?: string; /** The page about it, in a shop with several sellers. */ page?: string }) {
  const { shop, lang, t } = w, words = atlasText(lang), spot = placeOf(w, "short"), many = customersOf(w), google = shop.signals.google, { phone, email } = shop.brand, own = ratedShop(shop)
  const number = (n: number) => n.toLocaleString(lang, { minimumFractionDigits: GOOGLE, maximumFractionDigits: GOOGLE })
  return <section className="atlas-side seller" aria-labelledby="who">
    <div className="who">{shop.brand.logoUrl && <span aria-hidden><Brand shop={shop} href={w.path} /></span>}
      <div><h2 id="who">{!seller ? shop.name : /* The company carries the shop's own name: that says both. */ seller.toLowerCase().startsWith(`${shop.name.toLowerCase()} `) ? `${t.soldBy} ${seller}` : <SoldBy w={w} seller={seller} page={page} />}</h2>{shop.brand.tagline[lang] && <p>{shop.brand.tagline[lang]}</p>}</div>
      {(phone || email) && <Info label={words.about(seller ?? shop.name)}>{seller && seller !== shop.name && <p>{shop.name}</p>}{phone && <p>{words.call}: <a href={`tel:${phone.replace(/[^+\d]/g, "")}`}>{phone}</a></p>}{email && <p>{words.write}: <Email to={email} /></p>}</Info>}</div>
    <ul className="knows">
      {spot && <li><Icon name="place" /><span>{spot.address}</span><a href={spot.map} rel="noopener" target="_blank">{words.getThere}</a></li>}
      {google ? <li><span className="gold"><Mark name="star" /></span><span>{google.rating ? `${number(google.rating)}/5 ${words.onGoogle} (${google.count!.toLocaleString(lang)})` : `Google`}</span><a href={google.url} rel="noopener" target="_blank">{words.seeReviews}</a></li>
        : own && <li><span className="gold"><Mark name="star" /></span><span>{number(own.average)}/5 {words.hereReviews} ({own.count.toLocaleString(lang)})</span></li>}
      {many && <li><span className="sure"><Mark name="shield" /></span><span>{words.trusted(many)}</span></li>}
      {spot && spot.hours.length > 0 && <li className="open"><span className="sure"><Mark name="store" /></span><div><strong>{words.visitUs}</strong>{spot.hours.map((h, i) => <p key={h.days}>{h.days}, {h.time}{spot.closed && i === spot.hours.length - 1 && `. ${words.closedOn} ${spot.closed}`}</p>)}</div></li>}
    </ul>
  </section>
}

/** One more thing to know, behind the small "i" of a heading. It opens without scripts. */
function Info({ label, children }: { label: string; children: ReactNode }) {
  return <details className="info"><summary aria-label={label}><Mark name="info" /></summary><div>{children}</div></details>
}

/** What goes for people near the shop, for those farther away, and for those who come. The list to choose from works without scripts (product.css). */
export async function Sending({ w, region, company, collect, seller, more }: { w: Where; region: ProductFacts["region"]; company: ProductFacts["company"]; collect: boolean; /** Its name stands in the card above, so a delivery needn't say it again. */ seller?: string; more?: string }) {
  const { shop, country, lang, t } = w, words = atlasText(lang)
  const list = offeredFor(shop, { companies: company ? [company] : [], collect }, await deliveryAhead(shop, region.id, country), "any"), day = collect ? undefined : sameDayOf(w), areas = day && said(shop, day.areas, lang), spot = placeOf(w), nearby = clockNearby(shop, t, lang), sent = daysLine(w, list)
  // Medusa names the region once it sends it. Until then staff do.
  const area = list.map((o) => termsOf(o).province).find(Boolean) ?? (shop.signals.area && said(shop, shop.signals.area, lang)?.words)
  const rows = list.map((o) => ({ id: o.id, to: byPickup(o) ? "collect" : (termsOf(o).inside ?? !byBus(o)) ? "near" : "far", ...shortFor(o, t, lang, seller ? [seller] : []), clock: clockOf(shop, o, t, lang, list), price: byRider(o) ? t.toRider : priceOf(o) === 0 ? t.free : money(priceOf(o)!, region.currency_code, lang) }))
  // The region stands in the list above the lines, so a line needn't say it again. What happens after the hour stands behind the tap, with all of Medusa's words.
  const lines = rows.map((r) => ({ ...r, name: area && r.to === "near" ? r.name.replace(new RegExp(`(?:,| in) ${area.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "") : r.name, note: r.more ? r.note?.split(", ")[0] : r.note }))
  const ways = [["near", area], ["far", area && words.outside(area)], ["collect", words.collect]].filter(([to, name]) => name && rows.some((r) => r.to === to))
  const choose = area && ways.length > 1
  if (!rows.length && !areas && !collect) return null
  return <section className="atlas-side gets" aria-labelledby="sending">
    <div className="titled"><h2 id="sending"><Icon name="delivery" />{words.sending}</h2>{rows.length > 0 && <Info label={words.about(words.sending)}><p>{t.deliveryAhead}</p></Info>}</div>
    {collect && <p>{t.collectOnly}</p>}
    {choose && <label>{words.whereTo}<select defaultValue={ways[0]![0]}>{ways.map(([to, name]) => <option key={to} value={to}>{name}</option>)}</select></label>}
    <ul className="ticks">
      {day && areas && <li data-to={choose ? "near" : undefined}><Mark name="check" /><div><span lang={foreign(w, areas.lang)}>{words.sameDayIn} {areas.words}</span><p>{nearby ? <><Arrives terms={nearby} now={Date.now()} /> {day.days}</> : `${words.before} ${day.before}, ${day.days}`}</p></div></li>}
      {(choose ? lines : rows).map((r) => { const line = <>{r.name}: <strong>{r.price}</strong></>, note = r.note && <small>{r.clock ? <Arrives terms={r.clock} now={Date.now()} /> : r.note}</small>
        return <li key={r.id} data-to={choose ? r.to : undefined}><Mark name="check" />{r.more ? <details><summary>{line}<Icon name="next" />{note}</summary><p>{r.more}</p></details> : <span>{line}{note}</span>}</li> })}
    </ul>
    {sent && <p>{sent}</p>}
    {day?.to ? <p><Go w={w} to={day.to} className="more">{words.moreDelivery}<Mark name="arrow" /></Go></p> : more && <p><Link className="more" href={more} prefetch={false}>{words.moreDelivery}<Mark name="arrow" /></Link></p>}
  </section>
}

export function Confidence({ w, ask, policies }: { w: Where; ask?: string; policies: Policy[] }) {
  const { shop, lang, path } = w, words = atlasText(lang)
  const promises = shop.content.home.flatMap((s) => (s.kind === "promises" ? s.promises : [])).flatMap((q) => { const name = said(shop, q.title, lang); return name ? [{ ...name, to: q.to }] : [] })
  if (!promises.length && !policies.length && !ask) return null
  return <section className="atlas-side" aria-labelledby="know">
    <h2 id="know"><span className="sure"><Mark name="proof" /></span>{words.confidence}</h2>
    <ul className="ticks">
      {promises.map((q, i) => <li key={i} lang={foreign(w, q.lang)}><Mark name="check" />{q.to ? <Go w={w} to={q.to}>{q.words}</Go> : q.words}</li>)}
      {ask && <li><Mark name="whatsapp" /><a href={ask} rel="nofollow noopener" target="_blank">{words.chat}</a></li>}
    </ul>
    {policies.length === 1 ? <p><Link className="more" href={`${path}/pages/${policies[0]!.name}`} lang={policies[0]!.foreign} prefetch={false}>{policies[0]!.title}<Mark name="arrow" /></Link></p>
      : policies.length > 1 && <p><a className="more" href="#policies">{words.allPolicies}<Mark name="arrow" /></a></p>}
  </section>
}
export function Pays({ w }: { w: Where }) {
  return w.shop.payments.length > 0 && <section className="atlas-side pays" aria-labelledby="pays"><h2 id="pays">{atlasText(w.lang).payments}</h2><PayMarks w={w} /></section>
}

/** For businesses: the form for trade prices, the form that asks for a price, or a talk with the shop while there is neither. */
export function Wholesale({ w, variant }: { w: Where; variant?: string }) {
  const { shop, lang, path } = w, words = atlasText(lang), form = tradeForm(w), { whatsapp } = shop.brand
  const quote = variant ? quoteLink(w, [{ variant_id: variant, quantity: 1 }]) : null
  if (!form && !quote && !(shop.signals.business && whatsapp)) return null
  return <aside className="trade"><Mark name="staff" /><div><strong>{words.tradeTitle}</strong><p>{form ? words.tradeMore : words.tradeAsk}</p></div>
    {form ? <Link className="button quiet" href={`${path}/account/trade`} prefetch={false}>{words.tradeGo}</Link>
      : quote ? <Link className="button quiet" href={quote} prefetch={false} rel="nofollow">{w.t.quoteTitle}</Link>
      : <a className="button quiet" href={`https://wa.me/${whatsapp}?${new URLSearchParams({ text: words.tradeHello })}`} rel="nofollow noopener" target="_blank">{words.tradeChat}</a>}</aside>
}
