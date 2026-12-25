import Link from "next/link"
import type { ReactNode } from "react"
import { type Article, articlesOf, articleTail, changedOn } from "@/lib/articles"
import type { Language } from "@/lib/config"
import type { place } from "@/lib/page"
import type { Section } from "@/settings/content"
import { contentText } from "@/text/content"
import { foreign, openingOf, OwnPicture, said } from "./content"
import { Pending } from "./pending"

/** The articles a shop's own staff write: the cards, the row on the home page, and one article's words. */
type Where = ReturnType<typeof place>

/** An article in one language: this page's, or else the first it is written in. */
export function wordsOf(w: Where, a: Article) {
  const title = said(w.shop, a.title, w.lang), body = said(w.shop, a.body, w.lang)
  if (!title || !body) return null
  return { title: a.title[body.lang] ?? title.words, description: a.description[body.lang] ?? openingOf(body.words), body: body.words, foreign: foreign(w, body.lang) }
}
export function Day({ date, lang }: { date: string; lang: Language }) {
  return <time dateTime={date}>{new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(date))}</time>
}
/** When and by whom. "Updated" only when that was on another day. */
export function Byline({ w, article: a }: { w: Where; article: Article }) {
  const t = contentText(w.lang), changed = changedOn(a)
  return <p className="byline"><Day date={a.date} lang={w.lang} />{a.author && <span>{t.by} {a.author}</span>}
    {changed.slice(0, 10) !== a.date.slice(0, 10) && <span>{t.updated} <Day date={changed} lang={w.lang} /></span>}</p>
}
export function ArticleCards({ w, list, first, level: Title = "h2" }: { w: Where; list: Article[]; first?: boolean; level?: "h2" | "h3" }) {
  return <ul className="stories">{list.map((a, i) => {
    const words = wordsOf(w, a)
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture && <OwnPicture w={w} picture={a.picture} sizes="(min-width: 1240px) 390px, (min-width: 860px) 32vw, (min-width: 560px) 48vw, 100vw" main={first && i === 0} beside />}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={words.foreign && w.lang}><Day date={a.date} lang={w.lang} /></p>
        {words.description && <p className="about">{words.description}</p>}</div>
    </article></li>
  })}</ul>
}
/** The newest articles. Nothing at all while the shop has none. */
export function HomeArticles({ w, part, most = 3, Heading, Cards = ArticleCards }: { w: Where; part?: Extract<Section, { kind: "articles" }>; most?: number; /** The design's own heading. */ Heading?: (p: { id?: string; children: string }) => ReactNode; /** The design's own list. */ Cards?: typeof ArticleCards }) {
  const list = articlesOf(w.shop).slice(0, most), t = contentText(w.lang), title = part && said(w.shop, part.title, w.lang)
  return list.length > 0 && <section className="section" aria-labelledby="articles">
    <header>{Heading ? <div lang={title ? foreign(w, title.lang) : undefined}><Heading id="articles">{title?.words ?? t.articles}</Heading></div>
      : <h2 id="articles" lang={title ? foreign(w, title.lang) : undefined}>{title?.words ?? t.articles}</h2>}<Link href={`${w.path}/articles`} prefetch={false}>{w.t.seeAll}<span className="unseen">: {t.articles}</span><Pending /></Link></header>
    <Cards w={w} list={list} level="h3" />
  </section>
}
