import { askedIn } from "@/commerce/points"
import { Icon } from "@/components"
import { Blocks, pageOf } from "@/components/content"
import { nameOf } from "@/components/page-links"
import { besideOf, Named, WayLink } from "@/components/ways"
import { pagesOf } from "@/lib/pages"
import { contentsOf } from "@/lib/reading"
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
  const { lead, parts } = partsOf(page.body), asked = askedIn(page.body), contact = name === nameOf(w, "contact"), /** Each heading keeps its own address. */ named = contentsOf(page.body)
  const answers = asked.length >= QUESTIONS && asked.length === parts.length, pairs = parts.length > 1 && parts.every((p) => lengthOf(p.blocks) <= SHORT)
  // Sections that staff put under the text (page.parts) take the whole width, so nothing stands beside a text above them.
  const alone = !page.body.length || page.parts.length > 0
  return <div className="shop-page" data-alone={alone ? "" : undefined}>
    <header className="band" lang={page.foreign}><h1>{page.title}</h1>{page.description && <p>{page.description}</p>}</header>
    {page.body.length > 0 && <article className="written" lang={page.foreign}>
      {lead.length > 0 && <div className="lead"><Blocks w={w} blocks={lead} /></div>}
      {contact && <Reach w={w} />}
      {answers ? <section className="atlas-card asked">{asked.map((a, i) => <details key={a.question} open={i === 0}><summary><h2>{a.question}</h2><Icon name="next" /></summary><Blocks w={w} blocks={a.answer} /></details>)}</section>
        : <div className="parts" data-pairs={pairs ? "" : undefined}>{parts.map((p, i) => <section className="atlas-card" key={i}><Blocks w={w} blocks={p.blocks} parts={named} /></section>)}</div>}
    </article>}
    {!alone && <aside><Others w={w} now={name} />{/* The page "contact" says where the store is itself. */ !contact && <Seller w={w} />}</aside>}
  </div>
}

/** The menu staff made for this place, or else every page of the shop, which a phone leaves out: its menu has them. The one that is open is marked. */
async function Others({ w, now }: Pick<WrittenFacts, "w"> & { now: string }) {
  const own = await besideOf(w), here = `${w.path}/pages/${now}`, usual = atlasText(w.lang).information
  const all = own?.map((m) => ({ on: m.on, title: m.title ?? { name: usual, lang: undefined }, ways: m.ways.flatMap((x) => [x, ...x.children]) }))
    ?? [{ on: undefined, title: { name: usual, lang: undefined }, ways: pagesOf(w.shop).flatMap((p) => { const page = pageOf(w, p.name); return page && (!page.hidden || p.name === now) ? [{ id: p.name, name: page.title, lang: page.foreign, href: `${w.path}/pages/${p.name}`, children: [] }] : [] }) }]
  return all.filter((m) => m.ways.length > (own ? 0 : 1)).map((m) => <nav key={m.on ?? "all"} data-on={m.on} data-usual={own ? undefined : ""} className="atlas-side others" aria-label={m.title.name}><h2 lang={m.title.lang}>{m.title.name}</h2>
    <ul>{m.ways.map((x) => <li key={x.id}><WayLink way={x} now={x.href === here}><Mark name={markOfLink(x.href ?? "")} /><Named way={x} /></WayLink></li>)}</ul></nav>)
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
/** Letters in plain words and lists. Anything else, such as a picture or a video, is long. */
const lengthOf = (blocks: Block[]) => blocks.reduce((n, b) => n + (b.kind === "list" ? b.items.flat() : b.kind === "paragraph" || b.kind === "heading" ? b.text : [{ text: " ".repeat(SHORT) }]).reduce((m, r) => m + r.text.length, 0), 0)
