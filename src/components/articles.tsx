import Link from "next/link"
import type { ReactNode } from "react"
import { type Article, articlesOf, articleTail, changedOn, type Topic, topicsOf, topicTail } from "@/lib/articles"
import type { Language } from "@/lib/config"
import type { place } from "@/lib/page"
import { findTexts, leadingTo, minutesOf } from "@/lib/reading"
import type { Section } from "@/settings/content"
import { contentText } from "@/text/content"
import { pageNumbers } from "./catalogue/query"
import { foreign, openingOf, OwnPicture, said, sharing } from "./content"
import { AsWritten } from "./email"
import { Pending } from "./pending"

/** The articles a shop's own staff write: the cards, the row on the home page, and one article's words. */
type Where = ReturnType<typeof place>

/** An article in one language: this page's, or else the first it is written in. */
export function wordsOf(w: Where, a: Article) {
  const title = said(w.shop, a.title, w.lang), body = said(w.shop, a.body, w.lang)
  if (!title || !body) return null
  return { title: a.title[body.lang] ?? title.words, /** What staff wrote as a summary, if they did. */ summary: a.description[body.lang], minutes: minutesOf(body.words), lang: body.lang, description: a.description[body.lang] ?? openingOf(body.words), body: body.words, foreign: foreign(w, body.lang), searchTitle: a.searchTitle?.[body.lang], share: sharing(w, a, body.lang) }
}
export function Day({ date, lang }: { date: string; lang: Language }) {
  return <time dateTime={date}>{new Intl.DateTimeFormat(lang === "en" ? "en-GB" : lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(date))}</time>
}
/** How long it takes to read. */
export const Takes = ({ w, minutes }: { w: Where; minutes: number }) => <span className="takes">{minutes} {contentText(w.lang).read}</span>
/** When and by whom. "Updated" only when that was on another day. */
export function Byline({ w, article: a, minutes }: { w: Where; article: Article; minutes: number }) {
  const t = contentText(w.lang), changed = changedOn(a)
  return <p className="byline"><Day date={a.date} lang={w.lang} />{a.author && <span>{t.by} {a.author}</span>}
    {changed.slice(0, 10) !== a.date.slice(0, 10) && <span>{t.updated} <Day date={changed} lang={w.lang} /></span>}<Takes w={w} minutes={minutes} /></p>
}
export function ArticleCards({ w, list, first, level: Title = "h2" }: { w: Where; list: Article[]; first?: boolean; level?: "h2" | "h3" }) {
  return <ul className={first ? "stories lead" : "stories"}>{list.map((a, i) => {
    const words = wordsOf(w, a)
    return words && <li key={a.name}><article className="story" lang={words.foreign}>
      {a.picture && <OwnPicture w={w} picture={a.picture} sizes="(min-width: 1240px) 390px, (min-width: 860px) 32vw, (min-width: 560px) 48vw, 100vw" main={first && i === 0} beside />}
      <div><Title><Link href={w.path + articleTail(a)} prefetch={false}>{words.title}<Pending /></Link></Title>
        <p className="when" lang={words.foreign && w.lang}><Day date={a.date} lang={w.lang} /></p>{words.minutes > 1 && <p className="long" lang={words.foreign && w.lang}><Takes w={w} minutes={words.minutes} /></p>}
        {words.description && <p className="about">{words.description}</p>}</div>
    </article></li>
  })}</ul>
}
/** Links to topics. On a topic's own page, `now` is that one. */
export function Topics({ w, list, now }: { w: Where; list: Topic[]; now?: string }) {
  return list.length > 0 && <nav aria-label={contentText(w.lang).topics}><ul className="topics">{list.map((x) => {
    const title = said(w.shop, x.title, w.lang)
    return title && <li key={x.name}><Link href={w.path + topicTail(x)} lang={foreign(w, title.lang)} aria-current={x.name === now ? "page" : undefined} prefetch={false}>{title.words}</Link></li>
  })}</ul></nav>
}
/** An article's own topics, of those people can open. */
export const topicsIn = (w: Where, a: Article) => topicsOf(w.shop).filter((x) => a.topics.includes(x.name))

const PER_PAGE = 12
/** The articles of one numbered page, or null when there is no such page. */
export function pageOfArticles(all: Article[], asked = "1") {
  const page = /^[1-9]\d{0,3}$/.test(asked) ? Number(asked) : 1, last = Math.max(1, Math.ceil(all.length / PER_PAGE))
  return page > last ? null : { page, last, list: all.slice((page - 1) * PER_PAGE, page * PER_PAGE) }
}
export function ArticlePages({ w, here, page, last }: { w: Where; here: string; page: number; last: number }) {
  const at = (n: number) => (n === 1 ? here : `${here}?page=${n}`)
  return last > 1 && <nav className="pages" aria-label={w.t.pages}>
    {page > 1 && <a rel="prev" href={at(page - 1)}>{w.t.prev}</a>}
    {pageNumbers(page, last).map((n, i) => n === null ? <span key={`gap${i}`} aria-hidden>…</span>
      : n === page ? <span key={n} aria-current="page"><span className="unseen">{w.t.page} </span>{n}</span>
      : <a key={n} href={at(n)}><span className="unseen">{w.t.page} </span>{n}</a>)}
    {page < last && <a rel="next" href={at(page + 1)}>{w.t.nextPage}</a>}
  </nav>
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

/** Under a list of products: the articles that lead to it. Nothing while there are none. */
export function ReadAbout({ w, to }: { w: Where; to: string }) {
  const list = leadingTo(w.shop, to, 3)
  return list.length > 0 && <section className="section" aria-labelledby="written"><header><h2 id="written">{contentText(w.lang).about}</h2></header><ArticleCards w={w} list={list} level="h3" /></section>
}
/** Under the products of a search: the shop's own texts about the same words. */
export function FoundTexts({ w, q }: { w: Where; q: string }) {
  const list = findTexts(w.shop, w.lang, q)
  return list.length > 0 && <section className="section found" aria-labelledby="found"><header><h2 id="found">{contentText(w.lang).found}</h2></header>
    <ul>{list.map((x) => <li key={`${x.kind} ${x.name}`}><Link href={`${w.path}/${x.kind}s/${x.name}`} prefetch={false}>{x.title}<Pending /></Link>{x.about && <p>{x.about}</p>}</li>)}</ul></section>
}
/** Ways to send an article to somebody. Plain links: nothing is loaded from those places, and they learn nothing before somebody presses one. */
export function ShareLinks({ w, title, tail }: { w: Where; title: string; tail: string }) {
  const url = w.url + tail, t = contentText(w.lang), to = (base: string, ask: Record<string, string>) => `${base}?${new URLSearchParams(ask).toString().replaceAll("+", "%20")}`
  return <div className="sharing"><p id="sharing">{t.share}</p><ul aria-labelledby="sharing">{[
    ["WhatsApp", to("https://wa.me/", { text: `${title} ${url}` })], ["Facebook", to("https://www.facebook.com/sharer/sharer.php", { u: url })], ["LinkedIn", to("https://www.linkedin.com/sharing/share-offsite/", { url })], ["X", to("https://x.com/intent/post", { text: title, url })], [t.email, to("mailto:", { subject: title, body: url })],
  ].map(([name, href]) => <li key={name}>{href?.startsWith("mailto:") ? <AsWritten><a href={href}>{name}</a></AsWritten> : <a href={href} rel="nofollow noopener">{name}</a>}</li>)}</ul></div>
}
