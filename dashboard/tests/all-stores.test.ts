// The search over all stores, the whole way: the built shop reads three stores from pretend Medusas, the dashboard hands
// their goods to the built back end, and a visitor searches, compares and finds the way to the store that sells it.
import { type ChildProcess, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { chromium } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { medusa } from "../../tests/web/medusa.mjs"
import { KEY, ORIGIN, PORT, startDashboard } from "./start"

const SHOP = PORT + 6000, dir = mkdtempSync(join(tmpdir(), "all-stores-"))
const [, south] = JSON.parse(readFileSync("../config/test.json", "utf8"))
const store = (id: string, access: object | undefined, more: object = {}) => ({ ...south, id, name: `${id[0]!.toUpperCase()}${id.slice(1)} House`, publicOrigin: `http://${id}.localhost:${SHOP}`, publicPath: "", hosts: [`${id}.localhost:${SHOP}`], access, ...more })
const all = { found: true, showsOthers: true, sharedSignIn: false }
const stores = [store("amber", all, { search: { synonyms: [["spanner", "wrench"]] } }), store("birch", all, { brand: { ...south.brand, design: "market" } }), store("cedar", { ...all, found: false }), store("dune", undefined)]
const settings: Record<string, string> = { BACKEND_PARTS: "service", SEARCH_SECONDS: "1", IMPORT_FILE: join(dir, "shops.json") }
let board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, backs: ReturnType<typeof medusa>[], log = ""

const until = async (what: () => Promise<boolean>) => { for (let i = 0; i < 150; i++) { if (await what()) return; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never came: ${what}\n${log}`) }
const visit = (id: string, path: string) => new Promise<{ status: number; body: string }>((done, fail) => {
  request({ host: "127.0.0.1", port: SHOP, path, headers: { host: `${id}.localhost:${SHOP}`, "user-agent": "storefront-test" } }, (r) => { let body = ""; r.on("data", (x) => (body += x)); r.on("end", () => done({ status: r.statusCode!, body: body.replace(/<script[\s\S]*?<\/script>/g, "").replaceAll("<!-- -->", "") })) }).on("error", fail).end()
})
const search = async (id: string, q: string, more = "") => (await visit(id, `/gh/en/shops/search?q=${encodeURIComponent(q)}${more}`)).body
/** The results: where each leads. */
const ways = (body: string) => [...body.matchAll(/<li class="card"><a href="([^"]+)"/g)].map((m) => m[1]!)
const at = (id: string, tail: string) => `http://${id}.localhost:${SHOP}/gh/en/products/${tail}`
const thing = (id: string, title: string, price: number, more: object = {}) => ({ id, title, handle: id, description: null, thumbnail: null, images: [], metadata: null, created_at: "2026-01-01T00:00:00Z", categories: [], variants: [{ id: `variant_${id}`, title: "One", sku: `SKU-${id}`, manage_inventory: false, allow_backorder: false, calculated_price: { calculated_amount: price, currency_code: "ghs" }, prices: [] }], ...more })

/** Makes birch a store with several sellers, and lets another business sell there. Returns its place. */
function market() {
  const sql = (line: string) => board.back!.sql(`set search_path = registry; ${line}`).at(-1)!, ids = (kind: string) => `'${kind}_' || gen_random_uuid()`
  sql("select registry.store_of(x) from unnest(array['amber', 'birch']) x; update stores set status = 'open'; update stores set kind = 'marketplace' where key = 'birch'; update places set name = 'Birch House', handle = 'birch' where store = (select id from stores where key = 'birch')")
  const business = (name: string) => sql(`insert into businesses (id, name, country) values (${ids("biz")}, '${name}', 'GH') returning id`)
  const place = (of: string, name: string, handle: string) => sql(`insert into places (id, store, business, host, name, handle, joined_at) select ${ids("plc")}, id, '${of}', business, '${name}', '${handle}', '2026-03-05' from stores where key = 'birch' returning id`)
  const lights = business("Lights"); sql(`insert into names (system, kind, theirs, business) values ('erpnext', 'company', 'Lights Ltd', '${lights}')`); place(lights, "Lights", "lights")
  return place(business("Esi Trading"), "Esi Trading", "esi-trading")
}

/** With PICTURES=folder: the pages as people see them. */
async function pictures(folder: string) {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" })
  for (const [size, width] of [["wide", 1280], ["phone", 390]] as const) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    for (const [id, name, path] of [["amber", "search", "shops/search?q=ladder+lamp+paint"], ["birch", "search", "shops/search?q=ladder+lamp+paint"], ["amber", "offers", "shops/offers?shop=birch&product=paint"], ["birch", "offers", "shops/offers?shop=birch&product=paint"], ["birch", "seller", "sellers/esi-trading"], ["birch", "sold-by", "products/basket"]] as const) { await page.goto(`http://${id}.localhost:${SHOP}/gh/en/${path}`); await page.screenshot({ path: join(folder, `${id}-${name}-${size}.png`), fullPage: true }) }
  }
  await browser.close()
}

async function starts() {
  shop = spawn("node", ["../.next/standalone/server.js"], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: settings.IMPORT_FILE,
    MEDUSA_URL: "http://127.0.0.1:9", ...Object.fromEntries(stores.map((s, i) => [`${s.id.toUpperCase()}_URL`, `http://127.0.0.1:${PORT + 7000 + i * 10}`])), SOUTH_KEY: "pk_south", SESSION_SECRET: "test-only", CATALOGUE_SECONDS: "0", TMPDIR: dir, SETTINGS_URL: `http://127.0.0.1:${PORT}`, SETTINGS_KEY: KEY } })
  shop.stderr!.on("data", (x) => (log += x))
  await until(() => fetch(`http://127.0.0.1:${SHOP}/healthz`).then((a) => a.ok, () => false))
}
const stops = () => new Promise<void>((done) => { shop.once("exit", () => done()); shop.kill() })

beforeAll(async () => {
  writeFileSync(settings.IMPORT_FILE!, JSON.stringify(stores.map((s) => ({ ...s, medusa: { ...s.medusa, urlEnv: `${s.id.toUpperCase()}_URL` } }))))
  backs = stores.map((_, i) => medusa(PORT + 7000 + i * 10, "http://pay.localhost:9922"))
  backs[0]!.state.more = [thing("ring", "Ring wrench", 45)]
  backs[1]!.state.more = [thing("ladder", "Folding ladder 3m", 700), thing("lamp", "Desk lamp", 80, { metadata: { company_name: "Lights Ltd" } }), thing("prod_1", "Paint", 95, { handle: "paint", metadata: { company_name: "Seller Ltd" } })]; backs[1]!.state.own = true
  backs[2]!.state.more = [thing("chair", "Garden chair", 150)]
  backs[3]!.state.more = [thing("secret", "Ladder nobody may find", 10)]
  board = await startDashboard(settings, true)
  const place = market(); backs[1]!.state.more.push(thing("basket", "Woven basket", 60, { metadata: { core: { place } } }), thing("mat", "Woven mat", 30, { metadata: { core: { place } } }))
  // A picture that a seller gave the dashboard, as Medusa holds it, and the shop's own copy of it.
  const bytes = await sharp({ create: { width: 300, height: 200, channels: 3, background: "#884400" } }).webp().toBuffer(), hash = createHash("sha256").update(bytes).digest("hex")
  mkdirSync(join(dir, "shop-pictures")); writeFileSync(join(dir, "shop-pictures", hash), bytes); backs[1]!.state.more.push(thing("tray", "Clay tray", 40, { thumbnail: `own:///${hash}/tray.webp`, metadata: { core: { place } } }))
  await starts()
})
afterAll(async () => { if (shop) await stops(); for (const b of backs ?? []) b.server.close(); await board?.stop(); rmSync(dir, { recursive: true }) })

it("is off until the dashboard is told, and never answers without the key", async () => {
  const ask = (what: string, key: string, body: object = { stores: ["amber"] }) => fetch(`${ORIGIN}/all-stores/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }).then((a) => a.status)
  expect([await ask("turn", "wrong"), await ask("turn", KEY)]).toEqual([401, 404])
  expect((await visit("amber", "/gh/en/shops/search?q=ladder")).status).toBe(404)
  expect((await visit("amber", "/gh/en/search?q=ring")).body).not.toContain("/shops/search")
  settings.BACKEND_PARTS = "service search"
  await stops(); await board.nextDay(); await starts()
  expect([await ask("turn", "wrong"), await ask("other", KEY), await ask("toString", KEY), await ask("turn", KEY, { stores: "amber" })]).toEqual([401, 404, 404, 400])
  await until(async () => (await search("amber", "chair")).includes("Nothing matches") && ways(await search("amber", "ladder")).length === 1)
})

it("finds goods of the stores that may be named, and leads to the store that sells them", async () => {
  const body = await search("amber", "foldng ladder")
  expect(ways(body)).toEqual([at("birch", "ladder")])
  for (const words of ["Birch House", "We searched for “folding ladder”", "GH₵700.00"]) expect(body).toContain(words)
  expect(body).toMatch(/<meta name="robots" content="noindex/)
  // A store that isn't to be found stands only in its own search, and one that takes no part in none.
  expect([ways(await search("amber", "chair")), ways(await search("cedar", "chair"))]).toEqual([[], ["/gh/en/products/chair"]])
  expect((await search("amber", "ladder"))).not.toContain("nobody may find")
  expect((await visit("dune", "/gh/en/shops/search?q=ladder")).status).toBe(404)
  // The shop's own words that mean the same.
  expect(ways(await search("amber", "ring spanner"))).toEqual(["/gh/en/products/ring"])
  expect((await visit("amber", "/gh/en/search?q=ladder")).body).toContain("/gh/en/shops/search?q=ladder")
})

it("shows a product of several stores once, and compares what each asks", async () => {
  const body = await search("amber", "paint")
  expect(ways(body)).toEqual([at("birch", "paint")]); expect(body).toContain("Compare 2 offers")
  expect(ways(await search("amber", "paint", "&shop=amber"))).toEqual(["/gh/en/products/paint"])
  const page = await visit("amber", "/gh/en/shops/offers?shop=birch&product=paint"), order = [...page.body.matchAll(/<h2>([^<]+House)<\/h2>/g)].map((m) => m[1])
  expect([page.status, order]).toEqual([200, ["Birch House", "Amber House"]])
  for (const words of ["GH₵95.00", "GH₵120.00", "Sold by Seller Ltd", `href="${at("birch", "paint")}"`]) expect(page.body).toContain(words)
  // An address somebody made up, and a store that may not be named.
  expect([(await visit("amber", "/gh/en/shops/offers?shop=birch")).status, (await visit("amber", "/gh/en/shops/offers?shop=dune&product=secret")).status]).toEqual([404, 404])
})

it("shows the picture of another store's goods from that store's own address", async () => {
  const src = /<img[^>]* src="([^"]+)"/.exec((await search("amber", "clay tray")).split('<li class="card">')[1]!)![1]!
  expect(src).toMatch(new RegExp(`^http://birch\\.localhost:${SHOP}/media/`))
  expect((await visit("birch", new URL(src).pathname)).status).toBe(200); expect((await visit("amber", new URL(src).pathname)).status).toBe(404)
})

it("shows who sells in a store with several sellers, and never a word of it in the others", async () => {
  const links = (body: string) => [...new Set([...body.matchAll(/href="\/gh\/en\/products\/([\w-]+)"/g)].map((m) => m[1]!))].sort(), get = (id: string, path: string) => visit(id, `/gh/en/${path}`)
  await until(async () => (await get("birch", "sellers/esi-trading")).status === 200)
  const product = (await get("birch", "products/basket")).body
  expect(product).toMatch(/<a [^>]*href="\/gh\/en\/sellers\/esi-trading"[^>]*>Sold by Esi Trading through Birch House<\/a>/)
  const page = (await get("birch", "sellers/esi-trading")).body
  expect(links(page)).toEqual(["basket", "mat", "tray"]); for (const words of ["<h1>Esi Trading</h1>", "Sells in this shop since March 2026"]) expect(page).toContain(words)
  // A company that ERPNext names, and the store's own, whose goods name nobody.
  expect((await get("birch", "products/lamp")).body).toContain('href="/gh/en/sellers/lights"'); expect(links((await get("birch", "sellers/lights")).body)).toEqual(["lamp"])
  const own = (await get("birch", "sellers/birch")).body
  expect(own).toContain("The shop’s own company"); expect(links(own)).toContain("ladder"); for (const other of ["lamp", "basket", "paint"]) expect(links(own)).not.toContain(other)
  // A company that the registry doesn't know is named as before, and has no page.
  const paint = (await get("birch", "products/paint")).body
  expect(paint).toContain("Sold by Seller Ltd through Birch House"); expect(paint).not.toContain("/sellers/")
  expect((await get("birch", "sellers/nobody")).status).toBe(404)
  // Another store shows nothing of it. The search over all stores names the seller's goods like any others.
  expect([(await get("amber", "sellers/esi-trading")).status, (await get("amber", "sellers/amber")).status]).toEqual([404, 404]); expect((await get("amber", "products/ring")).body).not.toContain("/sellers/")
  expect(ways(await search("amber", "woven"))).toHaveLength(2)
  if (process.env.PICTURES) await pictures(process.env.PICTURES)
})

it("goes on without the back end, and says so", async () => {
  await board.back!.away()
  const page = await visit("amber", "/gh/en/shops/search?q=ladder")
  expect(page.status).toBe(200); expect(page.body).toContain("We can’t search the other shops just now")
  expect((await visit("amber", "/gh/en/search?q=ring")).body).toContain("Ring wrench")
  // Somebody who wasn't asked for a moment ago. The product itself is still sold.
  const seller = await visit("birch", "/gh/en/sellers/somebody"); expect(seller.status).toBe(200); expect(seller.body).toContain("We can’t show this seller just now")
  expect((await visit("birch", "/gh/en/products/mat")).body).toContain("GH₵30.00")
  await board.back!.starts()
  expect(ways(await search("amber", "ladder"))).toHaveLength(1)
  expect(log).not.toContain("ladder")
})
