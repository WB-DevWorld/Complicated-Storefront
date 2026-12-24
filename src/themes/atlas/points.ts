import { plain } from "@/seo/words"

const FEWEST = 2, MOST = 7, LONGEST = 160
/** The first list in a product's description, as short plain lines. Empty when the maker wrote none: nothing is made up. */
export function pointsOf(html: string | null | undefined): string[] {
  for (const [, inside = ""] of (html ?? "").matchAll(/<[uo]l\b[^>]*>([\s\S]*?)<\/[uo]l\s*>/gi)) {
    const lines = inside.split(/<li\b[^>]*>/i).slice(1).map((x) => plain(x)).filter((x) => x && x.length <= LONGEST)
    if (lines.length >= FEWEST) return lines.slice(0, MOST)
  }
  return []
}
