import type { Filters, Sort } from "@/lib/catalogue"
import { one } from "@/lib/page"

export const SORTS: Sort[] = ["relevance", "newest", "price-asc", "price-desc", "name"]
export type Query = { q?: string; sort?: Sort; page: number; /** How many on a page, when it isn't the usual number. */ show?: number; brands: string[]; inStock: boolean; /** Only what costs less than before. */ sale?: boolean; min?: number; max?: number; specs: Record<string, string[]> }
export const SHOW = [12, 24, 48] as const
export const PER_PAGE = 24
type Raw = Record<string, string | string[] | undefined>

const SPEC = "s."
const many = (v: string | string[] | undefined) => [...new Set((Array.isArray(v) ? v : v ? [v] : []).map((x) => x.trim().slice(0, 100)).filter(Boolean))].slice(0, 30)
const amount = (v: string | string[] | undefined) => { const n = Number(one(v) || NaN); return Number.isFinite(n) && n >= 0 ? n : undefined }

/** Reads a list's address. Anything odd in it is ignored: people edit and share addresses. */
export function readQuery(raw: Raw): Query {
  const specs = Object.entries(raw).filter(([k]) => k.startsWith(SPEC) && k.length > SPEC.length).slice(0, 12).map(([k, v]) => [k.slice(SPEC.length), many(v)] as const).filter(([, v]) => v.length)
  const page = Number(one(raw.page))
  return {
    q: one(raw.q)?.trim().slice(0, 100) || undefined,
    sort: SORTS.find((s) => s === one(raw.sort)),
    page: Number.isInteger(page) && page > 1 ? Math.min(page, 10_000) : 1,
    show: SHOW.find((n) => String(n) === one(raw.show) && n !== PER_PAGE),
    brands: many(raw.brand), inStock: one(raw.stock) === "1", sale: one(raw.sale) === "1", min: amount(raw.min), max: amount(raw.max),
    specs: Object.fromEntries(specs),
  }
}
/** Writes it back, always in the same order, so that one list has one address. */
export function writeQuery(q: Query): string {
  const u = new URLSearchParams()
  if (q.q) u.set("q", q.q)
  if (q.sort) u.set("sort", q.sort)
  for (const b of [...q.brands].sort()) u.append("brand", b)
  if (q.inStock) u.set("stock", "1")
  if (q.sale) u.set("sale", "1")
  if (q.min !== undefined) u.set("min", String(q.min))
  if (q.max !== undefined) u.set("max", String(q.max))
  for (const name of Object.keys(q.specs).sort()) for (const v of [...q.specs[name]!].sort()) u.append(SPEC + name, v)
  if (q.show) u.set("show", String(q.show))
  if (q.page > 1) u.set("page", String(q.page))
  const s = u.toString()
  return s && `?${s}`
}
export const specField = (name: string) => SPEC + name
export const isNarrowed = (q: Query) => q.brands.length > 0 || q.inStock || q.sale || q.min !== undefined || q.max !== undefined || Object.keys(q.specs).length > 0
export const asFilters = (q: Query): Filters => ({ brands: q.brands, inStock: q.inStock, sale: q.sale, minPrice: q.min, maxPrice: q.max, specifications: q.specs })
/** Whether this view is anything other than the plain list. */
export const isFiltered = (q: Query) => q.sort !== undefined || q.show !== undefined || isNarrowed(q)
export const cleared = (q: Query): Query => ({ q: q.q, sort: q.sort, show: q.show, page: 1, brands: [], inStock: false, sale: false, specs: {} })

/** Every filter in use, each with the list that remains when it is taken off. */
export function inUse(q: Query): { kind: "brand" | "stock" | "sale" | "min" | "max" | "spec"; name?: string; value: string; without: Query }[] {
  const base = { ...q, page: 1 }
  return [
    ...q.brands.map((b) => ({ kind: "brand" as const, value: b, without: { ...base, brands: q.brands.filter((x) => x !== b) } })),
    ...(q.inStock ? [{ kind: "stock" as const, value: "", without: { ...base, inStock: false } }] : []),
    ...(q.sale ? [{ kind: "sale" as const, value: "", without: { ...base, sale: false } }] : []),
    ...(q.min !== undefined ? [{ kind: "min" as const, value: String(q.min), without: { ...base, min: undefined } }] : []),
    ...(q.max !== undefined ? [{ kind: "max" as const, value: String(q.max), without: { ...base, max: undefined } }] : []),
    ...Object.entries(q.specs).flatMap(([name, values]) => values.map((v) => {
      const left = values.filter((x) => x !== v)
      const { [name]: _, ...rest } = q.specs
      return { kind: "spec" as const, name, value: v, without: { ...base, specs: left.length ? { ...rest, [name]: left } : rest } }
    })),
  ]
}
/** Page numbers to offer: the ends, and those around the present one. Null is a gap. */
export function pageNumbers(page: number, last: number): (number | null)[] {
  const keep = [...new Set([1, page - 1, page, page + 1, last])].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b)
  return keep.flatMap((n, i) => (i && n - keep[i - 1]! > 1 ? (n - keep[i - 1]! === 2 ? [n - 1, n] : [null, n]) : [n]))
}
