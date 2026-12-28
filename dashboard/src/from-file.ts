import type { Block, Run, Section } from "@/settings/content"
import type { Storefront } from "@/lib/config"

/**
 * The way back of record.ts, for the first start: a text in the shop's own form as the editor holds it, in one
 * language. Pictures aren't copied, because the dashboard shows only those that were uploaded to it.
 */
type Lang = "en" | "fr"
const plain = { version: 1, direction: null, format: "", indent: 0 }
/** Also in a browser, where a new text begins with one of starts.ts. */
const id = () => Array.from(globalThis.crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, "0")).join("")
const letters = (text: string, format: number): object[] => text.split("\n").flatMap((t, i) => [...(i ? [{ type: "linebreak", version: 1 }] : []), ...(t ? [{ type: "text", version: 1, text: t, format, detail: 0, mode: "normal", style: "" }] : [])])
const words = (all: Run[]) => all.flatMap((r): object[] => {
  const said = letters(r.text, (r.bold ? 1 : 0) | (r.italic ? 2 : 0))
  return r.to ? [{ ...plain, type: "link", version: 3, id: id(), fields: { linkType: "custom", url: r.to, newTab: false }, children: said }] : said
})
/** As record.ts reads it: a line for each row. Tabs where a cell itself has an upright line. */
const lines = (rows: string[][]) => {
  const clean = rows.map((r) => r.map((c) => c.replace(/\s+/g, " ").trim())), tabs = clean.flat().some((c) => c.includes("|"))
  return clean.map((r) => (tabs ? r.join("\t") : `| ${r.join(" | ")} |`)).join("\n")
}
const made = (blockType: string, fields: object) => [{ type: "block", version: 2, format: "", fields: { id: id(), blockName: "", blockType, ...fields } }]
function nodes(b: Block): object[] {
  if (b.kind === "paragraph") return [{ ...plain, type: "paragraph", textFormat: 0, textStyle: "", children: words(b.text) }]
  if (b.kind === "heading") return [{ ...plain, type: "heading", tag: `h${b.level}`, children: words(b.text) }]
  if (b.kind === "list") return [{ ...plain, type: "list", listType: b.numbered ? "number" : "bullet", tag: b.numbered ? "ol" : "ul", start: 1, children: b.items.map((x, i) => ({ ...plain, type: "listitem", value: i + 1, children: words(x) })) }]
  if (b.kind === "questions") return made(b.kind, { title: b.title, questions: b.questions.map((q) => ({ id: id(), ask: q.ask, answer: editor(q.answer) })) })
  if (b.kind === "table") return made(b.kind, { title: b.title, rows: lines([b.head, ...b.rows]) })
  if (b.kind === "short") return made(b.kind, { title: b.title, points: b.points.join("\n") })
  if (b.kind === "sources") return made(b.kind, { sources: b.sources.map((s) => ({ id: id(), ...s })) })
  if (b.kind === "picture") return []
  const { kind, ...fields } = b
  return made(kind, fields)
}
export const editor = (all: Block[] | undefined) => { const children = (all ?? []).flatMap(nodes); return children.length ? { root: { ...plain, type: "root", children } } : undefined }

type Banner = Extract<Section, { kind: "banners" }>["banners"][number]
const banner = (b: Banner, l: Lang) => ({ title: b.title[l], text: b.text[l], label: b.button?.label[l], to: b.button?.to })
/** The parts of the home page or of a landing page. */
export const partsDraft = (parts: Section[] | undefined, l: Lang) => (parts ?? []).map((p) => {
  if (p.kind === "banner") return { blockType: p.kind, ...banner(p, l) }
  if (p.kind === "banners") return { blockType: p.kind, banners: p.banners.map((b) => banner(b, l)) }
  if (p.kind === "promises") return { blockType: p.kind, promises: p.promises.map((x) => ({ icon: x.icon, title: x.title[l], text: x.text[l], to: x.to })) }
  if (p.kind === "words") return { blockType: p.kind, title: p.title[l], body: editor(p.body[l]) }
  return { blockType: p.kind, ...("handle" in p ? { handle: p.handle } : {}), ...("title" in p ? { title: p.title[l] } : {}) }
})

type Content = Storefront["content"]
export const topicDraft = (t: Content["topics"][number], l: Lang) => ({ name: t.name, title: t.title[l], description: t.description[l], searchTitle: t.searchTitle[l], hidden: t.hidden })
const textDraft = (p: Content["pages"][number] | Content["articles"][number], l: Lang) => ({
  name: p.name, title: p.title[l], description: p.description[l], searchTitle: p.searchTitle[l], share: { title: p.share?.title[l], description: p.share?.description[l] },
  former: p.former.map((name) => ({ name })), until: p.until, hidden: p.hidden, body: editor(p.body[l]),
})
export const pageDraft = (p: Content["pages"][number], l: Lang) => ({ ...textDraft(p, l), from: p.from, parts: partsDraft(p.parts, l) })
/** Its topics and the articles to read next are other documents, so seed.ts adds them by their numbers. */
export const articleDraft = (a: Content["articles"][number], l: Lang) => ({ ...textDraft(a, l), author: a.author, date: a.date, updated: a.updated, products: a.products })
