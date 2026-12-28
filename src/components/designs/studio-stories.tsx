import Link from "next/link"
import { Suspense } from "react"
import { type Article, articleTail } from "@/lib/articles"
import { byHandle } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { picturesOf } from "@/media/pictures"
import { designText } from "@/text/designs"
import { type ArticleCards, Day, wordsOf } from "../articles"
import { OwnPicture } from "../content"
import { Pending } from "../pending"
import { Stage } from "./studio"

type Where = ReturnType<typeof place>
const SIZES = "(min-width: 1100px) 28rem, (min-width: 560px) 48vw, 100vw"

/** Articles as cards with a picture: the article's own, or else the first product it is about. */
export function StudioStories({ w, list, first, level: Title = "h2" }: Parameters<typeof ArticleCards>[0]) {
  return <ul className="stories">{list.map((a, i) => {
    const words = wordsOf(w, a), here = words?.foreign && w.lang
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture ? <OwnPicture w={w} picture={a.picture} sizes={SIZES} main={first && i === 0} beside /> : <Suspense fallback={<span className="stage" />}><About w={w} article={a} /></Suspense>}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={here}><Day date={a.date} lang={w.lang} /></p>
        {words.description && <p className="about">{words.description}</p>}
        {/* The name above is the link, and covers all of it. */}
        <span className="on" lang={here} aria-hidden>{designText(w.lang).readMore}</span></div>
    </article></li>
  })}</ul>
}
/** Never a reason to lose the page: without a product there is a drawing on the same ground. */
async function About({ w, article }: { w: Where; article: Article }) {
  const m = article.products.length ? await market(w.shop, w.country).catch(() => null) : null
  const picture = m ? (await byHandle(w.shop, m.region, article.products.slice(0, 1))).flatMap((p) => picturesOf(p, null, w.shop))[0] : undefined
  return picture ? <Stage own={undefined} picture={picture} sizes={SIZES} /> : <span className="stage drawn" />
}
