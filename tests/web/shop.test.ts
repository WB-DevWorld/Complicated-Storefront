// The built app, reached through a stand-in for the website in front of it, with a pretend Medusa.
// Run `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` first. No browser: every form works without scripts.
import { type ChildProcess, spawn } from "node:child_process"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { edge } from "./edge.mjs"
import { medusa } from "./medusa.mjs"

const APP = 3100, FRONT = 4000, BACK = 4900
const site = "http://company.localhost:4000"
let app: ChildProcess, front: { close(): void }, back: ReturnType<typeof medusa>

/** A browser's cookies, and nothing else of a browser. */
function visitor() {
  const jar = new Map<string, string>()
  return async (path: string, form?: Record<string, string>, more: { origin?: string; port?: number; host?: string } = {}) => {
    const url = new URL(path, site)
    const headers: Record<string, string> = { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    if (more.host) headers.host = more.host
    if (form) headers.origin = more.origin ?? site
    const { request } = await import("node:http")
    return new Promise<{ status: number; to?: string; body: string }>((done, fail) => {
      const data = form && new URLSearchParams(form).toString()
      const r = request({ host: "127.0.0.1", port: more.port ?? FRONT, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { ...headers, ...(data ? { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
        for (const c of res.headers["set-cookie"] ?? []) { const [pair = ""] = c.split(";"); const cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)); expect(c).toMatch(/Path=\/shop/) }
        let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location, body }))
      })
      r.on("error", fail); r.end(data)
    })
  }
}
const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
async function toPay(go: ReturnType<typeof visitor>) {
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  await go("/shop/gh/en/checkout/save-address", address)
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
}
const start = { provider: "pp_matlao-paystack_paystack", total: "1150" }

beforeAll(async () => {
  back = medusa(BACK, "http://pay.localhost:9922")
  front = edge({ port: FRONT, to: APP, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: `${process.cwd()}/config/test.json`,
    MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only" } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
})
afterAll(() => { app?.kill(); front?.close(); back?.server.close() })
beforeEach(() => { back.state.paid = false; back.state.down = false })

it("leaves the website in front alone", async () => expect((await visitor()("/gh")).body).toBe("the company website"))

it("asks for the country first, and shows no product without one", async () => {
  const { status, body } = await visitor()("/shop")
  expect(status).toBe(200)
  expect(body).toContain("Choose your country")
  expect(body).not.toContain("Paint")
})

it("shows a country's own price and the quantity table", async () => {
  const gh = (await visitor()("/shop/gh/en/products/paint")).body
  expect(gh).toContain("GH₵120.00"); expect(gh).toContain("GH₵110.00"); expect(gh).toContain("10 or more"); expect(gh).toContain("Seller Ltd")
  const us = (await visitor()("/shop/us/en/products/paint")).body
  expect(us).toContain("$9.00"); expect(us).not.toContain("GH₵")
})

it("loads its styles from the app's own address, not from the website in front", async () => {
  const { body } = await visitor()("/shop/gh/en")
  const styles = [...body.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]!)
  expect(styles.length).toBeGreaterThan(0)
  for (const s of styles) expect(s).toMatch(/^http:\/\/north-host\.localhost:3100\/_next\//)
})

it("escapes what the catalogue sends", async () => {
  const { body } = await visitor()("/shop/gh/en/products/paint")
  expect(body).not.toContain("Paint <b>"); expect(body).not.toContain("Good </script>")
})

it("lets a country without payment look but not buy", async () => {
  const go = visitor()
  const { body } = await go("/shop/ng/en/products/paint")
  expect(body).toContain("Online payment is not open for your country yet"); expect(body).not.toContain("Add to basket")
  await go("/shop/ng/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  expect((await go("/shop/ng/en/basket")).body).toContain("Your basket is empty")
})

it("tells search engines which versions exist", async () => {
  const gh = (await visitor()("/shop/gh/en/products/paint")).body
  expect(gh).toContain(`rel="canonical" href="${site}/shop/gh/en/products/paint"`)
  expect(gh).toMatch(/hrefLang="fr-TG"/i); expect(gh).not.toContain("noindex")
  expect((await visitor()("/shop/us/en")).body).toContain("noindex")
  const map = (await visitor()("/shop/sitemap.xml")).body
  expect(map).toContain(`${site}/shop/tg/fr/products/paint`); expect(map).not.toContain("/us/")
})

it("sends people at the hosting address to the public one", async () => {
  const r = await visitor()("/shop/gh/en?q=a", undefined, { port: APP, host: "north-host.localhost:3100" })
  expect([r.status, r.to]).toEqual([307, `${site}/shop/gh/en?q=a`])
})

it("refuses a form sent from another website", async () =>
  expect((await visitor()("/shop/gh/en/basket/add", { variant: "variant_1", quantity: "1" }, { origin: "http://evil.test" })).status).toBe(403))

it("takes an order from the basket to the end, at the quantity price", async () => {
  const go = visitor()
  await toPay(go)
  const pay = (await go("/shop/gh/en/checkout/pay")).body
  expect(pay).toContain("GH₵1,150.00"); expect(pay).toContain("VAT")
  expect((await go("/shop/gh/en/checkout/start", start)).to).toBe("http://pay.localhost:9922/x")
  // Coming back without having paid is not an order.
  expect((await go("/shop/payment/return?reference=anything")).to).toBe(`${site}/shop/gh/en/waiting`)
  back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  const order = (await go("/shop/gh/en/order")).body
  expect(order).toContain("41"); expect(order).toContain("GH₵1,150.00")
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  expect((await go("/shop/gh/en/basket")).body).toContain("Your basket is empty")
  // Somebody else sees neither the order nor the basket.
  const other = visitor()
  expect((await other("/shop/gh/en/order")).body).not.toContain("GH₵1,150.00")
  expect((await other("/shop/payment/return")).to).toBe(`${site}/shop/payment/checking`)
})

it("asks again when the total has moved", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/checkout/start", { ...start, total: "1" })).to).toContain("error=total")
})

it("only pays by a way the shop's record allows", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/checkout/start", { ...start, provider: "pp_other" })).to).toContain("error=details")
})

it("says when there is not enough stock, and keeps the basket", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "500" })).to).toContain("error=stock")
  expect((await go("/shop/gh/en/basket")).body).toContain("GH₵1,100.00")
})

it("keeps the basket when Medusa does not answer after paying", async () => {
  const go = visitor()
  await toPay(go); await go("/shop/gh/en/checkout/start", start)
  back.state.down = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/waiting`)
  back.state.down = false; back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
})
