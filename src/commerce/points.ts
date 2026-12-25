import { clip, plain } from "@/seo/words"
import type { Block } from "@/settings/content"

const FEWEST = 2, MOST = 8, LONGEST = 160
/** The first list in a product's description, as short plain lines, and the description without it. No lines when the maker wrote none: nothing is made up. */
export function pointsOf(source: string | null | undefined): { points: string[]; rest: string } {
  const html = source ?? ""
  for (const [whole, inside = ""] of html.matchAll(/<[uo]l\b[^>]*>([\s\S]*?)<\/[uo]l\s*>/gi)) {
    const lines = inside.split(/<li\b[^>]*>/i).slice(1).map((x) => plain(x)).filter((x) => x && x.length <= LONGEST)
    if (lines.length >= FEWEST && lines.length <= MOST) return { points: lines, rest: html.replace(whole, "") }
  }
  return { points: [], rest: html }
}

/** Most of a text's own list is said by these points already. */
export function repeats(said: string[], listed: string[]) {
  const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), all = new Set(said.map(key))
  return listed.length > 0 && listed.filter((s) => all.has(key(s))).length * 2 > listed.length
}

/** The first real sentences of a description, for under the price. A heading isn't one, and a sentence isn't cut where a whole one fits. */
export function openingOf(source: string, most: number): string {
  const blocks = (/<[a-z][^>]*>/i.test(source) ? source.split(/<\/?(?:p|h[1-6]|li|ul|ol|div|br|table|tr)\b[^>]*>/i) : source.split(/\n\s*\n/)).map((b) => plain(b)).filter(Boolean)
  const text = blocks.find((b) => b.length >= 40 && /[.!?]["”’)]?$/.test(b)) ?? plain(source)
  if (text.length <= most) return text
  const whole = [...text.slice(0, most + 1).matchAll(/[.!?](?=\s)/g)].at(-1)?.index ?? 0
  return whole >= 60 ? text.slice(0, whole + 1) : clip(text, most)
}

/** The questions on a page of the shop: each heading that ends with a question mark, with what stands under it. */
export function askedIn(blocks: Block[]) {
  const all: { question: string; answer: Block[] }[] = []
  let open: Block[] | null = null
  for (const b of blocks) {
    if (b.kind !== "heading") { open?.push(b); continue }
    const question = b.text.map((r) => r.text).join("").trim()
    open = /[?？]$/.test(question) ? [] : null
    if (open) all.push({ question, answer: open })
  }
  return all.filter((q) => q.answer.length > 0)
}
