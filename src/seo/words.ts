import type { Language, Storefront } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import type { Product } from "@/lib/medusa"

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", deg: "°", times: "×" }
const RAISED = { up: ["0123456789+-−=()n", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿ"], down: ["0123456789+-−=()", "₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎"] } as const
/** 10<sup>6</sup> is not 106. Figures that have a raised or lowered sign get it; other words stay as they are. */
const raise = (words: string, [from, to]: readonly [string, string]) => ([...words].every((c) => from.includes(c)) ? [...words].map((c) => to[from.indexOf(c)]).join("") : words)
// Stand for the end of a block and of a line until the text around them is known. Never part of a text.
const BLOCK = "\u0001", LINE = "\u0002"
/** Two lines of a list or two paragraphs read as sentences, not as one long one: "6 W" and "White light" become "6 W. White light". */
const sentences = (text: string) => text.trim().replace(/^[\u0001\u0002\s]+|[\u0001\u0002\s]+$/g, "")
  .replace(/(\S)([\s\u0001\u0002]*[\u0001\u0002][\s\u0001\u0002]*)(?=(\S))/g, (_, before: string, between: string, after: string) => {
    if (!/[\p{L}\p{N})\]%°"”’]/u.test(before)) return `${before} `
    if (!/\p{Ll}/u.test(after)) return `${before}. `
    return `${before}${between.includes(BLOCK) ? ", " : " "}`
  })
/** Catalogue text without its HTML. The result is text, never markup: escape it wherever it goes. */
export function plain(html: string | null | undefined): string {
  return sentences((html ?? "").replace(/[\u0001\u0002]/g, "")
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(sup|sub)\b[^>]*>\s*([^<\s]+)\s*<\/\1\s*>/gi, (_, tag: string, words: string) => raise(words, tag.toLowerCase() === "sup" ? RAISED.up : RAISED.down))
    // A tag inside a sentence joins its words; a block ends them.
    .replace(/<\/?(?:b|strong|i|em|u|a|span|sup|sub)\b[^>]*>/gi, "").replace(/<br\b[^>]*>/gi, LINE).replace(/<\/?(?:p|li|ul|ol|div|h[1-6]|table|tr|section|blockquote)\b[^>]*>/gi, BLOCK).replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => {
      if (name) return NAMED[name.toLowerCase()] ?? all
      const code = dec ? Number(dec) : parseInt(hex!, 16)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
    }))
    .replace(/\s+/g, " ").trim()
}
/** Cuts at the end of a word. */
export function clip(text: string, most: number): string {
  if (text.length <= most) return text
  const head = text.slice(0, most)
  const cut = head.lastIndexOf(" ")
  return `${head.slice(0, cut > most / 2 ? cut : most - 1).replace(/[\s,;:.–-]+$/, "")}…`
}

type Row = { country?: string; kind?: string; only_here?: boolean; locale?: string; text?: Record<string, unknown> }
const FIELDS = ["title", "short_description", "long_description", "seo_title", "meta_description"] as const
type Words = Partial<Record<(typeof FIELDS)[number], string>>

/**
 * The words the PIM approved for this country in this language (`metadata.cetech_local_texts`).
 * Each box is filled on its own: the country's row first, then the row for everywhere, and in each
 * the row for this shop alone first. Rows for a region or a city need to know where the customer
 * is, so they are left out. The Bridge's docs/MEDUSA.md describes the field.
 */
export function localWords(p: Pick<Product, "metadata">, country: string, lang: Language): Words {
  const rows = (Array.isArray(p.metadata?.cetech_local_texts) ? p.metadata.cetech_local_texts : []) as Row[]
  const rank = (r: Row) => (r.kind === "country" ? 0 : 2) + (r.only_here ? 0 : 1)
  const mine = rows
    .filter((r) => r?.text && r.locale?.toLowerCase().split(/[-_]/)[0] === lang && (r.kind === "everywhere" || (r.kind === "country" && r.country?.toLowerCase() === country)))
    .sort((a, b) => rank(a) - rank(b))
  const out: Words = {}
  for (const field of FIELDS) {
    const found = mine.map((r) => r.text![field]).find((x): x is string => typeof x === "string" && x.trim() !== "")
    if (found) out[field] = found
  }
  return out
}
/**
 * The product's own approved words for search results (`metadata.cetech_search`, one entry for each
 * language such as `en-GH`). This country's entry is used first, then any other in the same language.
 */
function searchWords(p: Pick<Product, "metadata">, country: string, lang: Language) {
  const all = p.metadata?.cetech_search
  if (!all || typeof all !== "object" || Array.isArray(all)) return {}
  const rows = Object.entries(all).map(([locale, words]) => ({ parts: locale.toLowerCase().split(/[-_]/), words })).filter((r) => r.parts[0] === lang)
  rows.sort((a, b) => Number(b.parts.at(-1) === country) - Number(a.parts.at(-1) === country))
  const first = (field: "title" | "description") => rows.map((r) => r.words?.[field]).find((x): x is string => typeof x === "string" && x.trim() !== "")
  return { title: first("title"), description: first("description") }
}
/** What to call and how to describe a product here. The page and its structured data both use it, so they agree. */
export function productWords(p: Product, country: string, lang: Language) {
  const local = localWords(p, country, lang), search = searchWords(p, country, lang)
  return { title: local.title ?? p.title, description: local.long_description ?? local.short_description ?? p.description, seoTitle: local.seo_title ?? search.title, metaDescription: local.meta_description ?? search.description }
}
export const catalogueLanguage = (shop: Storefront): Language => shop.seo.catalogueLanguage ?? shop.defaultLanguage
/** Whether a country's version in this language is the one the catalogue's main words belong to: written in them, or with no version that is. */
export const isMainVersion = (shop: Storefront, country: string, lang: Language) => lang === catalogueLanguage(shop) || !languagesFor(shop, country).includes(catalogueLanguage(shop))
/** Whether a product's own words exist in a language. A French page with English words is not a French version. */
export function writtenIn(shop: Storefront, p: Pick<Product, "metadata">, country: string, lang: Language) {
  if (isMainVersion(shop, country, lang)) return true
  const w = localWords(p, country, lang)
  return Boolean(w.title && (w.long_description ?? w.short_description))
}
