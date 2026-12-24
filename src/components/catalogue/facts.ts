import { specificationLines, specificationsOf } from "@/lib/catalogue"
import type { Product, Variant } from "@/lib/medusa"

/** What the PIM sends beside Medusa's own fields. Anything of an unexpected shape is left out, never shown raw. */
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const rows = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [])
const web = (v: unknown) => { const u = word(v); return u?.startsWith("https://") && URL.canParse(u) ? u : undefined }

/** What the choices of a product with one version say, such as its length. There is nothing to choose, so it is a fact. */
function onlyVersion(p: Product) {
  const [v, another] = p.variants ?? []
  if (!v || another) return []
  return (p.options ?? []).flatMap((o) => {
    const value = v.options?.find((x) => x.option_id === o.id)?.value
    // The Bridge calls the choice of a product without choices "Default option".
    return value && o.title !== "Default option" && !isPackChoice(o.title) ? [{ group: "", name: o.title, value }] : []
  })
}

export function specifications(p: Product, t: { yes: string; no: string }) {
  const groups = new Map<string, { name: string; value: string }[]>(), told = specificationLines(p, t)
  for (const { group, name, value } of [...onlyVersion(p).filter((x) => !told.some((y) => y.name === x.name)), ...told]) groups.set(group, [...(groups.get(group) ?? []), { name, value }])
  // The PIM's order of the headings. A group without a number keeps its place after those.
  const order = new Map(specificationsOf(p).flatMap((s) => (typeof s.group_order === "number" ? [[s.group ?? "", s.group_order] as const] : [])))
  return [...groups].map(([group, specs]) => ({ group, specs })).sort((a, b) => (order.get(a.group) ?? 1e9) - (order.get(b.group) ?? 1e9))
}

export type Attachment = { title: string; url: string }
export const attachments = (p: Product, kind: "documents" | "videos"): Attachment[] =>
  rows(p.metadata?.[`cetech_${kind}`]).flatMap((r) => { const url = web(r.url); return url ? [{ url, title: word(r.title) ?? new URL(url).pathname.split("/").pop()! }] : [] })

/** The Commerce Bridge's own name for the choice between one piece and a pack. */
export const isPackChoice = (title: string | null) => title === "Pack size"
/** How many pieces a pack holds. Undefined for a single piece, and for anything that is not a whole number of them. */
export function piecesIn(v: Pick<Variant, "metadata"> | undefined) {
  const n = v?.metadata?.cetech_units_in_pack
  return typeof n === "number" && Number.isInteger(n) && n > 1 ? n : undefined
}
