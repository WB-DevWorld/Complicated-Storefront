import Link from "next/link"
import { askedIn } from "@/commerce/points"
import { Icon } from "@/components"
import { Blocks, pageOf } from "@/components/content"
import { nameOf } from "@/components/page-links"
import type { Block } from "@/settings/content"
import type { WrittenFacts } from "../contract"
import { Reach } from "./frame"
import { Mark, markOfLink } from "./marks"
import { Seller } from "./sides"
import { atlasText } from "./text"

/** With this many questions a page is a list of answers, and each opens on its own. */
const QUESTIONS = 3
/** Letters in the longest part of a page whose parts are short enough to stand two in a row. */
const SHORT = 260

/** A page the shop's staff wrote: what it is about on the shop's colour, each part in a card, and beside them the other pages and the store. */
export function AtlasPage({ facts: { w, name, page } }: { facts: WrittenFacts }) {
  const { lead, parts } = partsOf(page.body), asked = askedIn(page.body), contact = name === nameOf(w, "contact")
  const answers = asked.length >= QUESTIONS && asked.length === parts.length, pairs = parts.length > 1 && parts.every((p) => lengthOf(p.blocks) <= SHORT)
  return <div className="shop-page">
    <header className="band" lang={page.foreign}><h1>{page.title}</h1>{page.description && <p>{page.description}</p>}</header>
    <article className="written" lang={page.foreign}>
      {lead.length > 0 && <div className="lead"><Blocks w={w} blocks={lead} /></div>}
      {contact && <Reach w={w} />}
      {answers ? <section className="atlas-card asked">{asked.map((a, i) => <details key={a.question} open={i === 0}><summary><h2>{a.question}</h2><Icon name="next" /></summary><Blocks w={w} blocks={a.answer} /></details>)}</section>
        : <div className="parts" data-pairs={pairs ? "" : undefined}>{parts.map((p, i) => <section className="atlas-card" key={i}><Blocks w={w} blocks={p.blocks} /></section>)}</div>}
    </article>
    <aside><Others w={w} now={name} />{/* The page "contact" says where the store is itself. */ !contact && <Seller w={w} />}</aside>
  </div>
}

/** Every page of the shop, with the one that is open marked. */
function Others({ w, now }: Pick<WrittenFacts, "w"> & { now: string }) {
  const all = w.shop.content.pages.flatMap((p) => { const page = pageOf(w, p.name); return page && (!page.hidden || p.name === now) ? [{ name: p.name, title: page.title, lang: page.foreign }] : [] })
  if (all.length < 2) return null
  return <nav className="atlas-side others" aria-labelledby="others"><h2 id="others">{atlasText(w.lang).information}</h2><ul>{all.map((p) => <li key={p.name}>
    <Link href={`${w.path}/pages/${p.name}`} lang={p.lang} prefetch={false} aria-current={p.name === now ? "page" : undefined}><Mark name={markOfLink(`/pages/${p.name}`)} />{p.title}</Link></li>)}</ul></nav>
}

/** What stands before the first heading, and then each heading with what is under it. */
function partsOf(blocks: Block[]) {
  const lead: Block[] = [], parts: { blocks: Block[] }[] = []
  for (const b of blocks) {
    if (b.kind === "heading" && b.level === 2) parts.push({ blocks: [b] })
    else (parts.at(-1)?.blocks ?? lead).push(b)
  }
  return { lead, parts }
}
const lengthOf = (blocks: Block[]) => blocks.reduce((n, b) => n + (b.kind === "list" ? b.items.flat() : b.kind === "picture" ? [] : b.text).reduce((m, r) => m + r.text.length, 0) + (b.kind === "picture" ? SHORT : 0), 0)
