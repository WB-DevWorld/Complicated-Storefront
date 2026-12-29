import { ownPrices } from "@/auth/trade"
import { isPackChoice, piecesIn } from "@/components/catalogue/facts"
import { mostOf, offered } from "@/components/catalogue/offer"
import { branch, categories, type Entry, numbersOf, products as index, productsById, specificationsOf, specificationValue } from "@/lib/catalogue"
import type { Storefront } from "@/lib/config"
import { code } from "@/lib/find"
import type { Product, Region, Variant } from "@/lib/medusa"
import { quantitySteps } from "@/lib/money"
import { sendTo } from "@/lib/seller"
import type { Job, JobPart, JobUnit } from "@/settings/jobs"
import { cheapest, type Chosen, coverage, type Coverage, holds, type Need, needOf, type Room } from "./job-amounts"

/** So many products are looked at for one part of a job, the shop's own choice and what is in stock first. */
const LOOKED = 40
/** One product, in one colour or finish, with the packs of it that do the job. */
export type Offer = { key: string; p: Product; /** The colour or finish, when there are several. */ kind: string; need: Need; lines: { v: Variant; count: number; cost: number }[]; cost: number; gives: number }
/** `out`: sold, none left. `few`: not enough left. `unknown`: no pack says what it holds. `none`: not sold here. `away`: not sent to this country. `unsized`: we weren't told the size it goes by. */
export type Missing = "out" | "few" | "unknown" | "none" | "away" | "unsized"
export type Row = { part: JobPart; offers: Offer[]; chosen?: Offer; /** The one asked for can't be had now. */ changed: boolean; missing?: Missing; /** Something to look at all the same. */ see?: Product }

/** The kinds of one product that differ only in how much is in them. A red tin and a white one never fill one need. */
export function kindsOf(p: Product, variants: Variant[], unit: JobUnit | "piece"): Map<string, Variant[]> {
  const groups = new Map<string, Variant[]>(), alone = p.variants.length < 2
  for (const v of variants) {
    const said = v.options?.length ? v.options.filter((o) => !isPackChoice(p.options?.find((x) => x.id === o.option_id)?.title ?? null)).map((o) => o.value) : piecesIn(v) ? [] : [v.title]
    const kind = alone ? "" : said.filter((x) => unit === "piece" || holds(x, unit) === undefined).join(", ")
    groups.set(kind, [...(groups.get(kind) ?? []), v])
  }
  return groups
}
/** What is in one pack, from the kind's own words first. Undefined when nobody says. */
export function heldBy(p: Product, v: Variant, unit: JobUnit | "piece", said?: Coverage): number | undefined {
  if (unit === "piece") return piecesIn(v) ?? 1
  if (said?.per === "pack") return said.m2
  const facts = p.variants.length === 1 ? specificationsOf(p).filter((s) => /^net_(amount|volume|weight)$/.test(s.code ?? "")).map(specificationValue) : []
  for (const text of [...(v.options ?? []).map((o) => o.value), v.title, ...facts, p.title]) { const n = holds(text, unit); if (n) return n * (piecesIn(v) ?? 1) }
  return undefined
}
/** How far it goes, by the product's own facts. "So many m² for one pack" says nothing when the packs differ in size. */
export function coverageOf(p: Product): Coverage | undefined {
  const sized = p.variants.length > 1 && p.variants.some((v) => piecesIn(v) || [v.title, ...(v.options ?? []).map((o) => o.value)].some((x) => holds(x, "L") || holds(x, "kg")))
  for (const s of specificationsOf(p)) if (s.code === "coverage" || (!s.code && /^coverage$/i.test(s.name))) { const c = coverage(specificationValue(s)); if (c && !(sized && c.per === "pack")) return c }
  return undefined
}
/** What so many cost, with the prices for many that anybody gets. */
function costOf(v: Variant, currency: string) {
  const one = v.calculated_price!.calculated_amount, steps = quantitySteps(v.prices, currency)
  return (n: number) => n * Math.min(one, steps.find((s) => n >= s.from && (s.to === null || n <= s.to))?.amount ?? one)
}

/** What this shop can offer for one part, best first: the shop's own choice, then the cheapest that does the job. */
export function offersFor(shop: Storefront, country: string, currency: string, job: Job, part: JobPart, room: Room, list: Product[]): Omit<Row, "chosen" | "changed"> {
  if (needOf(job, part.amount, room) === undefined) return { part, offers: [], missing: "unsized" }
  const offers: (Offer & { rank: number })[] = [], here = list.filter((p) => sendTo(shop, country, p) === "yes")
  let few: Product | undefined, unknown: Product | undefined
  for (const p of here) {
    const said = part.amount.by === "area" ? coverageOf(p) : undefined, need = needOf(job, part.amount, room, said)
    if (!need) continue
    const named = part.from.codes.findIndex((c) => [p.external_id, ...p.variants.flatMap(numbersOf)].some((x) => x && code(x) === code(c))), rank = named < 0 ? Infinity : named
    for (const [kind, variants] of kindsOf(p, offered(shop, country, currency, p), need.unit)) {
      const known = variants.flatMap((v) => { const n = heldBy(p, v, need.unit, said); return n ? [{ id: v.id, holds: n, cost: costOf(v, currency), most: mostOf(v) }] : [] })
      if (!known.length) { unknown ??= p; continue }
      const got: Chosen | null = cheapest(known, need.amount)
      if (!got) { few ??= p; continue }
      offers.push({ key: kind ? `${p.handle}|${kind}` : p.handle, p, kind, need, rank, cost: got.cost, gives: got.gives, lines: got.packs.map(({ id, count }) => ({ v: variants.find((v) => v.id === id)!, count, cost: known.find((x) => x.id === id)!.cost(count) })) })
    }
  }
  if (offers.length) return { part, offers: offers.sort((a, b) => (a.rank === b.rank ? a.cost - b.cost || a.key.localeCompare(b.key) : a.rank - b.rank)) }
  const missing: Missing = few ? "few" : unknown ? "unknown" : here.length ? "out" : list.length ? "away" : "none"
  return { part, offers: [], missing, see: few ?? unknown ?? here[0] ?? list[0] }
}

/** Everything the job takes, as this shop sells it today. `use` is the offer asked for, by part. */
export async function jobRows(shop: Storefront, region: Region, country: string, job: Job, room: Room, use: Map<string, string>): Promise<Row[]> {
  const parts = job.parts.filter((p) => needOf(job, p.amount, room) !== 0)
  const [all, tree] = await Promise.all([index(shop, region), parts.some((p) => p.from.categories.length) ? categories(shop) : []])
  const wanted = parts.map(({ from }) => {
    const ids = new Set(from.categories.flatMap((h) => tree.filter((c) => c.handle === h)).flatMap((c) => branch(tree, c.id)))
    const named = (e: Entry) => from.codes.findIndex((c) => e.words.codes.includes(code(c)))
    const inside = (e: Entry) => e.categories.some((c) => ids.has(c)) && from.having.every((h) => e.specifications.some((s) => s.code === h.code && h.values.includes(s.value)))
    const rank = (e: Entry) => { const n = named(e); return n < 0 ? Infinity : n }
    return all.filter((e) => named(e) >= 0 || inside(e)).sort((a, b) => (rank(a) === rank(b) ? 0 : rank(a) - rank(b)) || Number(b.inStock) - Number(a.inStock) || (a.price ?? Infinity) - (b.price ?? Infinity) || 0).slice(0, LOOKED).map((e) => e.id)
  })
  const ids = [...new Set(wanted.flat())]
  const found = new Map((ids.length ? await ownPrices(shop, region, await productsById(shop, region, ids)) : []).map((p) => [p.id, p]))
  return parts.map((part, i) => {
    const row = offersFor(shop, country, region.currency_code, job, part, room, wanted[i]!.flatMap((id) => found.get(id) ?? []))
    const asked = use.get(part.name), own = row.offers.find((o) => o.key === asked)
    return { ...row, chosen: own ?? row.offers[0], changed: Boolean(asked && !own) }
  })
}
