import type { Language, Storefront } from "@/lib/config"
import { languagesFor } from "@/lib/countries"
import type { Product } from "@/lib/medusa"

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", deg: "°", times: "×" }
/** Catalogue text without its HTML. The result is text, never markup: escape it wherever it goes. */
export function plain(html: string | null | undefined): string {
  return (html ?? "")
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ")
    // A tag inside a sentence joins its words; a block ends them.
    .replace(/<\/?(?:b|strong|i|em|u|a|span|sup|sub)\b[^>]*>/gi, "").replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec?: string, hex?: string, name?: string) => {
      if (name) return NAMED[name.toLowerCase()] ?? all
      const code = dec ? Number(dec) : parseInt(hex!, 16)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
    })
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
/** What to call and how to describe a product here. The page and its structured data both use it, so they agree. */
export function productWords(p: Product, country: string, lang: Language) {
  const local = localWords(p, country, lang)
  return { title: local.title ?? p.title, description: local.long_description ?? local.short_description ?? p.description, seoTitle: local.seo_title, metaDescription: local.meta_description }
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
