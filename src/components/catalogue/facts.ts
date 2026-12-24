import { specificationsOf, specificationValue } from "@/lib/catalogue"
import type { Product } from "@/lib/medusa"

/** What the PIM sends beside Medusa's own fields. Anything of an unexpected shape is left out, never shown raw. */
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [])
const web = (v: unknown) => { const u = word(v); return u?.startsWith("https://") && URL.canParse(u) ? u : undefined }

export function specifications(p: Product) {
  const groups = new Map<string, { name: string; value: string }[]>()
  for (const s of specificationsOf(p)) { const g = s.group ?? ""; groups.set(g, [...(groups.get(g) ?? []), { name: s.name, value: specificationValue(s) }]) }
  return [...groups].map(([group, specs]) => ({ group, specs }))
}
export const sellerOf = (p: Product) => word(p.metadata?.company_name)

export type Attachment = { title: string; url: string }
export const attachments = (p: Product, kind: "documents" | "videos"): Attachment[] =>
  rows(p.metadata?.[`cetech_${kind}`]).flatMap((r) => { const url = web(r.url); return url ? [{ url, title: word(r.title) ?? new URL(url).pathname.split("/").pop()! }] : [] })
