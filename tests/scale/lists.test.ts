/**
 * How long the shop's lists and search take with many products, and how much memory they hold. By hand, never in the
 * checks, because the times are this computer's: pnpm test:scale. Another choice of sizes: SIZES=10000 pnpm test:scale.
 * What it said: docs/architecture/PHONES-SPEED-PICTURES.md.
 *
 * The products are made up, the same ones every time. A pretend Medusa answers inside this process, so the network and
 * Medusa's own work are not in the times.
 */
import { cpus, totalmem } from "node:os"
import { setFlagsFromString } from "node:v8"
import { runInNewContext } from "node:vm"
import { afterAll, expect, it, vi } from "vitest"
import { brandsIn, byCode, countOfEach, type Entry, firstOfEach, inUse, listFacts, listing, products } from "@/lib/catalogue"
import { storefrontSchema } from "@/lib/config"
import { find } from "@/lib/find"
import type { Category, Region } from "@/lib/medusa"

const SIZES = (process.env.SIZES ?? "3800,10000,50000").split(",").map(Number), TIMES = 15
setFlagsFromString("--expose-gc")
const gc = runInNewContext("gc") as () => void
const held = () => { gc(); gc(); return process.memoryUsage().heapUsed / 1e6 }

// ---- Made-up products, as a mixed shop has them ----
const SYLLABLES = "ba co dri fel gan ho ink jor kel lum mer nor ost pra quil ras sol tem ulf ven wex yor zim tra".split(" ")
const word = (n: number) => { let s = ""; for (let i = 0; i < 2 + (n % 2); i++) { s += SYLLABLES[n % SYLLABLES.length]; n = Math.floor(n / SYLLABLES.length) + i + 1 } return s }
const NOUNS = ["drill", "paint", "tape", "pump", "ladder", "helmet", "charger", "lamp", "kettle", "shovel", ...Array.from({ length: 290 }, (_, i) => word(i * 7 + 3))], KINDS = Array.from({ length: 600 }, (_, i) => word(i * 13 + 11))
const FACTS = ["Power", "Weight", "Colour", "Material", "Length", "Voltage", "Works on", "Guarantee"], UNITS = ["W", "kg", undefined, undefined, "cm", "V", undefined, "months"]
const categories: Category[] = Array.from({ length: 200 }, (_, i) => ({ id: `cat_${i}`, name: `${NOUNS[i]} and ${KINDS[i]}`, handle: `c${i}`, parent_category_id: i < 20 ? null : `cat_${i % 20}` }))
function product(n: number) {
  let seed = (n + 1) * 48271 % 2147483647
  const pick = (most: number) => (seed = (seed * 16807) % 2147483647) % most
  const noun = NOUNS[Math.floor((pick(1000) / 1000) ** 2 * NOUNS.length)]!, brand = `${word(pick(300) * 5 + 1)} tools`, name = `${brand} ${KINDS[pick(600)]} ${noun} ${word(pick(4000)).slice(0, 3)}${100 + pick(9000)}`
  const price = 5 + pick(5000)
  return {
    id: `prod_${String(n).padStart(26, "0")}`, title: name, thumbnail: "https://pictures.example/a.webp", external_id: `PIM-${n}`, created_at: new Date(1.7e12 + pick(5e7) * 1000).toISOString(), collection_id: pick(4) ? null : `col_${pick(30)}`, categories: [categories[20 + pick(180)]!],
    metadata: { cetech_brand: brand, cetech_search: { en: { title: `${name} for ${KINDS[pick(600)]}` }, fr: { title: `${noun} ${KINDS[pick(600)]}` } }, cetech_specifications: FACTS.map((f, i) => ({ code: f.toLowerCase(), group: "General", name: f, value: UNITS[i] ? pick(60) * 5 : KINDS[pick(12) + i * 12], unit: UNITS[i] })) },
    options: [{ id: "o_shade", title: "Shade" }, { id: "o_size", title: "Size" }], variants: Array.from({ length: 1 + pick(3) }, (_, i) => ({ options: [{ option_id: "o_shade", value: KINDS[pick(12)] }, { option_id: "o_size", value: `${i + 1} L` }], id: `variant_${n}_${i}`.padEnd(34, "0"), title: `${KINDS[pick(12)]} ${i}`, sku: `SKU${n}${i}`, metadata: { erpnext_item: `ITEM-${n}-${i}` }, manage_inventory: true, allow_backorder: false, inventory_quantity: pick(5) ? 9 : 0, calculated_price: { calculated_amount: price + i, original_amount: pick(8) ? price + i : price + i + 20, currency_code: "ghs" } })),
  }
}

let size = 0, pages = new Map<number, string>(), asked = 0
vi.stubGlobal("fetch", async (address: string) => {
  await new Promise(setImmediate) // as a real answer does, it lets others go first
  const { pathname, searchParams: q } = new URL(address), json = (x: unknown) => new Response(typeof x === "string" ? x : JSON.stringify(x))
  asked++
  if (pathname.endsWith("product-categories")) return json({ product_categories: Number(q.get("offset")) ? [] : categories, count: categories.length })
  if (q.has("q")) return json({ products: [] })
  if (q.has("id[]")) return json({ products: q.getAll("id[]").map((id) => product(Number(id.slice(5)))) })
  return json(pages.get(Number(q.get("offset")))!)
})
vi.stubEnv("MEDUSA_URL", "http://medusa.example"); vi.stubEnv("KEY", "pk_test"); afterAll(() => vi.unstubAllGlobals())
const shop = (n: number) => storefrontSchema.parse({ id: `shop-${n}`, name: "Shop", publicOrigin: "http://shop.example", publicPath: "", hosts: ["shop.example"], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: "KEY" }, defaultLanguage: "en", languages: ["en"], brand: { primary: "#111111", accent: "#222222", header: "#333333" } })
const region = { id: "reg", currency_code: "ghs", countries: [{ iso_2: "gh" }] } as Region

const table: Record<string, Record<string, string>> = {}
const note = (what: string, value: string) => { (table[what] ??= {})[size] = value }
async function time(what: string, work: () => unknown) {
  await work()
  const took: number[] = []
  for (let i = 0; i < TIMES; i++) { const began = performance.now(); await work(); took.push(performance.now() - began) }
  took.sort((a, b) => a - b)
  note(what, `${took[Math.floor(TIMES / 2)]!.toFixed(1)} (${took.at(-1)!.toFixed(1)})`)
}

it.each(SIZES)("lists and search with %i products", { timeout: 600_000 }, async (n) => {
  size = n; asked = 0
  for (let offset = 0; offset < n; offset += 200) pages.set(offset, JSON.stringify({ products: Array.from({ length: Math.min(200, n - offset) }, (_, i) => product(offset + i)), count: n }))
  const s = shop(n), before = held()
  // Somebody else who wants an answer meanwhile: how long is the longest wait?
  let longest = 0, last = performance.now(), ends = false
  const others = (async () => { while (!ends) { await new Promise(setImmediate); const now = performance.now(); longest = Math.max(longest, now - last); last = now } })()
  const began = performance.now(), list: Entry[] = await products(s, region)
  note("Read the list again, without waiting for Medusa: ms", (performance.now() - began).toFixed(0))
  ends = true; await others
  note("… of that, longest time nobody else is answered: ms", longest.toFixed(0)); note("Questions to Medusa for one reading", String(asked))
  expect(list).toHaveLength(n)
  note("Memory the list holds: MB", (held() - before).toFixed(0)); pages = new Map()

  const some = list[Math.floor(n / 2)]!, brand = some.brand!, category = some.categories[0]!, groups = categories.slice(0, 20).map((c) => ({ id: c.id, categoryIds: [c.id, ...categories.filter((x) => x.parent_category_id === c.id).map((x) => x.id)] }))
  const searches = { "one common word": "drill", "three words": `${brand} drill`, "a product's own code": `PIM-${n - 7}`, "a word spelled wrongly": "helmmet", "words nobody sells": "xylophone zebra", "a long question of ten words": "where can i buy strong yellow helmet lamp drill charger ladder shovel kettle" }
  expect(find(list, "drill").list.length).toBeGreaterThan(n / 200); expect(find(list, searches["a product's own code"]).list[0]!.id).toBe(list.find((e) => e.code === `PIM-${n - 7}`)!.id); expect(find(list, "helmmet").list.length).toBeGreaterThan(0)
  for (const [what, q] of Object.entries(searches)) await time(`Search: ${what}`, () => find(list, q))
  const page = { limit: 24, offset: 0 }
  await time("Page of search results (one common word)", () => listing(s, region, { q: "drill", ...page }))
  await time("All products, by name", () => listing(s, region, page))
  await time("All products, by price", () => listing(s, region, { sort: "price-asc", ...page }))
  await time("All products, newest in stock, as on a home page", () => listing(s, region, { sort: "newest", filters: { inStock: true }, ...page }))
  await time("All products, one brand and one detail chosen", () => listing(s, region, { filters: { brands: [brand], specifications: { Colour: some.specifications.filter((x) => x.name === "Colour").map((x) => x.value) } }, ...page }))
  await time("One category, a size and a shade chosen, in stock", () => listing(s, region, { categoryIds: [category], filters: { inStock: true, specifications: { Size: ["1 L", "2 L"], Shade: KINDS.slice(0, 6) } }, ...page }))
  await time("One category, by name", () => listing(s, region, { categoryIds: [category], ...page }))
  await time("Facts about one category", () => listFacts(s, region, { categoryIds: [category] }))
  await time("A picture for each of 20 categories", () => firstOfEach(s, region, groups, true))
  await time("Numbers of 20 categories", () => countOfEach(s, region, groups))
  await time("Categories in use", () => inUse(s, region))
  await time("Brands, once for each reading", () => brandsIn(list, categories))
  await time("Products by six codes", () => byCode(s, region, list.slice(0, 6).map((e) => e.code!), 6))
})
afterAll(() => {
  const sizes = SIZES.map(String)
  console.log([`Node ${process.version}, ${cpus()[0]?.model}, ${cpus().length} cores, ${Math.round(totalmem() / 2 ** 30)} GB`, "Milliseconds: the middle of 15 (the longest)", "", `| | ${sizes.map((n) => Number(n).toLocaleString("en")).join(" | ")} |`, `|---|${sizes.map(() => "---|").join("")}`, ...Object.entries(table).map(([what, by]) => `| ${what} | ${sizes.map((n) => by[n] ?? "").join(" | ")} |`)].join("\n"))
})
