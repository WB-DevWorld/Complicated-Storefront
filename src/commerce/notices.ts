import { inWords, specificationsOf, specificationValue } from "@/lib/catalogue"
import { NEW_WORDS } from "@/lib/condition"
import type { Product } from "@/lib/medusa"

/**
 * What could spoil the purchase, and so stands before the button and in the basket: what isn't in the box, a danger,
 * an item's faults, who may not use it. All teams agreed (issue 124, D7 and D12) that this one table decides it for every design,
 * and that a design shows them all and cuts none.
 *
 * Each code of the PIM has the values that are no notice. The PIM sends its choices in the words of the shop's first
 * language, so French stands here too. A value that nobody put here is shown: too loud for a while, never silent.
 */
const NO = ["no", "non", "false"], NONE = ["none", "none found", "nothing", "aucun", "aucune", "rien"]
const NOTICES: Record<string, string[]> = {
  condition: NEW_WORDS, condition_grade: [], known_faults: [...NONE, ...NO], parts_changed: [...NONE, ...NO],
  not_in_the_box: [...NONE, ...NO], battery_included: ["yes", "oui", "true", "needs none", "sans pile"], assembly: NO, custom_made: NO,
  hazards: NONE, safety_words: NONE, protective_gear: [...NONE, "nothing special", "rien de spécial"], small_parts: NO, age_limit: [], age_from_months: ["0"], prescription: NO,
  drinking_water: ["yes", "oui", "true"], food_safe: ["yes", "oui", "true"], sterile: ["yes", "oui"],
  allergens: NONE, network_lock: ["open to every network", "tous opérateurs"], account_lock: NO, region_lock: NONE, refund_rule: [], duty_paid: ["paid", "bought in this country"],
}
/** Details the PIM keeps with safety that are ordinary facts: a number, a class, a mark of quality. */
const ORDINARY = ["refrigerant", "regulator", "regulator_number", "standards_mark", "protection_class", "fire_class", "device_class", "un_number"]
/** The PIM's group for safety: its code once the Bridge sends one, and until then its name. */
const SAFETY = ["safety", "safety and rules"]
/** The order on the page: first what can hurt somebody, then what is wrong with this piece, then what is useful to know. */
const FIRST = ["hazards", "safety_words", "age_limit", "prescription", "small_parts", "age_from_months", "allergens", "protective_gear", "known_faults", "condition", "condition_grade", "parts_changed"]

export type HeedNotice = { code: string; name: string; value: string }
export function noticesOf(p: Pick<Product, "metadata">, t: { yes: string; no: string }): HeedNotice[] {
  const found = new Map<string, HeedNotice & { values: string[] }>()
  for (const s of specificationsOf(p)) {
    const code = s.code ?? "", quiet = Object.hasOwn(NOTICES, code) ? NOTICES[code]! : null
    const unsorted = !quiet && !ORDINARY.includes(code) && [s.group_code, s.group].some((g) => typeof g === "string" && SAFETY.includes(g.trim().toLowerCase()))
    if (!quiet && !unsorted) continue
    const value = specificationValue(s).trim()
    if (quiet?.includes(value.toLowerCase().replace(/\.$/, ""))) continue
    const key = code || s.name, line = found.get(key) ?? { code: key, name: s.name, value: "", values: [] }, said = inWords(value, t)
    if (!line.values.includes(said)) line.values.push(said)
    found.set(key, line)
  }
  const place = (code: string) => { const n = FIRST.indexOf(code); return n < 0 ? FIRST.length : n }
  return [...found.values()].map(({ code, name, values }) => ({ code, name, value: values.join(", ") })).sort((a, b) => place(a.code) - place(b.code))
}
