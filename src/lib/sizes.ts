import type { Product, Variant } from "./medusa"

/** One name for each unit, however a catalogue spells it. Left out: a bare "m", "in" and "a", which are words and makers' names too. */
const UNITS: [string, string][] = [
  ["L", "l|lt|ltr|ltrs|lit(?:er|re)s?"], ["ml", "ml|millilit(?:er|re)s?"], ["gallon", "gal|gallons?"],
  ["kg", "kgs?|kilos?|kilograms?"], ["g", "g|gm|grams?"], ["mm", "mm|millimet(?:er|re)s?"], ["cm", "cm|centimet(?:er|re)s?"], ["m", "mtrs?|met(?:er|re)s?"],
  ["inch", "inch|inches|[\"”″]"], ["ft", "ft|foot|feet"], ["W", "w|watts?"], ["kW", "kw|kilowatts?"], ["hp", "hp"], ["kVA", "kva"], ["V", "v|volts?"], ["Ah", "ah"],
]
const NUMBER = "\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?"
// Only a measure that stands alone. One side of "600 x 600 mm", one end of "220-240V" and half of "1/2 inch" would each say something untrue.
const MEASURE = new RegExp(`(?<![A-Za-z\\d.,]|\\d[^\\s\\d]{0,12}\\s*[-–—/x×*]\\s*|\\dto\\s+|\\d\\s+to\\s+)(${NUMBER})\\s*(?:${UNITS.map(([, u]) => `(${u})`).join("|")})(?![A-Za-z\\d])(?!\\s*(?:[-–—x×*]|to)\\s*\\d)`, "gi")

/** The sizes a text names, written one way: "20 Litres" and "20L" are both "20 L". */
export function measures(text: string): string[] {
  return [...new Set([...text.matchAll(MEASURE)].flatMap(([, n = "", ...units]) => {
    const unit = UNITS[units.findIndex((u, i) => u && i < UNITS.length)]?.[0]
    const value = Number(/^\d{1,3}(,\d{3})+$/.test(n) ? n.replace(/,/g, "") : n.replace(",", "."))
    return unit && value > 0 ? [`${value} ${unit}`] : []
  }))]
}
/** The sizes of one kind of a product: those in its own name, or else those in the product's. */
export function sizesOf(p: Pick<Product, "title">, v: Pick<Variant, "title">): string[] {
  const own = measures(v.title)
  return own.length ? own : measures(p.title)
}
