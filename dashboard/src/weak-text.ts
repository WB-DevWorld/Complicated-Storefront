import { MARK } from "./starts"

/** What would help readers and search engines in a text, from what the editor holds now. Advice only: it never stops a publish. */
type Node = { type?: string; tag?: string; text?: string; fields?: { url?: string; blockType?: string; to?: string; [k: string]: unknown }; children?: Node[]; root?: Node }
const LONG = 300, LONGER = 600, PARAGRAPH = 120, ANSWER = 60
const count = (words: string) => words.split(/\s+/).filter(Boolean).length
const inside = (to: unknown): to is string => typeof to === "string" && to.startsWith("/")
/** Every part of a text, also those inside the answers to questions. */
function all(state: unknown): Node[] {
  const found: Node[] = [], walk = (n: Node) => {
    found.push(n); (n.children ?? []).forEach(walk)
    for (const q of (n.fields?.questions as { answer?: Node }[] | undefined) ?? []) if (q?.answer?.root) walk(q.answer.root)
  }, root = (state as Node | null)?.root
  if (root) walk(root)
  return found
}
const textOf = (n: Node): string => n.text ?? (n.children ?? []).map(textOf).join(n.type === "root" || n.type === "list" ? " " : "")
const isA = (kind: string) => (n: Node) => n.type === "block" && n.fields?.blockType === kind
/** Every place of the shop that a text leads to. */
export const linksIn = (state: unknown) => all(state).flatMap((n) => [n.fields?.url, n.type === "block" ? n.fields?.to : undefined].filter(inside))

export function weakText(state: unknown, title = ""): string[] {
  const root = (state as Node | null)?.root, parts = all(state)
  if (!root) return []
  const words = count(textOf(root)), open = JSON.stringify(root).split(MARK).length - 1
  const begun = open ? [`${open === 1 ? "One line still begins" : `${open} lines still begin`} with ${MARK}. Put your own words there. It can’t be published before.`] : []
  if (words < 20) return begun
  const leads = linksIn(state).length > 0 || parts.some(isA("products")), first = root.children?.find((n) => n.type === "paragraph" && textOf(n).trim()), headings = parts.filter((n) => n.type === "heading")
  return [
    ...begun,
    ...(title.trim().endsWith("?") && !parts.some(isA("short")) && first && count(textOf(first)) > ANSWER ? ["The title asks a question. Answer it in the first two sentences, then explain. That is the part search engines and AI assistants quote."] : []),
    ...(words > LONG && !headings.length ? ["The text is long and has no headings. Readers look for them, and so do search engines."] : []),
    ...(headings[0]?.tag === "h3" ? ["The first heading is a small one. Begin with a large one (Heading 2), and put small ones under it."] : []),
    ...(words > LONGER && !parts.some(isA("short")) ? ["A long text helps more with “In short” near the top: two or three lines with the answer."] : []),
    ...(words > LONGER && !parts.some(isA("sources")) ? ["If the text gives facts or figures, say at the end where they come from, with “Sources”."] : []),
    ...(parts.some((n) => n.type === "paragraph" && count(textOf(n)) > PARAGRAPH) ? ["One paragraph is very long. Two or three shorter ones are easier to read on a phone."] : []),
    ...(leads ? [] : ["Nothing in the text leads to another page of the shop. A link to a product, a category or another article helps readers go on."]),
  ]
}

export type Idea = { name: string; to: string }
const bare = (s: string) => ` ${s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `
/** Places of the shop that the text speaks of by their name and doesn't lead to yet. The longest names first: "paint brushes" says more than "paint". */
export function linkIdeas(state: unknown, places: Idea[], own?: string): Idea[] {
  const root = (state as Node | null)?.root
  if (!root) return []
  // Words that lead somewhere already are taken out, so that "paint" inside a link to "paint brushes" isn't one more idea.
  const unlinked = (n: Node): string => (n.type === "link" || n.type === "autolink" ? " | " : n.text ?? (n.children ?? []).map(unlinked).join(n.type === "root" || n.type === "list" ? " " : ""))
  let text = bare(unlinked(root))
  const had = new Set([...linksIn(state).map((x) => x.split(/[?#]/)[0]!), own])
  return [...places].sort((a, b) => b.name.length - a.name.length).filter((p) => {
    const name = bare(p.name)
    if (name.trim().length < 4 || had.has(p.to) || !text.includes(name)) return false
    text = text.replaceAll(name, " | "); had.add(p.to)
    return true
  }).slice(0, 5)
}
