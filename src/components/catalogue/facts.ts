import type { Language } from "@/lib/config"
import type { Product } from "@/lib/medusa"

/** What the PIM sends beside Medusa's own fields. Anything of an unexpected shape is left out, never shown raw. */
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" && Number.isFinite(v) ? String(v) : undefined)
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [])
/** The PIM puts its owner's name in front of its fields (<owner>_brand). The code names no owner, so it goes by the ending. */
const field = (p: Product, name: string) => Object.entries(p.metadata ?? {}).find(([key]) => /^[a-z0-9]+$/.test(key.slice(0, -name.length - 1)) && key.endsWith(`_${name}`))?.[1]
const web = (v: unknown) => { const u = word(v); return u?.startsWith("https://") ? u : undefined }

export type Spec = { name: string; value: string }
export function specifications(p: Product): { group: string; specs: Spec[] }[] {
  const groups = new Map<string, Spec[]>()
  for (const r of rows(field(p, "specifications"))) {
    const name = word(r.name), value = word(r.value), unit = word(r.unit), group = word(r.group) ?? ""
    if (name && value) groups.set(group, [...(groups.get(group) ?? []), { name, value: unit ? `${value} ${unit}` : value }])
  }
  return [...groups].map(([group, specs]) => ({ group, specs }))
}
export const brandOf = (p: Product) => word(field(p, "brand"))
export const sellerOf = (p: Product) => word(p.metadata?.company_name)

export type Attachment = { title: string; url: string }
export const attachments = (p: Product, kind: "documents" | "videos"): Attachment[] =>
  rows(field(p, kind)).flatMap((r) => { const url = web(r.url); return url ? [{ url, title: word(r.title) ?? new URL(url).pathname.split("/").pop()! }] : [] })

/**
 * The product's words for this country. The PIM may approve other words for a place or for this shop
 * alone (Bridge docs/MEDUSA.md, "Words for the customer's place"). Each box is filled on its own, and
 * only in the customer's language. We know the country and not the city, so city rows are passed over.
 */
export function wordsFor(p: Product, country: string, lang: Language) {
  const here = rows(field(p, "local_texts")).filter((r) => r.locale === lang)
  const order = [
    ...here.filter((r) => r.kind === "country" && String(r.country).toLowerCase() === country).sort((a, b) => Number(b.only_here === true) - Number(a.only_here === true)),
    ...here.filter((r) => r.kind === "everywhere"),
  ]
  const find = (key: string) => { for (const r of order) { const v = word((r.text as Record<string, unknown> | null | undefined)?.[key]); if (v) return v } }
  return { title: find("title") ?? p.title, summary: find("short_description"), description: find("long_description") ?? p.description ?? undefined }
}
