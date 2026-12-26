import { WithEmail } from "@/components/email"
import Link from "next/link"
import type { ReactNode } from "react"
import { articlesOf } from "@/lib/articles"
import { leads, today } from "@/lib/leads"
import { type Contents, contentsOf } from "@/lib/reading"
import { pageLanguages, pagesOf } from "@/lib/pages"
import type { Language, Storefront } from "@/lib/config"
import { neighbours } from "@/lib/neighbours"
import type { place } from "@/lib/page"
import { outside } from "@/media/address"
import { text } from "@/lib/text"
import { showOwn } from "@/media/pictures"
import type { Block, Run, Section } from "@/settings/content"
import { contentText } from "@/text/content"
import { ChosenProducts } from "./chosen-products"
import { Icon } from "./icons"
import { TopLine } from "./ways"

/** The notice, the links and the pages that a shop's own staff write (src/settings/content.ts). */
type Where = ReturnType<typeof place>
type Words<T> = Partial<Record<Language, T>>

/** The words in this language, or else in the shop's own, with the language they are in. */
export function said<T>(shop: Storefront, words: Words<T>, lang: Language): { words: T; lang: Language } | null {
  for (const l of [lang, shop.defaultLanguage, ...shop.languages]) { const found = words[l]; if (found) return { words: found, lang: l } }
  return null
}
/** A link staff wrote: into the shop, or away from it. One that leads nowhere now leaves its words, and a button goes. */
export function Go({ w, to, children, ...more }: { w: Where; to: string; lang?: string; className?: string; children: ReactNode }) {
  if (!leads(w.shop, to)) return more.className ? null : <span lang={more.lang}>{children}</span>
  return to.startsWith("/") ? <Link href={w.path + today(w.shop, to)} prefetch={false} {...more}>{children}</Link> : <a href={to} rel="noopener" {...more}>{children}</a>
}
export const foreign = (w: Where, lang: Language) => (lang === w.lang ? undefined : lang)

/** What stands above the header: the notice, and the shop's own line of links. */
export function ShopNotice({ w }: { w: Where }) {
  const { notice } = w.shop.content, text = notice && said(w.shop, notice.text, w.lang)
  return <>
    {text && <aside className="shopnotice" lang={foreign(w, text.lang)}><div className="wrap">{notice.to ? <Go w={w} to={notice.to}>{text.words}</Go> : text.words}</div></aside>}
    {w.shop.content.menus.some((m) => m.place === "top") && <TopLine w={w} />}
  </>
}
/** What staff chose, and the articles once there are any, so nobody has to add that link. */
function linksOf(w: Where, from: "menu" | "footer") {
  const { shop } = w, own = shop.content[from], has = (to: string) => own.some((l) => l.to === to)
  return [
    ...own,
    ...(from === "footer" && !has("/help") && shop.support ? [{ label: { en: text("en").help, fr: text("fr").help }, to: "/help" }] : []),
    ...(!has("/articles") && articlesOf(shop).length ? [{ label: { en: contentText("en").articles, fr: contentText("fr").articles }, to: "/articles" }] : []),
    // Below the shop's own links, and only in the footer.
    ...(from === "footer" && !has("/shops") && neighbours(w).length ? [{ label: { en: text("en").otherShops, fr: text("fr").otherShops }, to: "/shops" }] : []),
  ]
}
export function ShopLinks({ w, from, mark }: { w: Where; from: "menu" | "footer"; /** A drawing before each, by where it leads. */ mark?: (to: string) => ReactNode }) {
  return linksOf(w, from).map((l, i) => {
    const label = said(w.shop, l.label, w.lang)
    return label && leads(w.shop, l.to) && <li key={i}><Go w={w} to={l.to} lang={foreign(w, label.lang)}>{mark?.(l.to)}{label.words}</Go></li>
  })
}
export function FooterLinks({ w }: { w: Where }) {
  return linksOf(w, "footer").length > 0 && <div><h2>{contentText(w.lang).information}</h2><ul><ShopLinks w={w} from="footer" /></ul></div>
}

/** The first words of a text, for when nobody wrote a summary. */
export const openingOf = (blocks: Block[]) => blocks.flatMap((b) => (b.kind === "paragraph" ? [b.text.map((r) => r.text).join("")] : [])).join(" ")
export const pageOf = (w: Where, name: string) => {
  const page = pagesOf(w.shop).find((p) => p.name === name)
  const title = page && said(w.shop, page.title, w.lang), body = page && said(w.shop, page.body, w.lang)
  // One language for the whole page: a French title over an English text reads as a mistake. A landing page may have no text of its own.
  if (!page || !title || !(body || page.parts?.length)) return null
  const lang = body?.lang ?? title.lang, written = pageLanguages(page), words = body?.words ?? []
  return { title: page.title[lang] ?? title.words, description: page.description[lang], body: words, foreign: foreign(w, lang), hidden: page.hidden, languages: w.shop.languages.filter((l) => written.includes(l)), opening: openingOf(words), parts: page.parts ?? [], searchTitle: page.searchTitle[lang], share: sharing(w, page, lang) }
}
/** What a link to a text shows in a chat, in the language of the text. */
export const sharing = (w: Where, { share }: { share?: { title: Words<string>; description: Words<string>; picture?: { src: string } } }, lang: Language) =>
  share && { title: share.title[lang], description: share.description[lang], image: outside(w.shop, share.picture?.src) }
export function OwnPicture({ w, picture, sizes, main, beside }: { w: Where; picture: { src: string; alt: Words<string> }; sizes: string; main?: boolean; beside?: boolean }) {
  // Beside a title that says it already, a screen reader needn't hear it twice.
  const alt = beside ? "" : (said(w.shop, picture.alt, w.lang)?.words ?? "")
  return <img {...showOwn(w.shop, picture.src)} sizes={sizes} alt={alt} loading={main ? "eager" : "lazy"} fetchPriority={main ? "high" : "auto"} decoding="async" />
}
type BannerWords = Omit<Extract<Section, { kind: "banner" }>, "kind">
/** `first` is the picture people see before they scroll. A design that shows it wider or narrower gives its own `sizes`. `still` stands in while staff have given no picture. */
export function Banner({ w, banner, first, sizes = "(min-width: 1240px) 740px, (min-width: 760px) 60vw, 100vw", still }: { w: Where; banner: BannerWords; first?: boolean; sizes?: string; still?: ReactNode }) {
  const title = said(w.shop, banner.title, w.lang)
  if (!title) return null
  const text = said(w.shop, banner.text, w.lang), button = banner.button && said(w.shop, banner.button.label, w.lang)
  return <section className="banner" lang={foreign(w, title.lang)}>
    {banner.picture && <OwnPicture w={w} picture={banner.picture} sizes={sizes} main={first} beside />}
    {!banner.picture && still && <span className="still">{still}</span>}
    <div><h2>{title.words}</h2>{text && <p>{text.words}</p>}{button && <Go w={w} to={banner.button!.to} className="button">{button.words}</Go>}</div>
  </section>
}
/** Several banners side by side; one under the other on a phone. */
export function Banners({ w, part, first }: { w: Where; part: Extract<Section, { kind: "banners" }>; first?: boolean }) {
  return <div className="banners">{part.banners.map((b, i) => <Banner key={i} w={w} banner={b} first={first && i === 0} />)}</div>
}
/** Short facts side by side. A list, not headings: it says what goes for the whole shop. */
export function Promises({ w, part, small }: { w: Where; part: Extract<Section, { kind: "promises" }>; /** Beside a product. */ small?: boolean }) {
  return <ul className={`promises${small ? " small" : ""}`}>{part.promises.map((p, i) => {
    const title = said(w.shop, p.title, w.lang)
    if (!title) return null
    const text = p.text[title.lang]
    return <li key={i} lang={foreign(w, title.lang)}>{p.icon && <Icon name={p.icon} />}<div><strong>{p.to ? <Go w={w} to={p.to}>{title.words}</Go> : title.words}</strong>{text && <p>{text}</p>}</div></li>
  })}</ul>
}
/** The same facts beside a product, where somebody decides. Nothing when staff wrote none. */
export function ShopPromises({ w }: { w: Where }) {
  const part = w.shop.content.home.find((s) => s.kind === "promises")
  return part?.kind === "promises" ? <Promises w={w} part={part} small /> : null
}
export function HomeWords({ w, part }: { w: Where; part: Extract<Section, { kind: "words" }> }) {
  const title = said(w.shop, part.title, w.lang), body = said(w.shop, part.body, w.lang)
  return body && <section className="section written" lang={foreign(w, body.lang)}>{title && <h2>{title.words}</h2>}<Blocks w={w} blocks={body.words} /></section>
}
function Words({ w, text }: { w: Where; text: Run[] }) {
  return text.map((r, i) => {
    let part: ReactNode = <WithEmail>{r.text}</WithEmail>
    if (r.italic) part = <em>{part}</em>
    if (r.bold) part = <strong>{part}</strong>
    return r.to ? <Go key={i} w={w} to={r.to}>{part}</Go> : <span key={i}>{part}</span>
  })
}
/** From so many parts a list of them helps more than it takes room. */
const PARTS = 3
/** A whole text: its parts can be linked to, and a longer one begins with a list of them. Beside the text where there is room. */
export function LongText({ w, blocks, name }: { w: Where; blocks: Block[]; /** What the list is called. */ name: string }) {
  const parts = contentsOf(blocks)
  if (parts.length < PARTS) return <Blocks w={w} blocks={blocks} parts={parts} />
  return <div className="longread">
    <nav className="contents" aria-labelledby="contents"><p id="contents" lang={w.lang}>{name}</p><ol>{parts.map((x) => <li key={x.id}><a href={`#${x.id}`}>{x.name}</a></li>)}</ol></nav>
    <div><Blocks w={w} blocks={blocks} parts={parts} /></div>
  </div>
}
export function Blocks({ w, blocks, parts }: { w: Where; blocks: Block[]; /** The ones that can be linked to. */ parts?: Contents }) {
  const idOf = (b: Block) => parts?.find((x) => x.block === b)?.id, t = contentText(w.lang)
  return blocks.map((b, i) => {
    if (b.kind === "list") { const items = b.items.map((x, n) => <li key={n}><Words w={w} text={x} /></li>); return b.numbered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul> }
    if (b.kind === "picture") return <OwnPicture key={i} w={w} picture={b} sizes="(min-width: 760px) 44rem, 100vw" />
    if (b.kind === "button") return leads(w.shop, b.to) && <p key={i}><Go w={w} to={b.to} className="button">{b.label}</Go></p>
    if (b.kind === "quote") return <figure key={i} className="quote"><blockquote><p>{b.text}</p></blockquote>{b.by && <figcaption>{b.by}</figcaption>}</figure>
    if (b.kind === "short") return <section key={i} className="inbrief"><p className="label">{b.title ?? <span lang={w.lang}>{t.short}</span>}</p><ul>{b.points.map((x, n) => <li key={n}><WithEmail>{x}</WithEmail></li>)}</ul></section>
    if (b.kind === "note") return <aside key={i} className="aside" data-tone={b.tone}><p className="label" lang={w.lang}>{t[b.tone]}</p><p><WithEmail>{b.text}</WithEmail></p></aside>
    if (b.kind === "sources") return <section key={i} className="sources"><p className="label" lang={w.lang}>{t.sources}</p><ol>{b.sources.map((x, n) => <li key={n}>{x.to ? <Go w={w} to={x.to}>{x.name}</Go> : x.name}</li>)}</ol></section>
    if (b.kind === "products") return <ChosenProducts key={i} w={w} handles={b.products} title={b.title} />
    // It can be wider than a phone. Then it scrolls by itself, also from a keyboard, and the page doesn't.
    if (b.kind === "table") return <div key={i} className="table" role="region" tabIndex={0} aria-label={b.title ?? b.head.filter(Boolean).join(", ")}><table>{b.title && <caption>{b.title}</caption>}
      <thead><tr>{b.head.map((c, n) => <th key={n} scope="col">{c}</th>)}</tr></thead>
      <tbody>{b.rows.map((row, r) => <tr key={r}>{row.map((c, n) => (n ? <td key={n}>{c}</td> : <th key={n} scope="row">{c}</th>))}</tr>)}</tbody></table></div>
    if (b.kind === "questions") {
      // Without a heading above them, the questions are the page's own headings.
      const Ask = b.title || blocks.slice(0, i).some((x) => x.kind === "heading") ? "h3" : "h2"
      return <section key={i} className="asked">{b.title && <h2 id={idOf(b)}>{b.title}</h2>}{b.questions.map((q, n) => <div key={n}><Ask>{q.ask}</Ask><Blocks w={w} blocks={q.answer} /></div>)}</section>
    }
    const text = <Words w={w} text={b.text} />
    if (b.kind === "paragraph") return <p key={i}>{text}</p>
    return b.level === 2 ? <h2 key={i} id={idOf(b)}>{text}</h2> : <h3 key={i}>{text}</h3>
  })
}
