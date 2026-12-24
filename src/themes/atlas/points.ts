import { clip, plain } from "@/seo/words"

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

/** The first real sentences of a description, for under the price. A heading isn't one, and a sentence isn't cut where a whole one fits. */
export function openingOf(source: string, most: number): string {
  const blocks = (/<[a-z][^>]*>/i.test(source) ? source.split(/<\/?(?:p|h[1-6]|li|ul|ol|div|br|table|tr)\b[^>]*>/i) : source.split(/\n\s*\n/)).map((b) => plain(b)).filter(Boolean)
  const text = blocks.find((b) => b.length >= 40 && /[.!?]["”’)]?$/.test(b)) ?? plain(source)
  if (text.length <= most) return text
  const whole = [...text.slice(0, most + 1).matchAll(/[.!?](?=\s)/g)].at(-1)?.index ?? 0
  return whole >= 60 ? text.slice(0, whole + 1) : clip(text, most)
}
