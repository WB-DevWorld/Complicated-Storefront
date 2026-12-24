import { plain } from "@/seo/words"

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
