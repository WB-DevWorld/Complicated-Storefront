import type { Language } from "@/lib/config"
import type { Product } from "@/lib/medusa"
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
export function extrasOf(p: Product, country: string, lang: Language) {
  const m = p.metadata ?? {}
  return {
    /** The maker's or our own short points. */
    features: list(spoken(m.cetech_key_features, country, lang)).flatMap((x) => word(x) ?? []),
    model: word(m.cetech_model),
    applications: list(m.cetech_applications).flatMap((x) => word(x) ?? []),
    questions: list(m.cetech_questions).flatMap((x: { question?: unknown; answer?: unknown } | null) => { const question = word(x?.question), answer = word(x?.answer); return question && answer ? [{ question, answer }] : [] }),
    /** One or two sentences under the price. */
    summary: word(localWords(p, country, lang).short_description) ?? word(p.subtitle),
  }
}
