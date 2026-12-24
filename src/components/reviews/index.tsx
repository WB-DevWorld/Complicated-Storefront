import type { CSSProperties } from "react"
import type { Storefront } from "@/lib/config"
import type { place } from "@/lib/page"
import { mayWrite, ratingOf } from "@/lib/reviews"
import type { Review } from "@/settings/reviews"

type Where = ReturnType<typeof place>
type Words = Where["t"]
const FIRST = 10

const Row = ({ stars }: { stars: number }) => <span className="stars" aria-hidden="true" style={{ "--full": `${stars * 20}%` } as CSSProperties}>★★★★★</span>

/** The average and how many people it comes from. Nothing at all while nobody has reviewed the product. */
export function Stars({ shop, product, t, lang, to }: { shop: Storefront; product: string; t: Words; lang: string; to?: string }) {
  const r = ratingOf(shop, product)
  if (!r) return null
  const inside = <><Row stars={r.average} /><span>{r.average.toLocaleString(lang, { maximumFractionDigits: 1 })}<span className="unseen"> {t.outOf5}, {r.count} {r.count === 1 ? t.reviewOne : t.reviewMany}</span></span><span className="soft" aria-hidden="true">({r.count})</span></>
  return to ? <p className="rating"><a href={to}>{inside}</a></p> : <span className="rating">{inside}</span>
}

function One({ r, w: { shop, lang, t } }: { r: Review; w: Where }) {
  return <li>
    <p className="rating"><Row stars={r.stars} /><span className="unseen">{r.stars} {t.outOf5}</span><strong>{r.name}</strong><time className="soft" dateTime={r.at}>{new Date(r.at).toLocaleDateString(lang, { dateStyle: "medium", timeZone: "UTC" })}</time></p>
    <p className="words" lang={r.lang === lang ? undefined : r.lang}>{r.words}</p>
    {r.answer && <blockquote><p><strong>{t.shopAnswered} {shop.name}</strong></p><p className="words">{r.answer}</p></blockquote>}
  </li>
}
/** On a product's page: the reviews, and the way to write one. `write` is the page for that. */
export function Reviews({ w, product, write }: { w: Where; product: string; write: string }) {
  const { shop, lang, t } = w, open = mayWrite(shop), r = ratingOf(shop, product)
  if (!open && !r) return null
  const list = (some: Review[]) => <ul className="reviews">{some.map((x, i) => <One key={i} r={x} w={w} />)}</ul>
  return <section className="section" id="reviews" aria-labelledby="reviews-title">
    <header><h2 id="reviews-title">{t.reviews}</h2>{open && <a href={write} rel="nofollow">{t.writeReview}</a>}</header>
    {r ? <Stars shop={shop} product={product} t={t} lang={lang} /> : <p>{t.noReviews}</p>}
    <p className="soft">{t.reviewsRule}</p>
    {r && list(r.list.slice(0, FIRST))}
    {r && r.count > FIRST && <details><summary>{t.moreReviews}</summary>{list(r.list.slice(FIRST))}</details>}
  </section>
}
