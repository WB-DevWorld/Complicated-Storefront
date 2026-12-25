import type { CSSProperties } from "react"
import type { ProductFacts } from "@/commerce/product"
import { folioText } from "./text"

const FIRST = 6, STARS = [5, 4, 3, 2, 1]
const Row = ({ stars }: { stars: number }) => <span className="stars" aria-hidden="true" style={{ "--full": `${stars * 20}%` } as CSSProperties}>★★★★★</span>

/** What buyers think: the average with how many gave each number of stars on the left, their words in boxes on the right. */
export function Feedback({ w, rating: r, write }: Pick<ProductFacts, "w"> & { rating?: ProductFacts["rating"]; /** The page for writing one, where customers can. */ write?: string }) {
  const { shop, lang, t } = w
  if (!r && !write) return null
  const words = folioText(lang), day = (at: string) => new Date(at).toLocaleDateString(lang, { dateStyle: "medium", timeZone: "UTC" })
  const boxes = (some: NonNullable<typeof r>["list"]) => <ul className="reviews">{some.map((x, i) => <li key={i}>
    <p className="from"><strong>{x.name}</strong><time className="soft" dateTime={x.at}>{day(x.at)}</time></p>
    <p className="rating"><Row stars={x.stars} /><span className="unseen">{x.stars} {t.outOf5}</span></p>
    <p className="words" lang={x.lang === lang ? undefined : x.lang}>{x.words}</p>
    {x.answer && <blockquote><p><strong>{t.shopAnswered} {shop.name}</strong></p><p className="words">{x.answer}</p></blockquote>}
  </li>)}</ul>
  return <section className="section feedback" id="reviews" aria-labelledby="reviews-title">
    <h2 id="reviews-title">{t.reviews}</h2>
    <div className={r ? "both" : undefined}>
      <div className="sums">
        {r ? <>
          <p className="average"><strong>{r.average.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong><Row stars={r.average} /><span><span className="unseen">{t.outOf5}, </span>{r.count} {r.count === 1 ? t.reviewOne : t.reviewMany}</span></p>
          <ul className="tally">{STARS.map((n) => { const some = r.list.filter((x) => x.stars === n).length
            return <li key={n}><span className="unseen">{words.starsRow(n, some)}</span><Row stars={n} /><span className="bar" aria-hidden="true"><span style={{ width: `${(some / r.count) * 100}%` }} /></span><span aria-hidden="true">{some}</span></li> })}</ul>
        </> : <p>{t.noReviews}</p>}
        {write && <p><a className="button quiet" href={write} rel="nofollow">{t.writeReview}</a></p>}
        <p className="soft">{t.reviewsRule}</p>
      </div>
      {r && <div>{boxes(r.list.slice(0, FIRST))}{r.list.length > FIRST && <details><summary>{t.moreReviews}</summary>{boxes(r.list.slice(FIRST))}</details>}</div>}
    </div>
  </section>
}
