import Link from "next/link"
import { Pending } from "@/components"
import { type ArticleCards, Day, wordsOf } from "@/components/articles"
import { Subs } from "@/components/catalogue/near"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { OwnPicture } from "@/components/content"
import { articleTail } from "@/lib/articles"
import type { place } from "@/lib/page"
import { contentText } from "@/text/content"
import type { Parts } from "../contract"
import { Plates } from "./card"
import { clayText } from "./text"

/** Articles as ruled rows: the picture, who wrote it and what it is about, and a button. */
export function Stories({ w, list, first, level: Title = "h2" }: Parameters<typeof ArticleCards>[0]) {
  return <ul className="stories">{list.map((a, i) => {
    const words = wordsOf(w, a), here = words?.foreign && w.lang
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture && <OwnPicture w={w} picture={a.picture} sizes="(min-width: 900px) 320px, (min-width: 640px) 40vw, 100vw" main={first && i === 0} beside />}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={here}><Day date={a.date} lang={w.lang} /></p>
        {a.author && <p className="writer" lang={here}>{contentText(w.lang).by} {a.author}</p>}
        {words.description && <p className="about">{words.description}</p>}</div>
      {/* The name above is the link, and covers all of it. */}
      <span className="button" lang={here} aria-hidden>{clayText(w.lang).read}</span>
    </article></li>
  })}</ul>
}

/** The start of a search: the main categories, in the same ruled row as above a list. */
async function Shelf({ w }: { w: ReturnType<typeof place> }) {
  return <Subs w={w} below={tree(await menuCategories(w.shop))} />
}

/** How many products a row has, on the home page and on a page of the staff's. */
export const ROW = 8

export default { Products: Plates, Stories, Shelf, many: ROW } satisfies Parts
