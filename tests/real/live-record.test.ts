// The live shop's own record (config/cetech.json), behind its private header, on CETECH Medusa's real
// code. First as it stands, with payment closed, then with payment opened as an owner would.
import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { edge } from "../web/edge.mjs"
import { admin, seed } from "./seed.mjs"

const APP = 3140, FRONT = 4040, KEY = "test-only-edge-key", url = process.env.MEDUSA_URL ?? "http://localhost:9000"
const [live] = JSON.parse(readFileSync("config/cetech.json", "utf8")), site = live.publicOrigin as string, page = `${live.publicPath}/gh/en`
const dir = mkdtempSync(join(tmpdir(), "live-record-")), records = join(dir, "shops.json")
let app: ChildProcess | undefined, front: ReturnType<typeof edge>, call: Awaited<ReturnType<typeof admin>>, channel = ""

async function open(more: object = {}) {
  if (app) { const gone = new Promise((r) => app!.once("exit", r)); app.kill(); await gone }
  // Only the channel's number is another one here.
  writeFileSync(records, JSON.stringify([{ ...live, medusa: { ...live.medusa, salesChannelId: channel }, media: { ...live.media, salesChannelId: channel }, ...more }]))
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: records, MEDUSA_URL: url, [live.medusa.publishableKeyEnv]: process.env.MEDUSA_KEY!, [live.edgeKeyEnv]: KEY, SESSION_SECRET: "test-only" } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
}
beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  channel = (await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)).sales_channels[0].id
  front = edge({ port: FRONT, to: APP, host: live.hosts[0], path: live.publicPath, key: KEY })
}, 60_000)
afterAll(() => { app?.kill(); front?.close(); rmSync(dir, { recursive: true }) })

function browser() {
  const jar = new Map<string, string>()
  return async (path: string, form?: Record<string, string>) => {
    const r = await fetch(`http://127.0.0.1:${FRONT}${path.replace(site, "")}`, { redirect: "manual", method: form ? "POST" : "GET", body: form && new URLSearchParams(form), headers: { "user-agent": "storefront-test", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(form ? { origin: site } : {}) } })
    for (const c of r.headers.getSetCookie()) { const [pair = ""] = c.split(";"), cut = pair.indexOf("="); expect(c).toContain(`Path=${live.publicPath}`); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
    return { status: r.status, to: r.headers.get("location") ?? "", body: (await r.text()).replaceAll("<!-- -->", "") }
  }
}
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""

it("shows the goods, every link of its menu, footer and front page, and lets nobody pay", async () => {
  await open()
  const go = browser(), home = await go(page)
  expect(home.status).toBe(200); expect(home.body.includes(`${page}/products/`)).toBe(true); expect(/test shop/i.test(home.body)).toBe(false)
  // Search results say what the shop sells.
  expect(home.body.match(/<title>(.*?)<\/title>/)?.[1]).toBe("CETECH Ghana: tools and hardware from our store in Accra")
  const own = JSON.stringify(live.content).match(/"to":"\/[^"]*"/g)!.map((x) => x.slice(6, -1))
  expect(own.length).toBeGreaterThan(3)
  for (const to of new Set(own)) { expect(home.body.includes(`${page}${to}"`), to).toBe(true); expect((await go(page + to)).status, to).toBe(200) }
  expect(home.body.split('<nav id="menu"')[1]!.split("</nav>")[0]!.split(`${page}/quick-order"`)).toHaveLength(2)
  const product = await go(`${page}/products/emulsion-paint`)
  expect(product.body.includes("GH₵120.00")).toBe(true); expect(product.body.includes("/basket/add")).toBe(false)
  expect((await go(`${page}/checkout`)).to).toBe(`${site}${page}/basket`)
  // Nobody reaches the hosting address without the header.
  const outside = await fetch(`http://127.0.0.1:${APP}${page}`, { redirect: "manual", headers: { "x-edge-key": "wrong" } })
  expect(outside.status).not.toBe(200)
}, 60_000)

it("takes a whole order once payment is opened, and never offers the rider", async () => {
  await open({ checkoutCountries: ["gh"], payments: [{ provider: "pp_system_default", label: { en: "Test", fr: "Test" } }] })
  const go = browser(), email = `ama${Date.now()}@example.test`
  await go(`${page}/basket/add`, { variant: field((await go(`${page}/products/emulsion-paint`)).body, "variant"), handle: "emulsion-paint", quantity: "2" })
  expect((await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })).to).toBe(`${site}${page}/checkout/delivery`)
  const { body } = await go(`${page}/checkout/delivery`)
  expect(body.includes("Pick up at")).toBe(true); expect(/paid to the rider/i.test(body)).toBe(false)
  await go(`${page}/checkout/save-delivery`, { option: field(body, "option") })
  const total = field((await go(`${page}/checkout/pay`)).body, "total")
  expect((await go(`${page}/checkout/start`, { provider: "pp_system_default", total })).to).toBe(`${site}${page}/order`)
  expect((await go(`${page}/order`)).body.includes("Emulsion paint")).toBe(true)
  const { orders } = await call(`/admin/orders?q=${encodeURIComponent(email)}&fields=id,total,sales_channel_id`)
  expect(orders).toHaveLength(1); expect(orders[0].total).toBe(Number(total)); expect(orders[0].sales_channel_id).toBe(channel)
}, 60_000)
