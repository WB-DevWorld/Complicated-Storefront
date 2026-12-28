/**
 * How far the shop's own list of products carries: very many in one shop, and very many over all shops. By hand, never
 * in the checks, because the times and the memory are this computer's: pnpm build, then pnpm test:scale products.
 *   SIZES=50000,100000,200000   products in one shop. Above 500,000 give the test more memory: NODE_OPTIONS=--max-old-space-size=8000
 *   SHOPS=1000 EACH=500 HEAP=256   the second test: shops, products in each, and MB for one copy's own objects, as in the image
 * What it said: docs/quality/LOAD-TESTS.md. What each kind of list and search takes: lists.test.ts.
 */
import { setFlagsFromString } from "node:v8"
import { runInNewContext } from "node:vm"
import { afterAll, expect, it, vi } from "vitest"
import { listing, products } from "@/lib/catalogue"
import { storefrontSchema } from "@/lib/config"
import { LISTS, remember } from "@/lib/keep"
import type { Region } from "@/lib/medusa"
import { categories, product } from "./goods.mjs"
import { at, machine, manyShops, memoryOf, pause, watch } from "./machine"

const { env } = process, SIZES = (env.SIZES ?? "50000,100000,200000").split(",").map(Number), SHOPS = Number(env.SHOPS ?? 1000), EACH = Number(env.EACH ?? 500), HEAP = Number(env.HEAP ?? 256), TIMES = 7
setFlagsFromString("--expose-gc")
const gc = runInNewContext("gc") as () => void, held = () => { gc(); gc(); return process.memoryUsage().heapUsed / 1e6 }

// ---- Very many in one shop, in this process ----
let size = 0, making = 0, asked = 0
const pretend = async (address: string) => {
  await new Promise(setImmediate)
  const { pathname, searchParams: q } = new URL(address), from = Number(q.get("offset")), began = performance.now(); asked++
  const body = JSON.stringify(pathname.endsWith("product-categories") ? { product_categories: from ? [] : categories, count: categories.length } : q.has("q") ? { products: [] }
    : q.has("id[]") ? { products: q.getAll("id[]").map((id) => product(Number(id.slice(5)))) } : { products: Array.from({ length: Math.max(0, Math.min(200, size - from)) }, (_, i) => product(from + i)), count: size })
  making += performance.now() - began
  return new Response(body)
}
const region = { id: "reg", currency_code: "ghs", countries: [{ iso_2: "gh" }] } as Region
const middle = async (work: () => unknown) => { await work(); const took: number[] = []; for (let i = 0; i < TIMES; i++) { const began = performance.now(); await work(); took.push(performance.now() - began) } return `${Math.round(at(took, .5))} (${Math.round(at(took, 1))})` }
const table: string[] = []

it.each(SIZES)("keeps, lists and finds %i products in one shop", { timeout: 900_000 }, async (n) => {
  vi.stubGlobal("fetch", pretend); vi.stubEnv("MEDUSA_URL", "http://medusa.example"); vi.stubEnv("KEY", "pk_test")
  const s = storefrontSchema.parse({ id: "big", name: "Shop", publicOrigin: "http://shop.example", publicPath: "", hosts: ["shop.example"], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "KEY" }, defaultLanguage: "en", languages: ["en"], brand: { primary: "#111111", accent: "#222222", header: "#333333" } })
  // The shop keeps its newest 20,000 answers (src/lib/keep.ts), so these make room for the next size.
  for (let i = 0; i < 20_000; i++) await remember(`other ${n} ${i}`, LISTS, async () => i)
  size = n; making = 0; asked = 0
  const before = held(), began = performance.now(), list = await products(s, region), took = performance.now() - began - making
  expect(list).toHaveLength(n); expect(new Set(list.map((e) => e.id)).size).toBe(n)
  const memory = held() - before, questions = asked, page = { limit: 24, offset: 0 }, some = list[Math.floor(n / 2)]!
  const found = await listing(s, region, { q: some.code!, ...page }), one = await listing(s, region, { categoryIds: [some.categories[0]!], ...page })
  expect(found.products[0]!.id).toBe(some.id); expect(one.count).toBe(list.filter((e) => e.categories.includes(some.categories[0]!)).length)
  table.push(`| ${n.toLocaleString("en")} | ${Math.round(memory)} | ${(took / 1000).toFixed(1)} | ${questions} | ${await middle(() => listing(s, region, page))} | ${await middle(() => listing(s, region, { sort: "newest", filters: { inStock: true }, ...page }))} | ${await middle(() => listing(s, region, { categoryIds: [some.categories[0]!], ...page }))} | ${await middle(() => listing(s, region, { q: "drill", ...page }))} | ${await middle(() => listing(s, region, { q: `${some.brand} drill`, ...page }))} | ${Math.round(held() - before)} |`)
  vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
afterAll(() => { if (table.length) console.log([`${machine()}. One shop, in the test's own process, without drawing the page. MEASURED. Times in ms: the middle of ${TIMES} (the longest)`, "", "| Products | Memory the list holds, MB | Reading it, without Medusa's own time: s | Questions to Medusa for that | All products, by name | Newest in stock | One category | Search: one common word | Search: three words | Memory after these, MB |", "|---|---|---|---|---|---|---|---|---|---|", ...table].join("\n")) })

// ---- Very many over all shops, in the built shop ----
it(`opens one shop after the other of ${SHOPS} with ${EACH} products each, in one copy`, { timeout: 1_200_000 }, async () => {
  const on = await manyShops({ shops: SHOPS, each: EACH, heap: HEAP }), [copy] = on.copies, lines: string[] = []
  try {
    const empty = memoryOf(copy!.pid).now
    let opened = 0, second: { status: number; ms: number } | null = null
    const { cpu } = await watch({ shop: copy!.pid }, async () => {
      let ms: number[] = []
      for (; opened < SHOPS; opened++) {
        const a = await on.page(opened, "/products")
        // A full memory breaks the line a moment before the process is gone.
        for (let i = 0; !a.status && !copy!.ended() && i < 50; i++) await pause(100)
        if (copy!.ended()) break
        expect([opened, a.status]).toEqual([opened, 200]); expect(new Set(a.body.match(/Q\d+Z/g))).toEqual(new Set([`Q${opened}Z`]))
        ms.push(a.ms)
        if ([10, 25, 50, 75, 100, 150, 200, 300, 400, 500, 750, 1000].includes(opened + 1)) { lines.push(`| ${opened + 1} | ${((opened + 1) * EACH).toLocaleString("en")} | ${memoryOf(copy!.pid).now} | ${Math.round(at(ms, .5))} / ${Math.round(at(ms, 1))} |`); ms = [] }
      }
      return 0
    }).catch((error) => { if (!copy!.ended()) throw error; return { cpu: { shop: NaN } } })
    if (!copy!.ended()) second = await on.page(0, "/products")
    console.log([`${machine()}. One copy with ${HEAP} MB for its own objects; ${empty} MB of memory before the first visitor. MEASURED:`, "", "| Shops opened so far | Their products | Memory of the copy, MB | First page of a shop, ms: middle / longest |", "|---|---|---|---|", ...lines, "",
      copy!.ended() ? `This copy had room for ${opened} shops, which is ${(opened * EACH).toLocaleString("en")} products` : `All ${opened} shops opened; ${cpu.shop!.toFixed(0)} processor seconds. The first shop again: ${Math.round(second!.ms)} ms`].join("\n"))
    // Full is an answer to the question here. Anything else that ends it is a fault.
    if (copy!.ended()) expect(copy!.log()).toMatch(/out of memory/); else expect(second!.status).toBe(200)
    expect(opened).toBeGreaterThan(0)
  } finally { await on.stop() }
})

// ---- How long a shop's list stays ----
it("counts after how many newer answers a shop's list is read again", { timeout: 300_000 }, async () => {
  vi.stubGlobal("fetch", pretend); vi.stubEnv("MEDUSA_URL", "http://medusa.example"); vi.stubEnv("KEY", "pk_test")
  const s = storefrontSchema.parse({ id: "quiet", name: "Shop", publicOrigin: "http://shop.example", publicPath: "", hosts: ["shop.example"], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "KEY" }, defaultLanguage: "en", languages: ["en"], brand: { primary: "#111111", accent: "#222222", header: "#333333" } })
  size = 1000; await products(s, region)
  asked = 0; await products(s, region); expect(asked).toBe(0)
  let others = 0
  for (; !asked && others < 100_000; others += 1000) { for (let i = 0; i < 1000; i++) await remember(`product|busy|reg|${others + i}`, LISTS, async () => i); await products(s, region) }
  console.log(asked ? `A shop's list was read from Medusa again after ${others.toLocaleString("en")} newer answers. MEASURED` : `A shop's list stayed through ${others.toLocaleString("en")} newer answers. MEASURED`)
  expect(await products(s, region)).toHaveLength(1000)
  vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
