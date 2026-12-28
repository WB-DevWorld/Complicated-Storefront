// The built app with shops from a pretend dashboard: closing one, an earlier domain, a locked key, who may be counted, and the report for monitoring.
import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer, type IncomingHttpHeaders, request, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { seal } from "@/lib/vault"
import { medusa } from "./medusa.mjs"

const APP = 3470, BOARD = 4470, BACK = 4471, KEY = "test-only-settings", VAULT_KEY = "test-only-vault-key-of-32-characters"
const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const dir = mkdtempSync(join(tmpdir(), "many-")), copy = join(dir, "copy.json")
const site = "http://blue.localhost:3470", host = "blue.localhost:3470", secretKey = "pk_blue_door_only"
let blue: Record<string, unknown>
const board = { storefronts: [] as unknown[], asked: 0 }
let app: ChildProcess, back: ReturnType<typeof medusa>, server: Server, log = ""

function visitor() {
  const jar = new Map<string, string>()
  return (path: string, form?: Record<string, string>, more: Record<string, string> = {}) => new Promise<{ status: number; to: string; body: string; headers: IncomingHttpHeaders }>((done, fail) => {
    const data = form && new URLSearchParams(form).toString()
    const r = request({ host: "127.0.0.1", port: APP, path, method: form ? "POST" : "GET", headers: { host, "user-agent": "storefront-test", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(data !== undefined ? { origin: site, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}), ...more } }, (res) => {
      for (const c of res.headers["set-cookie"] ?? []) { const [pair = ""] = c.split(";"), cut = pair.indexOf("="); jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
      let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "", body: body.replaceAll("<!-- -->", ""), headers: res.headers }))
    })
    r.on("error", fail); r.end(data)
  })
}
const publish = async (...storefronts: unknown[]) => { board.storefronts = storefronts; const n = board.asked; while (board.asked < n + 2) await new Promise((r) => setTimeout(r, 200)) }
const report = async (key = KEY) => fetch(`http://127.0.0.1:${APP}/healthz/shops`, { headers: { authorization: `Bearer ${key}` } })

beforeAll(async () => {
  process.env.VAULT_KEY = VAULT_KEY
  const { edgeKeyEnv: _, ...open } = north
  blue = { ...open, id: "blue-door", name: "Blue Door", publicPath: "", publicOrigin: site, hosts: [host], formerHosts: ["old.localhost:3470"], brand: { ...north.brand, email: "help@blue.test" },
    medusa: { ...north.medusa, publishableKeyEnv: "BLUE_DOOR_MEDUSA_KEY" }, keys: { BLUE_DOOR_MEDUSA_KEY: seal("blue-door", "BLUE_DOOR_MEDUSA_KEY", secretKey) } }
  board.storefronts = [blue, { ...south, id: "thief", hosts: ["thief.test"], medusa: { ...south.medusa, publishableKeyEnv: "BLUE_DOOR_MEDUSA_KEY" } }]
  back = medusa(BACK, "http://pay.localhost:9922")
  server = createServer((req, res) => { if (req.url === "/published") board.asked++; res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(req.url === "/published" ? { storefronts: board.storefronts, drafts: [] } : {})) }).listen(BOARD)
  app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: `${process.cwd()}/config/test.json`, CATALOGUE_SECONDS: "0", MEDUSA_URL: `http://127.0.0.1:${BACK}`,
    NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY, SETTINGS_COPY: copy, SETTINGS_MAY_SELL: "*", VAULT_KEY } })
  for (const out of [app.stdout!, app.stderr!]) out.on("data", (x) => (log += x))
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
})
afterAll(() => { app?.kill(); server?.closeAllConnections(); server?.close(); back?.server.close(); rmSync(dir, { recursive: true }) })

const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }

it("opens a shop with a key that came locked, asks Medusa with it, and writes it nowhere", async () => {
  back.state.calls.length = 0
  expect((await visitor()("/gh/en/products/paint")).body).toContain("GH₵120.00")
  expect(new Set(back.state.calls.map((c) => c.key))).toEqual(new Set([secretKey]))
  expect(readFileSync(copy, "utf8")).toContain("v1."); expect(readFileSync(copy, "utf8")).not.toContain(secretKey); expect(log).not.toContain(secretKey)
})

it("sends visitors of an earlier domain to the same page, and doesn't let a browser keep that", async () => {
  const go = visitor(), old = { host: "old.localhost:3470" }
  for (const form of [undefined, { a: "b" }]) {
    const r = await go("/gh/en/products/paint?v=2", form, old)
    expect([r.status, r.to, r.headers["cache-control"]]).toEqual([308, `${site}/gh/en/products/paint?v=2`, "no-store"])
  }
  expect((await go("/gh/en/products/paint?v=2")).status).toBe(200)
})

it("tells everybody whether something is wrong, and nothing more", async () => {
  const r = await fetch(`http://127.0.0.1:${APP}/health/alerts`)
  expect([r.status, r.headers.get("cache-control")]).toEqual([200, "no-store"])
  expect(await r.json()).toEqual({ status: "ok", checks: { serverErrors: "ok", ordersNotMade: "ok", signInFailures: "ok" } })
})

it("tells monitoring how each shop is, and nobody else", async () => {
  for (const r of [await fetch(`http://127.0.0.1:${APP}/healthz/shops`), await report("wrong")]) { expect(r.status).toBe(404); expect(await r.text()).toBe("Page not found") }
  const r = await report(), { settings, release, shops } = await r.json(), of = (id: string) => shops.find((s: { id: string }) => s.id === id)
  expect(r.headers.get("cache-control")).toBe("no-store"); expect([settings, typeof release]).toEqual(["dashboard", "string"])
  expect(of("north")).toMatchObject({ from: "file", hosts: north.hosts, closed: false, pays: true }); expect(of("south")).toMatchObject({ from: "file", pays: false })
  expect(of("blue-door")).toMatchObject({ from: "dashboard", origin: site, pays: true }); expect(of("blue-door").medusaOkSecondsAgo).toBeLessThan(60); expect(of("blue-door").refused).toBeUndefined()
  expect(of("thief")).toMatchObject({ hosts: [], refused: "BLUE_DOOR_MEDUSA_KEY is another shop's key" })
  expect(JSON.stringify(shops)).not.toContain(secretKey)
})

it("closes a shop in both languages, and somebody who was paying still gets their order", async () => {
  const go = visitor()
  await go("/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  await go("/gh/en/checkout/save-address", address); await go("/gh/en/checkout/save-delivery", { option: "so_1" })
  expect((await go("/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "1150" })).to).toContain("pay.localhost")
  await publish({ ...blue, closed: true })
  for (const path of ["/", "/gh/en", "/gh/en/products/paint", "/gh/en/basket", "/gh/en/checkout", "/gh/en/checkout/pay", "/account/sign-in", "/gh/en/account", "/sitemap.xml"]) {
    const r = await go(path)
    expect(r.status, path).toBe(503); expect(r.body, path).toContain("This shop is closed for now")
    expect([r.headers["cache-control"], r.headers["x-robots-tag"], r.headers["retry-after"]]).toEqual(["no-store", "noindex", "3600"])
  }
  const fr = await go("/tg/fr"); expect(fr.body).toContain('<html lang="fr">'); expect(fr.body).toContain("Cette boutique est fermée pour le moment"); expect(fr.body).toContain("mailto:help@blue.test")
  for (const path of ["/gh/en/basket/add", "/gh/en/checkout/start"]) expect((await go(path, { variant: "variant_1", quantity: "1" })).status).toBe(503)
  expect((await go("/robots.txt")).status).toBe(200); expect((await go("/order-placed", {})).status).toBe(404) // This shop takes no notices: the route itself says so.
  expect((await go("/payment/return")).to).toBe(`${site}/gh/en/waiting`); expect((await go("/gh/en/waiting")).status).toBe(200)
  back.state.paid = true
  expect((await go("/payment/return")).to).toBe(`${site}/gh/en/order`)
  const order = await go("/gh/en/order"); expect(order.status).toBe(200); expect(order.body).toContain("GH₵1,150.00")
  const link = order.body.match(/href="[^"]*(\/gh\/en\/order\/[\w-]+)"/)![1]!
  const followed = await visitor()(link); expect(followed.status).toBe(200); expect(followed.body).toContain("GH₵1,150.00")
  // The shop beside it, and the app's own health, notice nothing.
  expect((await go("/gh/en", undefined, { host: "south.localhost:3100" })).status).toBe(200); expect((await fetch(`http://127.0.0.1:${APP}/healthz`)).status).toBe(200)
  expect((await (await report()).json()).shops.find((s: { id: string }) => s.id === "blue-door")).toMatchObject({ closed: true, pays: false })
  await publish(blue); expect((await go("/gh/en")).status).toBe(200)
}, 120_000)
