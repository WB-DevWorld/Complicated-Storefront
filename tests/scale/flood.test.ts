/**
 * What customers feel while robots open pages from very many addresses. By hand, never in the checks, because the times
 * are this computer's: pnpm build, then ROBOTS=60 SECONDS=30 pnpm test:scale flood. ROBOTS is pages a second.
 * KINDS=category,list picks what they open. KEEP=yes gives every robot a cookie, the worst case.
 * What it said: docs/runbooks/HOSTING.md, "Too many requests". Never at a real address: a flood there is an attack.
 *
 * 3,800 made-up products, and a pretend Medusa that takes 30 ms. Robots and customers share this computer with the shop.
 */
import { Agent, createServer, request } from "node:http"
import { afterAll, beforeAll, expect, it } from "vitest"
import { APP, BACK, startShop } from "../web/start"

const ROBOTS = Number(process.env.ROBOTS ?? 40), SECONDS = Number(process.env.SECONDS ?? 20), CUSTOMERS = Number(process.env.CUSTOMERS ?? 12), PORT = 4902, N = 3800
const any = (n: number) => Math.floor(Math.random() * n), pause = (ms: number) => new Promise((r) => setTimeout(r, ms)), BASE = "/shop/gh/en"
const KINDS: Record<string, () => string> = {
  category: () => `/categories/c${any(120)}`, product: () => `/products/p${any(N)}`, madeUp: () => `/products/x${any(1e9)}`,
  link: () => `/products/p${any(N)}?add-to-cart=${any(9999)}`, list: () => `/categories/c${any(120)}?sort=price-asc&min=${any(50)}`, search: () => `/search?q=drill+${any(999)}`,
}
const kinds = (process.env.KINDS ?? Object.keys(KINDS).join(",")).split(",").map((name) => KINDS[name]!)

const THINGS = ["drill", "paint", "tape", "pump", "ladder", "helmet", "lamp", "kettle"]
const categories = Array.from({ length: 120 }, (_, i) => ({ id: `cat_${i}`, name: `Category ${i}`, handle: `c${i}`, parent_category_id: i < 15 ? null : `cat_${i % 15}`, rank: i }))
const goods = Array.from({ length: N }, (_, n) => ({
  id: `prod_${n}`, title: `Brand${n % 150} ${THINGS[n % 8]} model ${n}`, handle: `p${n}`, description: "A sturdy product for daily work. ".repeat(20), thumbnail: null, images: [], external_id: `PIM-${n}`,
  created_at: new Date(1.7e12 + n * 1e5).toISOString(), updated_at: "2026-12-24T00:00:00Z", categories: [categories[15 + n % 105]], options: [], metadata: { cetech_brand: `Brand${n % 150}`, company_name: "Seller Ltd" },
  variants: [{ id: `variant_${n + 100}`, title: "One", sku: `SKU${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: n % 7 ? 9 : 0, options: [], metadata: null, calculated_price: { calculated_amount: 10 + n % 900, original_amount: 10 + n % 900, currency_code: "ghs" }, prices: [] }],
}))
/** Answers for the many products, and hands everything else (baskets, "paint") to the usual pretend Medusa. */
const many = createServer((q, r) => {
  const url = new URL(q.url!, "http://x"), asked = url.searchParams, handle = asked.get("handle"), from = Number(asked.get("offset")), to = from + Number(asked.get("limit") ?? 50)
  const say = (body: object) => setTimeout(() => { r.writeHead(200, { "content-type": "application/json" }); r.end(JSON.stringify(body)) }, 30)
  if (url.pathname === "/store/product-categories") return say({ product_categories: categories.slice(from), count: categories.length })
  if (url.pathname === "/store/products" && handle !== "paint" && !asked.has("id[]") && !asked.has("id")) {
    const found = handle ? goods.filter((p) => p.handle === handle) : asked.has("q") ? goods.filter((p) => p.title.toLowerCase().includes(asked.get("q")!.toLowerCase())) : goods
    return say({ products: found.slice(from, to), count: found.length })
  }
  q.pipe(request({ host: "127.0.0.1", port: BACK, method: q.method, path: q.url, headers: q.headers }, (a) => { r.writeHead(a.statusCode!, a.headers); a.pipe(r) }))
})

const agent = new Agent({ keepAlive: true, maxSockets: 4000 })
type Answer = { status: number; ms: number; body: string; cookies: string[] }
/** Straight at the app, as the Worker in front would ask. Status 0: no answer. */
const open = (path: string, ip: string, cookie = "", form?: string) => new Promise<Answer>((done) => {
  const start = performance.now(), end = (status: number, body = "", cookies: string[] = []) => done({ status, ms: performance.now() - start, body, cookies })
  const r = request({ host: "127.0.0.1", port: APP, agent, path, method: form ? "POST" : "GET", headers: { host: "north-host.localhost:3100", "x-edge-key": "test-only-edge-key", "x-client-ip": ip, "user-agent": "Mozilla/5.0", ...(cookie ? { cookie } : {}), ...(form ? { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(form), origin: "http://company.localhost:4000" } : {}) } }, (a) => { let body = ""; a.on("data", (x) => (body += x)); a.on("end", () => end(a.statusCode!, body, a.headers["set-cookie"])) })
  r.setTimeout(30_000, () => r.destroy()); r.on("error", () => end(0)); r.end(form)
})
const address = () => [1 + any(220), any(255), any(255), 1 + any(250)].join(".")
const at = (list: number[], part: number) => Math.round([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0)

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { await new Promise<void>((r) => many.listen(PORT, r)); shop = await startShop({ real: { url: `http://127.0.0.1:${PORT}`, key: "pk_north" }, env: { ADDRESS_FROM: "router", CATALOGUE_SECONDS: "300" } }) }, 60_000)
afterAll(async () => { await shop?.stop(); many.close(); many.closeAllConnections() })

it(`lets ${CUSTOMERS} customers buy while robots open ${ROBOTS} pages a second`, async () => {
  const until = Date.now() + SECONDS * 1000, robots: Record<number, number> = {}, steps: Record<string, number[]> = {}, wrong: string[] = [], health: number[] = []
  let waits = 0
  /** Opens the shop, puts paint in the basket and goes to the checkout, again and again. Waits as the "one moment" page does. */
  async function customer() {
    const ip = address(); await pause(any(1500))
    while (Date.now() < until) {
      const jar = new Map<string, string>()
      const step = async (name: string, path: string, form?: string) => {
        let ms = 0, a!: Answer
        for (let i = 0; i < 6; i++) {
          a = await open(BASE + path, ip, [...jar].map((x) => x.join("=")).join("; "), form); ms += a.ms
          for (const c of a.cookies) { const pair = c.split(";")[0]!, cut = pair.indexOf("="); jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
          if (a.status !== 503) break
          waits++; ms += 4000; await pause(4000)
        }
        (steps[name] ??= []).push(ms); if (![200, 303, 307].includes(a.status)) wrong.push(`${name} ${a.status}`)
        await pause(500 + any(500)); return a
      }
      await step("home", ""); await step("category", `/categories/c${any(120)}`); await step("product", "/products/paint"); await step("add", "/basket/add", "variant=variant_1&quantity=1")
      if (!(await step("basket", "/basket")).body.includes("Paint")) wrong.push("empty basket")
      await step("checkout", "/checkout")
    }
  }
  const all: Promise<unknown>[] = Array.from({ length: CUSTOMERS }, customer), start = Date.now()
  all.push((async () => { while (Date.now() < until) { const a = await open("/healthz", ""); health.push(a.status === 200 ? a.ms : Infinity); await pause(1000) } })())
  for (let sent = 0; Date.now() < until; await pause(10)) for (; sent < (Date.now() - start) / 1000 * ROBOTS; sent++) all.push(open(BASE + kinds[any(kinds.length)]!(), address(), process.env.KEEP ? "sf_north_waited=1" : "").then(({ status }) => { robots[status] = (robots[status] ?? 0) + 1 }))
  await Promise.all(all)
  console.log(`Robots, ${ROBOTS} a second, by answer: ${JSON.stringify(robots)}\nCustomers, ms, middle/slowest twentieth: ${Object.entries(steps).map(([k, l]) => `${k} ${at(l, .5)}/${at(l, .95)}`).join(", ")}\n"One moment" pages they saw: ${waits}. Health check, slowest: ${at(health, 1)} ms`)
  expect(wrong).toEqual([]); expect(Math.max(...health)).toBeLessThan(5000)
}, (SECONDS + 120) * 1000)
