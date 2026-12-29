/**
 * What a good product page is made of, and who fills in each part. It is the owner's list for the
 * product page (GitHub issue 121), asked of one real product at a time. Medusa's answer is only looked at
 * here: what leaves is whether a part is there, never the value, because a product's own notes can
 * hold what a brand paid for it.
 */
import { INNER } from "@/settings/support"

type Doc = Record<string, any>
/** The code people know goods by: ERPNext's number, an outside business's own code, or Medusa's. Never our own id of an outside business's goods, which Medusa has in place of a code. */
export const codeOf = ({ sku, metadata }: { sku?: unknown; metadata?: Doc | null }): string | null => {
  const is = (x: unknown) => (typeof x === "string" && x.trim() ? x.trim() : null), own = is(metadata?.erpnext_item)?.replace(/-WEB$/i, "") ?? is(metadata?.core?.code), medusa = is(sku)
  return own ?? (medusa && !INNER.test(medusa) ? medusa : null)
}
export type State = "there" | "thin" | "missing"
export type Found = { state: State; /** Why it isn't good enough, or how many there are. */ say?: string }
type Fact = { id: string; name: string; group: Group; /** The page looks unfinished without it. */ needed: boolean; /** Where it is written, and by whom. */ from: string; who: string; /** The Commerce Bridge has to send it first, and may not do so yet. */ bridge?: boolean; look: (p: Doc, stock: number | null) => Found }
export const GROUPS = ["Name and words", "Pictures and files", "Facts and figures", "Price and stock", "Finding it"] as const
type Group = (typeof GROUPS)[number]

const word = (v: unknown) => typeof v === "string" && v.trim().length > 0
const list = (v: unknown): any[] => (Array.isArray(v) ? v.filter(Boolean) : [])
const bare = (html: unknown) => (typeof html === "string" ? html.replace(/<[^>]*>/g, " ").replace(/&\w+;/g, " ").replace(/\s+/g, " ").trim() : "")
const has = (yes: boolean): Found => ({ state: yes ? "there" : "missing" })
/** So many, or too few to do the page good. */
const enough = (n: number, good: number, few: string): Found => (n >= good ? { state: "there", say: `${n}` } : n ? { state: "thin", say: `${few} Now ${n}.` } : { state: "missing" })
const specs = (p: Doc) => list(p.metadata?.cetech_specifications).filter((x) => word(x.name) && x.value !== undefined && x.value !== null && x.value !== "")
const coded = (p: Doc, code: string) => specs(p).some((x) => x.code === code)
/** Words by language or place: {"en-GH": ["first", "second"]}. The longest list counts. */
const spoken = (v: unknown) => (v && typeof v === "object" ? Math.max(0, ...Object.values(v).map((x) => list(x).filter(word).length)) : 0)
const variants = (p: Doc) => list(p.variants)
const everyKind = (p: Doc, look: (v: Doc) => boolean): Found => {
  const all = variants(p), good = all.filter(look).length
  return good && good < all.length ? { state: "thin", say: `Only ${good} of its ${all.length} versions have it.` } : has(good > 0)
}
const PIM = "PIM staff", ERP = "ERPNext staff"

export const FACTS: Fact[] = [
  { id: "name", name: "Name", group: "Name and words", needed: true, from: "PIM, title", who: PIM, look: ({ title }) => (!word(title) ? has(false) : title.length > 12 && title === title.toUpperCase() ? { state: "thin", say: "All in capitals. Normal letters read better." } : has(true)) },
  { id: "summary", name: "Two lines under the price", group: "Name and words", needed: true, bridge: true, from: "PIM, short description", who: PIM, look: (p) => has(word(p.subtitle) || list(p.metadata?.cetech_local_texts).some((x) => word(x.text?.short_description))) },
  { id: "features", name: "Key features", group: "Name and words", needed: true, bridge: true, from: "PIM, benefits", who: PIM, look: (p) => enough(spoken(p.metadata?.cetech_key_features), 3, "Four to six short lines fill the page.") },
  { id: "description", name: "Description", group: "Name and words", needed: true, from: "PIM, description", who: PIM, look: (p) => { const n = bare(p.description).length; return n >= 200 ? has(true) : n ? { state: "thin", say: "Very short. Say what it is, what it is for and what to know before buying." } : has(false) } },
  { id: "uses", name: "What it is for", group: "Name and words", needed: false, bridge: true, from: "PIM, applications", who: PIM, look: (p) => has(list(p.metadata?.cetech_applications).some(word)) },
  { id: "questions", name: "Questions and answers", group: "Name and words", needed: false, bridge: true, from: "No system has a place for it yet", who: "Nobody yet", look: (p) => has(list(p.metadata?.cetech_questions).some((x) => word(x.question) && word(x.answer))) },

  { id: "pictures", name: "Pictures", group: "Pictures and files", needed: true, from: "PIM, media", who: PIM, look: (p) => enough(Math.max(list(p.images).length, word(p.thumbnail) ? 1 : 0), 4, "Four to six show it well: the box, the front, the back and in use.") },
  { id: "in_use", name: "A picture of it in use", group: "Pictures and files", needed: false, bridge: true, from: "PIM, media, In-Use Image", who: PIM, look: (p) => has(list(p.metadata?.cetech_pictures).some((x) => x.kind === "in_use_image")) },
  { id: "words", name: "What each picture shows, for people who can't see it", group: "Pictures and files", needed: false, from: "PIM, media", who: PIM, look: (p) => has(Object.values(p.metadata?.cetech_picture_words ?? {}).some(word) || list(p.metadata?.cetech_pictures).some((x) => word(x.alt))) },
  { id: "documents", name: "Manual or data sheet", group: "Pictures and files", needed: false, from: "PIM, media", who: PIM, look: (p) => has(list(p.metadata?.cetech_documents).length > 0) },
  { id: "videos", name: "Video", group: "Pictures and files", needed: false, from: "PIM, media", who: PIM, look: (p) => has(list(p.metadata?.cetech_videos).length > 0) },

  { id: "brand", name: "Brand", group: "Facts and figures", needed: true, from: "PIM, brand", who: PIM, look: (p) => has(word(p.metadata?.cetech_brand)) },
  { id: "specifications", name: "Specifications", group: "Facts and figures", needed: true, bridge: true, from: "PIM, attributes", who: PIM, look: (p) => enough(new Set(specs(p).map((x) => x.name)).size, 4, "Six to eight fill the table.") },
  { id: "model", name: "Model", group: "Facts and figures", needed: false, bridge: true, from: "PIM, manufacturer's model", who: PIM, look: (p) => has(word(p.metadata?.cetech_model)) },
  { id: "warranty", name: "Warranty, and who gives it", group: "Facts and figures", needed: false, bridge: true, from: "PIM, attributes warranty and warranty_by", who: PIM, look: (p) => (coded(p, "warranty") && !coded(p, "warranty_by") ? { state: "thin", say: "It doesn't say who gives the warranty, so the shop doesn't promise one." } : has(coded(p, "warranty"))) },
  { id: "origin", name: "Country it was made in", group: "Facts and figures", needed: false, bridge: true, from: "PIM, attribute country_of_origin", who: PIM, look: (p) => has(coded(p, "country_of_origin")) },
  { id: "weight", name: "Packed weight, for delivery", group: "Facts and figures", needed: false, bridge: true, from: "PIM, logistics", who: PIM, look: (p) => everyKind(p, (v) => Number(v.weight) > 0 || Boolean(v.metadata?.cetech_package)) },

  { id: "price", name: "Price", group: "Price and stock", needed: true, from: "ERPNext, price list", who: ERP, look: (p) => everyKind(p, (v) => list(v.prices).some((x) => Number(x.amount) > 0)) },
  { id: "stock", name: "Stock", group: "Price and stock", needed: true, from: "ERPNext, stock count", who: ERP, look: (_, stock) => (stock === null ? { state: "thin", say: "Not counted." } : stock > 0 ? has(true) : { state: "missing", say: "None left, so nobody can order it." }) },
  { id: "steps", name: "Lower prices for larger quantities", group: "Price and stock", needed: false, bridge: true, from: "ERPNext, pricing rules", who: ERP, look: (p) => has(variants(p).some((v) => list(v.prices).some((x) => Number(x.min_quantity) > 1))) },

  { id: "category", name: "Category", group: "Finding it", needed: true, bridge: true, from: "PIM, category", who: PIM, look: (p) => has(list(p.categories).length > 0) },
  { id: "number", name: "The shop's own number", group: "Finding it", needed: true, from: "ERPNext, item code", who: ERP, look: (p) => everyKind(p, (v) => codeOf(v) !== null) },
  { id: "barcode", name: "Barcode", group: "Finding it", needed: false, bridge: true, from: "ERPNext, barcode", who: ERP, look: (p) => everyKind(p, (v) => word(v.barcode) || word(v.ean) || word(v.upc)) },
  { id: "related", name: "What goes with it", group: "Finding it", needed: false, bridge: true, from: "PIM, relations", who: PIM, look: (p) => has(list(p.metadata?.cetech_related?.needs).some(word)) },
]
/** What Medusa is asked for, for all of the above. */
export const FACT_FIELDS = "subtitle,description,thumbnail,images.url,metadata,categories.id,variants.sku,variants.barcode,variants.ean,variants.upc,variants.weight,variants.metadata"

export const factsOf = (p: Doc, stock: number | null): Record<string, Found> => Object.fromEntries(FACTS.map((f) => [f.id, f.look(p, stock)]))
const needed = FACTS.filter((f) => f.needed)
/** How many of the parts that a page needs are really there. */
export const scoreOf = (facts: Record<string, Found>) => ({ good: needed.filter((f) => facts[f.id]?.state === "there").length, of: needed.length })
/** Who has how many needed parts still to fill in, or to fill in better, the most first. */
export const leftFor = (all: Record<string, Found>[]) => [...new Set(needed.map((f) => f.who))].map((who) => ({ who, left: all.reduce((n, x) => n + needed.filter((f) => f.who === who && x[f.id]?.state !== "there").length, 0) })).sort((a, b) => b.left - a.left)
/** Of many products: for each part how many have it, with what is needed and missing most on top. */
export function sumOf(all: Record<string, Found>[]) {
  return FACTS.map((f) => ({ fact: f, there: all.filter((x) => x[f.id]?.state === "there").length, thin: all.filter((x) => x[f.id]?.state === "thin").length, all: all.length }))
    .sort((a, b) => Number(b.fact.needed) - Number(a.fact.needed) || a.there - b.there || a.thin - b.thin)
}
