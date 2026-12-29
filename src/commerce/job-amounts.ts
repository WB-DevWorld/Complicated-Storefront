import type { Job, JobPart, JobUnit, Surface } from "@/settings/jobs"
import { COVERS } from "@/settings/jobs"
import { measures } from "@/lib/sizes"

/**
 * The arithmetic of a job list, without any page, shop or price list in it: from what somebody typed to an area, from
 * an area to an amount, and from an amount to packs. It is an estimate, so nothing here is printed as if it were exact.
 */
type Asked = Record<string, string | undefined>
/** The most a box takes. A larger job deserves a person, and an odd address must not cost the server a second. */
const MOST = { length: 50, width: 50, height: 20, area: 1000, openings: 50 }
export type Box = "length" | "width" | "height" | "area" | "doors" | "windows" | "coats"
/** `empty`: needed and missing. `number`: not one we can use. `openings`: more doors and windows than wall. */
export type Fault = "empty" | "number" | "openings"
export type Room = { walls?: number; ceiling?: number; floor?: number; doors: number; windows: number; coats: number; /** The area was typed, so the measures of the walls were not used. */ typed: boolean }

/** "4", "4.5", "4,5" and "4.5 m". Undefined when empty, null when it can't be a size. */
export function size(text: string | undefined, most: number): number | null | undefined {
  const said = text?.trim()
  if (!said) return undefined
  // "1,200" is 1.2 to some people and 1200 to others, so we ask again instead of guessing.
  if (/^\d{1,3},\d{3}\b/.test(said)) return null
  const [, n] = /^(\d{1,4}(?:[.,]\d{1,3})?)\s*(?:m|m²|m2)?$/i.exec(said) ?? []
  const value = Number(n?.replace(",", "."))
  return n && value >= 0.1 && value <= most ? value : null
}
function count(text: string | undefined, usual: number, least: number, most: number): number | null {
  const said = text?.trim()
  if (!said) return usual
  return /^\d{1,3}$/.test(said) && Number(said) >= least && Number(said) <= most ? Number(said) : null
}

/** What somebody typed, as areas. `asked` is false on a first visit. */
export function readRoom(job: Pick<Job, "asks" | "coats" | "assume">, s: Asked): { asked: boolean; room?: Room; faults: Partial<Record<Box, Fault>> } {
  const has = (x: Job["asks"][number]) => job.asks.includes(x), faults: Partial<Record<Box, Fault>> = {}
  if (!["length", "width", "height", "area"].some((k) => s[k]?.trim())) return { asked: Object.keys(s).includes("length"), faults: Object.keys(s).includes("length") ? { length: "empty" } : {} }
  const walls = has("walls"), withCeiling = has("ceiling") && s.ceiling === "1"
  const take = (box: "length" | "width" | "height" | "area", needed: boolean) => {
    const n = size(s[box], MOST[box])
    if (n === null) faults[box] = "number"
    else if (n === undefined && needed) faults[box] = "empty"
    return n ?? undefined
  }
  const area = take("area", false), byArea = Boolean(s.area?.trim())
  const length = take("length", !byArea || withCeiling), width = take("width", !byArea || withCeiling), height = walls ? take("height", !byArea) : undefined
  const some = (box: "doors" | "windows") => { const n = has("openings") && walls ? count(s[box], 0, 0, MOST.openings) : 0; if (n === null) faults[box] = "number"; return n ?? 0 }
  const doors = some("doors"), windows = some("windows")
  const coats = has("coats") ? count(s.coats, job.coats.usual, 1, job.coats.most) : 1
  if (coats === null) faults.coats = "number"
  if (Object.keys(faults).length) return { asked: true, faults }
  const flat = length && width ? length * width : undefined
  const whole = !walls ? undefined : area ?? 2 * (length! + width!) * height!
  const left = whole === undefined ? undefined : whole - doors * job.assume.door - windows * job.assume.window
  if (left !== undefined && left <= 0) return { asked: true, faults: { [doors ? "doors" : "windows"]: "openings" } }
  return { asked: true, faults, room: { walls: left, ceiling: withCeiling ? flat : undefined, floor: walls ? flat : area ?? flat, doors, windows, coats: coats!, typed: area !== undefined } }
}

/** The m² a part is counted by. Zero: this job has none, such as a ceiling nobody paints. Undefined: we weren't told. */
export function areaOf(room: Room, of: Surface): number | undefined {
  if (of === "floor") return room.floor
  if (of === "ceiling") return room.ceiling ?? 0
  return room.walls === undefined ? undefined : room.walls + (of === "both" ? room.ceiling ?? 0 : 0)
}

const L = "l|lt|ltr|lit(?:er|re)s?", KG = "kgs?|kilos?|kilograms?", PACK = "packs?|box(?:es)?|cartons?|paquets?|bo[iî]tes?"
const COVERAGE = new RegExp(`(\\d+(?:[.,]\\d+)?)(?:\\s*(?:-|–|to|à)\\s*(\\d+(?:[.,]\\d+)?))?\\s*(?:m²|m2|sqm|sq\\.? ?m|square met(?:er|re)s?)\\s*(?:per|par|/|for|pour)\\s*(?:one |each |a |un )?(?:(${L})|(${KG})|(${PACK}))(?![a-z])`, "i")
export type Coverage = { m2: number; per: JobUnit | "pack" }
/** "12 m² per l", as the PIM writes it. Of a range such as "10-12" the lower end counts, because running short costs more than a rest. */
export function coverage(text: string): Coverage | undefined {
  const [, a, b, l, kg] = COVERAGE.exec(text) ?? []
  if (!a) return undefined
  const m2 = Math.min(...[a, b].flatMap((x) => (x ? [Number(x.replace(",", "."))] : [])))
  return m2 >= 0.05 && m2 <= 200 ? { m2, per: l ? "L" : kg ? "kg" : "pack" } : undefined
}

/** One unit in others. A gallon is the smaller, American one: with the larger, a customer could run short. */
const HOLDS: Record<string, [JobUnit, number]> = { L: ["L", 1], ml: ["L", 0.001], gallon: ["L", 3.785], kg: ["kg", 1], g: ["kg", 0.001] }
/** The litres or kilos a text names: "20 Litres" is 20. Undefined when it names none, or more than one. */
export function holds(text: string, unit: JobUnit): number | undefined {
  const all = new Set(measures(text).flatMap((m) => { const [n, u = ""] = m.split(" "), [to, factor] = HOLDS[u] ?? []; return to === unit ? [Number(n) * factor!] : [] }))
  return all.size === 1 ? [...all][0] : undefined
}

export type Need = { amount: number; unit: JobUnit | "piece"; /** m² without the spare, and coats, for the sentence that explains it. */ area?: number; coats?: number; covers?: number; /** Where `covers` is from. */ by?: "product" | "assumed" }
const tenth = (n: number) => Math.max(0.1, Math.round(n * 10) / 10)
/** How much of it the job takes. Zero: none. Undefined: a size is missing. */
export function needOf(job: Pick<Job, "assume">, amount: JobPart["amount"], room: Room, said?: Coverage): Need | 0 | undefined {
  if (amount.by === "pieces") {
    if (!amount.every) return amount.of === "ceiling" && !room.ceiling ? 0 : { amount: amount.count, unit: "piece" }
    const area = areaOf(room, amount.of)
    return area ? { amount: Math.ceil(area / amount.every - 1e-9) * amount.count, unit: "piece" } : area as 0 | undefined
  }
  const area = areaOf(room, amount.of)
  if (!area) return area as 0 | undefined
  const coats = amount.coats ?? room.coats, whole = area * coats * (1 + job.assume.spare / 100)
  // Goods that say what one pack covers are counted in m², whatever they are sold by.
  if (said?.per === "pack") return { amount: tenth(whole), unit: "m²", area, coats, covers: said.m2, by: "product" }
  const own = said?.per === amount.unit ? said.m2 : undefined, covers = own ?? amount.covers ?? (amount.unit === "L" ? COVERS : 1)
  return { amount: tenth(whole / covers), unit: amount.unit, area, coats, covers, by: own ? "product" : "assumed" }
}

export type Pack = { id: string; holds: number; /** What so many of them cost together. */ cost: (n: number) => number; /** So many are in stock. */ most: number }
export type Chosen = { packs: { id: string; count: number }[]; cost: number; gives: number }
/** A need is cut into so many steps at most, so that a large hall takes no longer than a room. */
const STEPS = 2000
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
/**
 * The cheapest set of packs that holds at least the need. Of two that cost the same, the one with less left over, then
 * the one with fewer packs. Null when the shop doesn't have enough. For a need of more than 2,000 of the smallest common
 * measure the sizes are rounded down a little: never too little, and at worst not quite the cheapest.
 */
export function cheapest(all: Pack[], need: number): Chosen | null {
  const packs = all.filter((p) => Number.isFinite(p.holds) && p.holds >= 0.001 && p.most >= 1 && Number.isFinite(p.cost(1)))
  if (!(need > 0) || !Number.isFinite(need) || packs.reduce((n, p) => n + p.holds * p.most, 0) < need - 1e-6) return null
  const goal = Math.ceil(need * 1000 - 1e-6), sizes = packs.map((p) => Math.floor(p.holds * 1000 + 1e-6)), common = sizes.reduce(gcd)
  const step = Math.max(common, Math.ceil(goal / STEPS)), end = Math.ceil(goal / step)
  type At = { cost: number; gives: number; count: number; took: number[] }
  const better = (a: At, b: At | undefined) => !b || a.cost < b.cost - 1e-9 || (a.cost < b.cost + 1e-9 && (a.gives < b.gives || (a.gives === b.gives && a.count < b.count)))
  let best: (At | undefined)[] = [{ cost: 0, gives: 0, count: 0, took: [] }]
  packs.forEach((p, i) => {
    const room = Math.floor(sizes[i]! / step), next: (At | undefined)[] = best.map((x) => x && { ...x })
    if (!room) return
    const costs = Array.from({ length: Math.min(p.most, Math.ceil(end / room)) + 1 }, (_, n) => (n ? p.cost(n) : 0))
    best.forEach((from, at) => {
      if (!from || at >= end) return
      for (let n = 1; n < costs.length; n++) {
        const to = Math.min(end, at + n * room), then = next[to], cost = from.cost + costs[n]!, gives = from.gives + n * sizes[i]!
        if (then && cost > then.cost + 1e-9) { if (to === end) break; continue }
        if (better({ cost, gives, count: from.count + n, took: [] }, then)) { const took = [...from.took]; took[i] = n; next[to] = { cost, gives, count: from.count + n, took } }
        if (to === end) break
      }
    })
    best = next
  })
  const won = best[end]
  if (won) return { packs: packs.flatMap((p, i) => (won.took[i] ? [{ id: p.id, count: won.took[i]! }] : [])), cost: won.cost, gives: won.gives / 1000 }
  // Rounding left just too little, or the packs are tiny beside the need: the largest first.
  const taken: Chosen = { packs: [], cost: 0, gives: 0 }
  for (const p of [...packs].sort((a, b) => b.holds - a.holds)) {
    const n = Math.min(p.most, Math.ceil((need - taken.gives) / p.holds - 1e-9))
    if (n > 0) { taken.packs.push({ id: p.id, count: n }); taken.cost += p.cost(n); taken.gives += n * p.holds }
  }
  return taken
}

/** As much as anybody can know: whole numbers from ten on, halves below, always upwards. */
export const roughly = (n: number) => (n >= 10 ? Math.ceil(n - 1e-6) : Math.ceil(n * 2 - 1e-6) / 2)
