import { articlesOf } from "./articles"
import type { Language, Storefront } from "./config"
import { pageLanguages, pagesOf } from "./pages"
import { type Block, linksOf, type Run } from "@/settings/content"

/** What helps somebody read a text: how long it is, what stands in it, and how to find it. Only from the words staff wrote. */
const plain = (text: Run[]) => text.map((r) => r.text).join("")
/** Every word of a text, as one line. */
export function wordsIn(blocks: Block[]): string {
  return blocks.flatMap((b): string[] => {
    switch (b.kind) {
      case "heading": case "paragraph": return [plain(b.text)]
      case "list": return b.items.map(plain)
      case "questions": return [b.title ?? "", ...b.questions.flatMap((q) => [q.ask, wordsIn(q.answer)])]
      case "table": return [b.title ?? "", ...b.head, ...b.rows.flat()]
      case "quote": case "note": return [b.text]
      case "short": return [b.title ?? "", ...b.points]
      default: return []
    }
  }).filter(Boolean).join(" ")
}
export const countWords = (blocks: Block[]) => wordsIn(blocks).split(/\s+/).filter(Boolean).length
/** Most adults read about 220 words a minute. */
export const minutesOf = (blocks: Block[]) => Math.max(1, Math.round(countWords(blocks) / 220))

const bare = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
export type Contents = { id: string; name: string; block: Block }[]
/** The parts of a text that have a heading, each with the end of its address. The same words give the same address, so a link to a part keeps working. */
export function contentsOf(blocks: Block[]): Contents {
  const had = new Set<string>()
  return blocks.flatMap((block) => {
    const name = (block.kind === "heading" && block.level === 2 ? plain(block.text) : block.kind === "questions" ? block.title ?? "" : "").trim()
    if (!name) return []
    // Behind "part-", so that no heading takes the name of something else on the page.
    const own = `part-${bare(name).replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 60)}`
    let id = own
    for (let n = 2; had.has(id); n++) id = `${own}-${n}`
    had.add(id)
    return [{ id, name, block }]
  })
}

export type Text = { kind: "article" | "page"; name: string; title: string; about?: string; lang: Language }
const FOUND = 4
/** The shop's own articles and pages with all of the words somebody looked for, those with them in the title first. In the language of the page. */
export function findTexts(shop: Storefront, lang: Language, q: string): Text[] {
  const asked = bare(q).split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 1).slice(0, 8)
  if (!asked.length) return []
  const all: (Text & { body: string })[] = [
    ...articlesOf(shop).filter((a) => !a.hidden && a.body[lang]).map((a) => ({ kind: "article" as const, name: a.name, title: a.title[lang] ?? "", about: a.description[lang], lang, body: wordsIn(a.body[lang]!) })),
    ...pagesOf(shop).filter((p) => !p.hidden && pageLanguages(p).includes(lang)).map((p) => ({ kind: "page" as const, name: p.name, title: p.title[lang] ?? "", about: p.description[lang], lang, body: wordsIn([...(p.body[lang] ?? []), ...(p.parts ?? []).flatMap((x) => (x.kind === "words" ? x.body[lang] ?? [] : []))]) })),
  ].filter((x) => x.title)
  // A word counts from its beginning: "paint" finds "painting", and "tin" doesn't find "routine".
  const has = (text: string, word: string) => ` ${bare(text).replace(/[^\p{L}\p{N}]+/gu, " ")}`.includes(` ${word}`)
  const points = (x: (typeof all)[number]) => { let sum = 0; for (const word of asked) { const n = has(x.title, word) ? 10 : has(x.about ?? "", word) ? 4 : has(x.body, word) ? 1 : 0; if (!n) return 0; sum += n } return sum }
  return all.map((x) => ({ x, n: points(x) })).filter(({ n }) => n).sort((a, b) => b.n - a.n).slice(0, FOUND).map(({ x: { body: _, ...x } }) => x)
}
const place = (to: string) => { const path = to.split(/[?#]/)[0]!; try { return decodeURIComponent(path) } catch { return path } }
/** The newest articles that lead to this place in the shop, such as "/categories/paint". So a guide helps the list it speaks of, without anybody linking it there. */
export const leadingTo = (shop: Storefront, to: string, most: number) => articlesOf(shop).filter((a) => !a.hidden && Object.values(a.body).flat().flatMap(linksOf).some((x) => x && place(x) === place(to))).slice(0, most)
