/**
 * The search over all stores with very many offers, in the built back end with a real Postgres. By hand, never in the
 * checks: pnpm build in backend/, then pnpm test:scale search. It starts its own Postgres on port 5560 and throws it away.
 *   OFFERS=500000 STORES=1000   offers over so many stores
 *   SECONDS=10 AT_ONCE=20       how long many questions are asked side by side, and how many at a time
 * What it said: docs/quality/LOAD-TESTS.md. The offers come in through the same address that a shop's server uses.
 */
import { existsSync } from "node:fs"
import { createRequire } from "node:module"
import { afterAll, beforeAll, expect, it } from "vitest"
import { categories, product } from "./goods.mjs"
import { at, machine, memoryOf, pause, postgres, type Program, program, watch } from "./machine"

const { env } = process, number = (name: string, usual: number) => Number(env[name] ?? usual)
const OFFERS = number("OFFERS", 500_000), STORES = number("STORES", 1000), SECONDS = number("SECONDS", 10), AT_ONCE = number("AT_ONCE", 20), TIMES = 15, PORT = 3460, EACH = Math.ceil(OFFERS / STORES)
const KEY = "test-only-test-only-test-only-test-only", dist = new URL("../../backend/dist/", import.meta.url), pg = createRequire(new URL("../../backend/package.json", import.meta.url))("pg")
type Rows = { rows: Record<string, any>[] }
type Answer = { goods: { store: string; title: string; price: number | null; inStock: boolean; offers: number }[]; count: number; more: boolean; partly: boolean; read?: string }
let base: ReturnType<typeof postgres>, db: { query: (sql: string, values?: unknown[]) => Promise<Rows>; end: () => Promise<void> }, back: Program
const names = Array.from({ length: STORES }, (_, i) => `load-${i}`)

const call = async <T>(what: string, body: object): Promise<T> => {
  const a = await fetch(`http://127.0.0.1:${PORT}/search/${what}`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text()
  if (!a.ok) throw new Error(`${what} was answered ${a.status}: ${text.slice(0, 300)}`)
  return (text ? JSON.parse(text) : null) as T
}
const search = (q: string | undefined, more: object = {}) => call<Answer>("search", { stores: names, country: "gh", currency: "ghs", limit: 24, offset: 0, ...(q === undefined ? {} : { q }), ...more })

/** Offer `n`, as a shop's server hands it over. */
function good(n: number) {
  const p = product(n), v = p.variants[0]!
  return { item: `item-${n}`, handle: `p${n}`, title: p.title, brand: p.metadata.cetech_brand, codes: p.variants.flatMap((x) => [x.sku, x.metadata.erpnext_item]), more: [p.categories[0]!.name, ...p.metadata.cetech_specifications.map((s) => `${s.value} ${s.unit ?? ""}`.trim())], price: v.calculated_price.calculated_amount, from: p.variants.length > 1, inStock: v.inventory_quantity > 0 }
}

beforeAll(async () => {
  if (!existsSync(new URL("search/index.js", dist))) throw new Error("Build the back end first: pnpm build in backend/")
  base = postgres(); db = new pg.Client(base.url); await (db as any).connect(); await db.query("create role load login createrole"); await db.query("create database load owner load"); await db.end()
  const settings = { DATABASE_URL: base.owner, BACKEND_KEY: KEY, SEARCH_SECONDS: "86400", PORT: String(PORT), HOSTNAME: "127.0.0.1" }
  const steps = await program(["backend/dist/migrate.js"], settings); while (!steps.ended()) await pause(50); if (steps.ended() !== "0") throw new Error(steps.log())
  const all = new URL(base.url); all.pathname = "/load"; db = new pg.Client(all.href); await (db as any).connect()
  back = await program(["backend/dist/main.js"], settings, `http://127.0.0.1:${PORT}/health`)
}, 120_000)
afterAll(async () => { await back?.stop(); await db?.end().catch(() => {}); base?.stop() }, 60_000)

it(`takes in ${OFFERS} offers of ${STORES} stores`, async () => {
  const postgres = base.cpu()
  const { seconds, cpu, others, load } = await watch({ "back end": back.pid }, () => Promise.all([0, 1].map(async () => {
    for (;;) {
      const { turns } = await call<{ turns: { store: string; turn: string }[] }>("turn", { stores: names })
      if (!turns.length) return
      for (const { store, turn } of turns) {
        const first = names.indexOf(store) * EACH
        for (let i = 0; i < EACH; i += 200) await call("goods", { store, turn, currency: "ghs", goods: Array.from({ length: Math.min(200, EACH - i) }, (_, k) => good(first + i + k)) })
        await call("done", { store, turn, sold: [{ country: "gh", currency: "ghs" }] })
      }
    }
  })))
  const { n, stores, mb } = (await db.query("select count(*)::int n, count(distinct store)::int stores, (pg_database_size('load') / 1000000)::int mb from search.goods")).rows[0]!
  expect([n, stores]).toEqual([EACH * STORES, STORES])
  // Postgres counts its tables again by itself within about a minute. Until it knows how many stores there are, it answers a common word many times slower.
  await db.query("vacuum analyze")
  console.log(`${machine()}. MEASURED: ${n.toLocaleString("en")} offers of ${stores} stores came in through the back end's own address, two at a time, in ${seconds.toFixed(0)} s: ${Math.round(n / seconds).toLocaleString("en")} a second. Back end ${cpu["back end"]!.toFixed(0)} processor seconds, Postgres ${(base.cpu() - postgres).toFixed(0)}. The database has ${mb} MB. Other work, this test and Postgres: ${others.toFixed(1)} cores, load ${load.toFixed(1)}`)
}, 1_800_000)

/** What people type, from the usual to the hardest. A test product's words are as uneven as real ones: "drill" is in about one of 17 names. */
const QUESTIONS: [string, () => Promise<Answer>][] = [
  ["The most common word of all", () => search("drill")], ["A usual word", () => search(categories[60]!.name.split(" ")[0])], ["Two words", () => search(`${categories[40]!.name.split(" ")[0]} drill`)], ["A product's own code", () => search(`ITEM-${Math.floor(OFFERS / 2)}-0`)],
  ["The beginning of a word, three letters", () => search("hel")], ["A slip in a common word", () => search("helmmet")], ["Words nobody sells", () => search("xylophone zebra")], ["Ten words", () => search("where can i buy strong yellow helmet lamp drill charger ladder shovel kettle")],
  ["Common word, lowest price first, in stock, 100 to 500", () => search("drill", { sort: "price-asc", inStock: true, min: 100, max: 500 })], ["Everything in one store", () => search(undefined, { store: names[7] })], ["Everything in all stores (no page asks this)", () => search(undefined)],
]
const right: Record<string, (a: Answer) => boolean> = {
  "The most common word of all": (a) => a.more && a.goods.every((g) => /drill/i.test(g.title)), "A product's own code": (a) => a.goods[0]?.title === product(Math.floor(OFFERS / 2)).title, "A slip in a common word": (a) => a.goods.length > 0 && a.goods.every((g) => /helmet/i.test(g.title)),
  "Words nobody sells": (a) => a.count === 0, "Everything in one store": (a) => a.count === EACH && a.goods.every((g) => g.store === names[7]), "Everything in all stores (no page asks this)": (a) => a.more,
  "Common word, lowest price first, in stock, 100 to 500": (a) => a.goods.length > 0 && a.goods.every((g, i) => g.inStock && g.price! >= 10_000 && g.price! <= 50_000 && g.price! >= (a.goods[i - 1]?.price ?? 0)),
}

it("answers typical questions, one at a time and many side by side", async () => {
  const lines: string[] = [], middle = new Map<string, number>()
  for (const [what, ask] of QUESTIONS) {
    const a = await ask(), took: number[] = []
    if (right[what]) expect([what, right[what](a)]).toEqual([what, true])
    for (let i = 0; i < TIMES; i++) { const began = performance.now(); await ask(); took.push(performance.now() - began) }
    middle.set(what, at(took, .5))
    // The same question from many people at the same moment.
    const many: number[] = [], until = performance.now() + SECONDS * 200
    await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (performance.now() < until) { const began = performance.now(); expect((await ask()).count).toBe(a.count); many.push(performance.now() - began) } }))
    lines.push(`| ${what} | ${a.more ? "over 1,000" : a.count} | ${at(took, .5).toFixed(0)} (${at(took, 1).toFixed(0)}) | ${at(many, .5).toFixed(0)} / ${at(many, .95).toFixed(0)} |`)
  }
  // Mixed as people ask: mostly usual words, seldom the hardest.
  const mixed: number[] = [], postgres = base.cpu(), usual = Array.from({ length: 150 }, (_, i) => categories[20 + i]!.name.split(" ")[0]!); let n = 0
  const until = performance.now() + SECONDS * 1000
  const { seconds, cpu, others, load } = await watch({ "back end": back.pid }, () => Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (performance.now() < until) { const i = n++, began = performance.now(), a = await search(i % 10 === 0 ? "drill" : i % 10 === 1 ? "helmmet" : i % 3 ? usual[i % 150] : `${usual[i % 150]} ${usual[i % 7]}`); mixed.push(performance.now() - began); expect(a.goods.every((g) => g.store.startsWith("load-"))).toBe(true) }
  })))
  console.log([`${machine()}. ${OFFERS.toLocaleString("en")} offers. MEASURED, in ms through the back end's address:`, "", `| Question | Found | One at a time: middle of ${TIMES} (longest) | The same, ${AT_ONCE} at once: middle / 95% |`, "|---|---|---|---|", ...lines, "",
    `Mixed, ${AT_ONCE} at once for ${SECONDS} s (one in ten the most common word, one in ten a slip): ${(mixed.length / seconds).toFixed(0)} answers a second, middle ${at(mixed, .5).toFixed(0)} ms, 95% ${at(mixed, .95).toFixed(0)} ms. For one answer: Postgres ${((base.cpu() - postgres) / mixed.length * 1000).toFixed(0)} ms of processor time, back end ${(cpu["back end"]! / mixed.length * 1000).toFixed(1)}. Memory of the back end: ${memoryOf(back.pid).most} MB. Other work, this test and Postgres: ${others.toFixed(1)} cores, load ${load.toFixed(1)}`].join("\n"))

  // The plan of the slowest that a page asks: its own words to Postgres are caught on the way and asked once more with "explain".
  const slowest = [...middle].filter(([what]) => !what.includes("no page")).sort((a, b) => b[1] - a[1])[0]![0], caught: [string, unknown[]][] = []
  let turn: Promise<unknown> = Promise.resolve()
  const { Finding } = await import(/* @vite-ignore */ new URL("search/finding.js", dist).href), finding = new Finding({ as: async (_: string, work: (tx: object) => Promise<unknown>) => work({ query: (sql: string, values: unknown[]) => { caught.push([sql, values]); return (turn = turn.then(async () => (await db.query(sql, values)).rows)) } }) })
  const asked = { stores: names, country: "gh", currency: "ghs", limit: 24, offset: 0, sort: "relevance" }
  await finding.search({ ...asked, ...({ "The most common word of all": { q: "drill" }, "The beginning of a word, three letters": { q: "hel" }, "Ten words": { q: "where can i buy strong yellow helmet lamp drill charger ladder shovel kettle" }, "A slip in a common word": { q: "helmmet" }, "Two words": { q: `${categories[40]!.name.split(" ")[0]} drill` } } as Record<string, object>)[slowest] })
  let plan: string[] = [], longest = -1
  for (const [sql, values] of caught) { const lines = (await db.query(`explain (analyze, buffers, costs off) ${sql}`, values)).rows.map((r) => r["QUERY PLAN"] as string), ms = Number(/Execution Time: ([\d.]+)/.exec(lines.at(-1)!)?.[1]); if (ms > longest) { longest = ms; plan = lines } }
  console.log(`The slowest one at a time: ${slowest}. Its longest question to Postgres:\n${plan.filter((l) => /->|CTE|Filter|Cond|Sort Key|Blocks|Time/.test(l)).map((l) => l.slice(0, 160)).join("\n")}`)
}, 1_800_000)
