// A signed-in customer's order, address and order list on CETECH Medusa's real code, with a pretend
// AccessLobby. tests/real/medusa.sh makes the shop's key and gives Medusa the public half.
import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { accessLobby } from "../web/accesslobby.mjs"
import { edge } from "../web/edge.mjs"
import { admin, seed } from "./seed.mjs"

const APP = 3130, FRONT = 4030, LOBBY = 4930, site = "https://company.localhost:4030", page = "/shop/gh/en"
const url = process.env.MEDUSA_URL ?? "http://localhost:9000"
const dir = mkdtempSync(join(tmpdir(), "real-account-")), records = join(dir, "shops.json")
let app: ChildProcess, front: ReturnType<typeof edge>, lobby: Awaited<ReturnType<typeof accessLobby>>, call: Awaited<ReturnType<typeof admin>>

beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  lobby = await accessLobby(LOBBY, "east-shop")
  front = edge({ port: FRONT, to: APP, host: `east-host.localhost:${APP}`, path: "/shop", key: "test-only-edge-key" })
  const [shop] = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))
  writeFileSync(records, JSON.stringify([{ ...shop, publicOrigin: site, hosts: [`east-host.localhost:${APP}`], signIn: { ...shop.signIn, issuer: `http://127.0.0.1:${LOBBY}/realms/one`, api: `http://127.0.0.1:${LOBBY}` },
    payments: [{ provider: "pp_system_default", label: { en: "Test", fr: "Test" } }] }]))
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: records, MEDUSA_URL: url,
    EAST_KEY: process.env.MEDUSA_KEY!, EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", EAST_CUSTOMER_KEY: readFileSync(process.env.SHOP_KEY_FILE ?? "/tmp/shop-key.pem", "utf8") } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
}, 60_000)
afterAll(() => { app?.kill(); front?.close(); lobby?.server.close(); rmSync(dir, { recursive: true }) })

function browser() {
  const jar = new Map<string, string>()
  return async (path: string, form?: Record<string, string>) => {
    const to = new URL(path, site)
    const r = await fetch(`http://127.0.0.1:${FRONT}${to.pathname}${to.search}`, { redirect: "manual", method: form ? "POST" : "GET", body: form && new URLSearchParams(form), headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(form ? { origin: site } : {}) } })
    for (const c of r.headers.getSetCookie()) { const [pair = ""] = c.split(";"), cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
    return { status: r.status, to: r.headers.get("location") ?? "", body: (await r.text()).replaceAll("<!-- -->", "") }
  }
}
type Go = ReturnType<typeof browser>
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
const mark = `${Date.now()}${Math.floor(Math.random() * 1e6)}`
const someone = (name: string) => lobby.person(name, { email: `${name.split(" ")[0]!.toLowerCase()}${mark}@example.test` })
async function signIn(go: Go, person: ReturnType<typeof someone>, returnTo = `${page}/account`) {
  lobby.state.person = person
  return go(lobby.approve((await go(`/shop/account/sign-in?returnTo=${encodeURIComponent(returnTo)}`)).to))
}
const typed = `typed${mark}@example.test`
const address = { first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
async function toPay(go: Go, more: Record<string, string> = {}) {
  await go(`${page}/basket/add`, { variant: field((await go(`${page}/products/emulsion-paint`)).body, "variant"), handle: "emulsion-paint", quantity: "1" })
  await go(`${page}/checkout/save-address`, { email: typed, ...address, ...more })
  await go(`${page}/checkout/save-delivery`, { option: field((await go(`${page}/checkout/delivery`)).body, "option") })
}
const pay = async (go: Go) => go(`${page}/checkout/start`, { provider: "pp_system_default", total: field((await go(`${page}/checkout/pay`)).body, "total") })
const orders = async (go: Go) => [...new Set([...(await go(`${page}/account/orders`)).body.matchAll(/account\/orders\/(order_\w+)/g)].map((m) => m[1]!))]

it("puts a signed-in customer's order in their account, and nobody else's", async () => {
  const ama = browser()
  await signIn(ama, someone("Ama Test"))
  expect(await orders(ama)).toEqual([])
  await toPay(ama, { keep: "1" })
  expect((await pay(ama)).to).toBe(`${site}${page}/order`)
  const [id, ...more] = await orders(ama)
  expect(id).toBeTruthy(); expect(more).toEqual([])
  // The email typed at checkout stays on the order, and the address was kept in the account.
  expect((await call(`/admin/orders/${id}?fields=email`)).order.email).toBe(typed)
  expect((await ama(`${page}/account/addresses`)).body).toContain("1 Test Street")
  const kofi = browser()
  await signIn(kofi, someone("Kofi Test"))
  expect(await orders(kofi)).toEqual([])
  expect((await kofi(`${page}/account/orders/${id}`)).status).toBe(404)
  expect((await kofi(`${page}/account/addresses`)).body).not.toContain("1 Test Street")
}, 60_000)

it("keeps the order of somebody who signs in only before paying", async () => {
  const go = browser()
  await toPay(go)
  await signIn(go, someone("Esi Test"), `${page}/checkout/pay`)
  expect((await pay(go)).to).toBe(`${site}${page}/order`)
  const [id] = await orders(go)
  expect((await call(`/admin/orders/${id}?fields=email`)).order.email).toBe(typed)
}, 60_000)
