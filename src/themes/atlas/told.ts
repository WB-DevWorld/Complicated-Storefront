import type { Language } from "@/lib/config"

/**
 * What a product's own short lines say, as a name and a value. Only for a product without a list of
 * specifications, and only from lines whose meaning is plain: "Made in Italy", "1 year warranty",
 * "180 to 260 V". The value is always the line's own words. Any other line stays a point and nothing more.
 */
export type Told = { name: string; value: string }
const NAMES = {
  en: { warranty: "Warranty", origin: "Made in", power: "Power", light: "Light", voltage: "Voltage", length: "Length", width: "Width", material: "Material", use: "Application", included: "Included", sizes: "Sizes" },
  fr: { warranty: "Garantie", origin: "Fabriqué en", power: "Puissance", light: "Lumière", voltage: "Tension", length: "Longueur", width: "Largeur", material: "Matière", use: "Utilisation", included: "Inclus", sizes: "Tailles" },
}
type Known = keyof (typeof NAMES)["en"]
const NUMBER = String.raw`\d[\d.,]*(?: to \d[\d.,]*)?`
const MATERIAL = /^(?:[a-z-]+ ){0,2}(?:steel|iron|brass|copper|aluminium|aluminum|plastic|rubber|wood|bamboo|nylon|leather|cotton|glass|ceramic|zinc|bronze)(?: \([^)]{1,20}\))?$/i
/** Each line that is one plain fact. The first group is the value. */
const PLAIN: [RegExp, Known][] = [
  [/^made in (.{3,30})$/i, "origin"],
  [new RegExp(`^(${NUMBER} ?(?:W|kW|watts?|hp))$`), "power"],
  [new RegExp(`^(${NUMBER} ?(?:lumens?|lm))$`, "i"), "light"],
  [new RegExp(`^(${NUMBER} ?(?:V|volts?))$`), "voltage"],
  [/^(\d.{0,28}) long$/i, "length"], [/^(\d.{0,28}) wide$/i, "width"],
  [/^for (.{3,70})$/i, "use"], [/^((?!.*\bnot included).{3,40}) included$/i, "included"],
]
const WARRANTY = /^(\d+[- ](?:years?|months?))(?:'s?)? (?:warranty|guarantee)(,.{1,40})?$/i
const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1)

export function toldBy(points: string[], lang: Language): Told[] {
  const names = NAMES[lang], found = new Map<string, string>()
  const say = (name: string, value: string) => { if (!found.has(name)) found.set(name, capital(value.trim())) }
  for (const line of points) {
    const point = line.replace(/\.$/, ""), own = point.match(/^([A-Z][A-Za-z ]{2,22}): (.{1,90})$/), warranty = point.match(WARRANTY)
    if (own) { say(own[1]!, own[2]!); continue }
    if (warranty) { say(names.warranty, warranty[1]! + (warranty[2] ?? "")); continue }
    if (MATERIAL.test(point)) { say(names.material, point); continue }
    // "6 W, 540 lumens" is two facts, and "5 m (16 ft) long" is one.
    const parts = point.split(/, /), read = parts.map((part) => PLAIN.flatMap(([says, name]) => { const value = part.match(says)?.[1]; return value ? [[names[name], value] as const] : [] })[0])
    const whole = PLAIN.flatMap(([says, name]) => { const value = point.match(says)?.[1]; return value ? [[names[name], value] as const] : [] })[0]
    if (whole) say(...whole)
    else if (parts.length > 1 && read.every((r) => r)) read.forEach((r) => say(...r!))
    else { const part = point.match(/^([A-Z][a-z]{3,14}s) (\d.{2,24} (?:long|wide|thick|deep|high))$/); if (part) say(part[1]!, part[2]!) }
  }
  return [...found].map(([name, value]) => ({ name, value }))
}

/** So many letters fit under a drawing. */
const UNDER = 26
/** The short lines that can stand under a drawing, for a product without specifications: three or four, or none. */
export const shortOf = (points: string[]) => { const short = points.filter((p) => p.length <= UNDER).slice(0, 4); return short.length >= 3 ? short : [] }
