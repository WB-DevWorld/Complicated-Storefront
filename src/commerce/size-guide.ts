import type { Product } from "@/lib/medusa"
import { specificationsOf } from "@/lib/catalogue"

/** Measures for each size, as the PIM asks for them: "S: chest 88, waist 70", one line a size, after an optional "Measured on: body". */
export type SizeGuide = { on?: "body" | "garment"; measures: string[]; /** In centimetres, in the order of `measures`. Empty where a size doesn't say one. */ sizes: { size: string; values: string[] }[] }
/** The PIM's code of the detail. */
export const SIZE_CHART = "size_chart"
const PART = /^(\D*?[^\d\s:]):?\s*(\d+(?:[.,]\d+)?(?:\s*(?:-|–|to)\s*\d+(?:[.,]\d+)?)?)\s*(?:cm)?$/i
const plain = (s: string) => s.trim().toLowerCase()

/** Null when any line can't be read for certain: a wrong measure sells a wrong size, so the text then stays as it was written. */
export function readSizeGuide(text: string): SizeGuide | null {
  let on: SizeGuide["on"]
  const measures: string[] = [], sizes: { size: string; by: Map<string, string> }[] = []
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const at = line.indexOf(":"), head = line.slice(0, at).trim(), rest = line.slice(at + 1).trim().replace(/[.;,]$/, "")
    if (at < 1 || !rest) return null
    if (plain(head) === "measured on") {
      if (sizes.length || (plain(rest) !== "body" && plain(rest) !== "garment")) return null
      on = plain(rest) as SizeGuide["on"]; continue
    }
    const by = new Map<string, string>()
    for (const part of rest.split(/;|,(?!\d)/)) {
      const [, name, value] = PART.exec(part.trim()) ?? []
      if (!name || !value || by.has(plain(name))) return null
      by.set(plain(name), value.replace(/\s*(?:-|–|to)\s*/i, " – "))
      if (!measures.includes(plain(name))) measures.push(plain(name))
    }
    if (sizes.some((s) => plain(s.size) === plain(head))) return null
    sizes.push({ size: head, by })
  }
  return sizes.length ? { on, measures: measures.map((m) => m[0]!.toUpperCase() + m.slice(1)), sizes: sizes.map(({ size, by }) => ({ size, values: measures.map((m) => by.get(m) ?? "") })) } : null
}

/** The guide of a product, and which of its choices it belongs to: the one that most of its sizes are values of. Undefined where the measures can't be read or belong to no choice, and the table of details shows them. */
export function guideFor(p: Pick<Product, "metadata">, groups: { values: { value: string }[] }[]): { guide: SizeGuide; group: number } | undefined {
  const said = specificationsOf(p).filter((s) => s.code === SIZE_CHART), guide = said.length === 1 ? readSizeGuide(said[0]!.value) : null
  if (!guide) return
  const has = groups.map((g) => { const own = new Set(g.values.map((v) => plain(v.value))); return guide.sizes.filter((s) => own.has(plain(s.size))).length }), most = Math.max(0, ...has)
  return most ? { guide, group: has.indexOf(most) } : undefined
}
/** The product without its size guide, for a table that stands on the same page. */
export const withoutGuide = <P extends Pick<Product, "metadata">>(p: P): P => ({ ...p, metadata: { ...p.metadata, cetech_specifications: specificationsOf(p).filter((s) => s.code !== SIZE_CHART) } })
