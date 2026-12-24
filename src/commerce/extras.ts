import type { Language } from "@/lib/config"
import type { Product, Variant } from "@/lib/medusa"
import { sale } from "@/components/catalogue/offer"
import { localWords } from "@/seo/words"

/**
 * What the PIM can say about a product beside its name, texts and specifications. The other teams
 * send these one by one (docs/plan/REQUESTS-TO-TEAMS.md), so each may be missing, and anything of
 * an unexpected shape is left out.
 */
const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const list = (v: unknown) => (Array.isArray(v) ? v : [])
/** Words by language: `{"en-GH": …}`, the country's own first, then the language, then any country's in that language. */
function spoken(v: unknown, country: string, lang: Language) {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return undefined
  const all = Object.entries(v)
  return (all.find(([k]) => k.toLowerCase() === `${lang}-${country}`) ?? all.find(([k]) => k === lang) ?? all.find(([k]) => k.toLowerCase().startsWith(`${lang}-`)))?.[1] as unknown
}
/** ERPNext's names of a unit that say no more than "one of these". */
const PLAIN = /^(nos?|numbers?|units?|pieces?|pcs?|each|ea)\.?$/i, WITH_OFFSET = /^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:?\d\d)$/
/** Units in customers' words, in French. The English word is the key. */
const UNITS: Record<string, string> = { pair: "paire", set: "jeu", pack: "paquet", box: "boîte", carton: "carton", pallet: "palette", bundle: "lot", bag: "sac", sack: "sac", bucket: "seau", tin: "pot", bottle: "bouteille", tube: "tube", sachet: "sachet", can: "bidon", drum: "fût", cylinder: "bouteille de gaz", sheet: "feuille", length: "longueur", bar: "barre", roll: "rouleau", coil: "couronne", metre: "mètre", "half metre": "demi-mètre", yard: "yard", "square metre": "mètre carré", gram: "gramme", kilogram: "kilogramme", litre: "litre", gallon: "gallon", dozen: "douzaine" }
/** Other ways ERPNext spells some of them. */
const SAME: Record<string, string> = { meter: "metre", m: "metre", "half meter": "half metre", "square meter": "square metre", sqm: "square metre", g: "gram", gm: "gram", kg: "kilogram", liter: "litre", ltr: "litre" }
const inWords = (unit: string, lang: Language) => { const k = unit.toLowerCase().replace(/\s+/g, " "), key = SAME[k] ?? k; return Object.hasOwn(UNITS, key) ? (lang === "fr" ? UNITS[key] : key) : undefined }
/** What one kind of it adds: how it is sold, where that isn't by the piece, and when its lower price ends, only while it is lower. A unit we have no word for is a staff word, so it stays out. */
export function kindOf(v: Variant | undefined, lang: Language, now = Date.now()) {
  const m = v?.metadata ?? {}, unit = word(m.cetech_unit), ends = word(m.cetech_sale_ends), at = ends && WITH_OFFSET.test(ends) ? Date.parse(ends) : NaN
  return {
    unit: unit && !PLAIN.test(unit) && !m.cetech_units_in_pack ? inWords(unit, lang) : undefined,
    saleEnds: sale(v) && at > now ? new Date(at) : undefined,
  }
}
export function extrasOf(p: Product, country: string, lang: Language) {
  const m = p.metadata ?? {}
  return {
    /** The maker's or our own short points. */
    features: list(spoken(m.cetech_key_features, country, lang)).flatMap((x) => word(x) ?? []),
    /** The PIM's codes of what goes with it, in the order to show. */
    needs: list((m.cetech_related as { needs?: unknown } | null | undefined)?.needs).flatMap((x) => word(x) ?? []),
    model: word(m.cetech_model),
    applications: list(m.cetech_applications).flatMap((x) => word(x) ?? []),
    questions: list(m.cetech_questions).flatMap((x: { question?: unknown; answer?: unknown } | null) => { const question = word(x?.question), answer = word(x?.answer); return question && answer ? [{ question, answer }] : [] }),
    /** One or two sentences under the price. */
    summary: word(localWords(p, country, lang).short_description) ?? word(p.subtitle),
  }
}
