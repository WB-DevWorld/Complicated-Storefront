/** Lists are kept ready and counted once (src/lib/catalogue.ts). They must say exactly what sorting and counting everything anew says. */
import { afterAll, expect, it, vi } from "vitest"
import { countOfEach, type Entry, facetsOf, factsIn, type Filters, firstOfEach, listFacts, listing, narrowed, products, type Scope, type Sort, sorted } from "@/lib/catalogue"
import { storefrontSchema } from "@/lib/config"
import type { Region } from "@/lib/medusa"

let seed = 5
const pick = (n: number) => (seed = (seed * 48271) % 2147483647) % n, one = <T,>(from: T[]) => from[pick(from.length)]!, some = <T,>(most: number, make: (i: number) => T) => Array.from({ length: pick(most + 1) }, (_, i) => make(i))
const KINDS = ["Power", "Colour", "Size"], BRANDS = ["Red", "red", "Blue"], SORTS: Sort[] = ["relevance", "newest", "price-asc", "price-desc", "name"]
const made = (n: number) => Array.from({ length: n }, (_, i) => ({
  id: `prod_${pick(9)}_${i}`, title: `${one(["drill", "lamp", "tape"])} ${pick(5)}`, thumbnail: pick(3) ? "https://pictures.example/a.webp" : null, created_at: new Date(1.7e12 + pick(20) * 1e6).toISOString(), collection_id: pick(3) ? null : `col_${pick(3)}`,
  categories: some(3, () => ({ id: `cat_${pick(12)}`, name: "Kind" })), metadata: { cetech_brand: pick(4) ? one(BRANDS) : null, cetech_specifications: some(4, () => ({ name: one(KINDS), value: pick(5), unit: pick(2) ? "W" : undefined })) },
  options: [{ id: "o_size", title: "Size" }, { id: "o_shade", title: "Shade" }],
  variants: some(2, (k) => ({ options: [{ option_id: "o_size", value: String(pick(4)) }, { option_id: "o_shade", value: one(["Red", "Blue"]) }], id: `v_${i}_${k}`, title: "One", sku: `S${i}${k}`, metadata: {}, manage_inventory: true, inventory_quantity: pick(3), calculated_price: pick(5) ? { calculated_amount: 1 + pick(30), original_amount: 1 + pick(40), currency_code: "ghs" } : null })),
}))
let goods: ReturnType<typeof made> = []
vi.stubGlobal("fetch", async (address: string) => {
  const q = new URL(address).searchParams, from = Number(q.get("offset") ?? 0), wanted = q.getAll("id[]")
  return new Response(JSON.stringify(wanted.length ? { products: goods.filter((g) => wanted.includes(g.id)) } : { products: goods.slice(from, from + 200), count: goods.length }))
})
vi.stubEnv("MEDUSA_URL", "http://medusa.example"); vi.stubEnv("KEY", "pk_test"); afterAll(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const shop = (id: string) => storefrontSchema.parse({ id, name: "Shop", publicOrigin: "http://shop.example", publicPath: "", hosts: ["shop.example"], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "KEY" }, defaultLanguage: "en", languages: ["en"], brand: { primary: "#111111", accent: "#222222", header: "#333333" } })
const region = { id: "reg", currency_code: "ghs", countries: [{ iso_2: "gh" }] } as Region
const within = (list: Entry[], o: Scope) => list.filter((e) => (!o.categoryIds || e.categories.some((c) => o.categoryIds!.includes(c))) && (!o.collectionId || e.collection === o.collectionId) && (!o.brands || (e.brand !== null && o.brands.includes(e.brand))))

it.each([0, 1, 40, 700])("shows the same lists and counts as looking at all of %i products each time", async (n) => {
  goods = made(n)
  const s = shop(`lists-${n}`), all = await products(s, region)
  expect(all).toHaveLength(n)
  for (let i = 0; i < 250; i++) {
    const cats = () => some(4, () => `cat_${pick(13)}`), scope: Scope = { ...(pick(2) ? { categoryIds: cats() } : {}), ...(pick(6) ? {} : { collectionId: `col_${pick(3)}` }), ...(pick(5) ? {} : { brands: BRANDS.slice(pick(2), 2) }) }
    const filters: Filters = { ...(pick(3) ? {} : { brands: ["Red"] }), ...(pick(3) ? {} : { inStock: true }), ...(pick(5) ? {} : { sale: true }), ...(pick(4) ? {} : { minPrice: pick(20), maxPrice: 20 }), ...(pick(4) ? {} : { specifications: { Power: ["3 W", "3"], Size: pick(2) ? ["2"] : [], ...(pick(2) ? { Shade: ["Red"] } : {}) } }) }
    const sort = one(SORTS), offset = pick(3) * 5, own = within(all, scope), want = sorted(own.flatMap((e) => narrowed(e, filters) ?? []), sort), what = JSON.stringify({ scope, filters, sort, offset })
    const got = await listing(s, region, { ...scope, filters, sort, offset, limit: 8 })
    expect(got.products.map((p) => p.id), what).toEqual(want.slice(offset, offset + 8).map((e) => e.id)); expect(got.count, what).toBe(want.length); expect(got.facets, what).toEqual(facetsOf(own, filters))
    expect(await listFacts(s, region, scope), what).toEqual(factsIn(own))
    const groups = some(5, (k) => ({ id: `g${k}`, categoryIds: cats() })), newest = sorted(all.filter((e) => e.inStock), "newest"), used = new Set<string>()
    expect(await countOfEach(s, region, groups)).toEqual(new Map(groups.map((g) => [g.id, within(all, g).length])))
    const first = await firstOfEach(s, region, groups)
    for (const g of groups) { const e = within(newest, g).find((x) => !used.has(x.id)); if (e) used.add(e.id); expect(first.get(g.id)?.id).toBe(e?.id) }
  }
})
