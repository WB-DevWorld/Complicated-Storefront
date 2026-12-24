import Link from "next/link"
import type { ReactNode } from "react"
import type { Language, Storefront } from "@/lib/config"
import type { place } from "@/lib/page"
import type { Block, Run } from "@/settings/content"
import { contentText } from "@/text/content"

/** The notice, the links and the pages that a shop's own staff write (src/settings/content.ts). */
type Where = ReturnType<typeof place>
type Words<T> = Partial<Record<Language, T>>

/** The words in this language, or else in the shop's own, with the language they are in. */
export function said<T>(shop: Storefront, words: Words<T>, lang: Language): { words: T; lang: Language } | null {
  for (const l of [lang, shop.defaultLanguage, ...shop.languages]) { const found = words[l]; if (found) return { words: found, lang: l } }
  return null
}
function Go({ w, to, lang, children }: { w: Where; to: string; lang?: string; children: ReactNode }) {
  return to.startsWith("/") ? <Link href={w.path + to} prefetch={false} lang={lang}>{children}</Link> : <a href={to} rel="noopener" lang={lang}>{children}</a>
}
const foreign = (w: Where, lang: Language) => (lang === w.lang ? undefined : lang)

export function ShopNotice({ w }: { w: Where }) {
  const { notice } = w.shop.content, text = notice && said(w.shop, notice.text, w.lang)
  if (!text) return null
  return <aside className="shopnotice" lang={foreign(w, text.lang)}><div className="wrap">{notice.to ? <Go w={w} to={notice.to}>{text.words}</Go> : text.words}</div></aside>
}
export function ShopLinks({ w, from }: { w: Where; from: "menu" | "footer" }) {
  return w.shop.content[from].map((l, i) => {
    const label = said(w.shop, l.label, w.lang)
    return label && <li key={i}><Go w={w} to={l.to} lang={foreign(w, label.lang)}>{label.words}</Go></li>
  })
}
export function FooterLinks({ w }: { w: Where }) {
  return w.shop.content.footer.length > 0 && <div><h2>{contentText(w.lang).information}</h2><ul><ShopLinks w={w} from="footer" /></ul></div>
}

export const pageOf = (w: Where, name: string) => {
  const page = w.shop.content.pages.find((p) => p.name === name)
  const title = page && said(w.shop, page.title, w.lang), body = page && said(w.shop, page.body, w.lang)
  // One language for the whole page: a French title over an English text reads as a mistake.
  if (!page || !title || !body) return null
  return { title: page.title[body.lang] ?? title.words, description: page.description[body.lang], body: body.words, foreign: foreign(w, body.lang), languages: w.shop.languages.filter((l) => page.body[l]), opening: body.words.flatMap((b) => (b.kind === "paragraph" ? [b.text.map((r) => r.text).join("")] : [])).join(" ") }
}
function Words({ w, text }: { w: Where; text: Run[] }) {
  return text.map((r, i) => {
    let part: ReactNode = r.text
    if (r.italic) part = <em>{part}</em>
    if (r.bold) part = <strong>{part}</strong>
    return r.to ? <Go key={i} w={w} to={r.to}>{part}</Go> : <span key={i}>{part}</span>
  })
}
export function Blocks({ w, blocks }: { w: Where; blocks: Block[] }) {
  return blocks.map((b, i) => {
    if (b.kind === "list") { const items = b.items.map((x, n) => <li key={n}><Words w={w} text={x} /></li>); return b.numbered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul> }
    const text = <Words w={w} text={b.text} />
    if (b.kind === "paragraph") return <p key={i}>{text}</p>
    return b.level === 2 ? <h2 key={i}>{text}</h2> : <h3 key={i}>{text}</h3>
  })
}
