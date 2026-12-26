// From a visit to an order in the built app beside a pretend dashboard: each step counts once, and nothing tells who it was.
import { cpSync } from "node:fs"
import { createServer } from "node:http"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { type Totals, totalsSchema } from "@/settings/measure"
import { board, KEY } from "../web/board.mjs"
import { site, startShop } from "../web/start"

const BOARD = 4392, phone = "Mozilla/5.0 (Linux; Android 14; Phone) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141 Mobile Safari/537.36"
// The pretend provider's payment page. A server and not a route of the browser: with those, reloads don't look like reloads.
const till = createServer((_, res) => res.setHeader("content-type", "text/html").end(`<a href="${site}/shop/payment/return">Back to the shop</a>`))
let shop: Awaited<ReturnType<typeof startShop>>, desk: ReturnType<typeof board>, browser: Browser

function sum() {
  const steps: Record<string, number> = {}, sources: Record<string, number> = {}, emptyFor: Record<string, number> = {}
  const add = (to: Record<string, number>, from: Record<string, number>) => { for (const [k, n] of Object.entries(from)) to[k] = (to[k] ?? 0) + n }
  for (const { totals } of desk.state.batches as Totals[]) for (const r of totals) { add(steps, r.steps as Record<string, number>); add(sources, r.sources as Record<string, number>); add(emptyFor, r.emptyFor) }
  return { steps, sources, emptyFor }
}
/** The shop sends every 15 seconds. A quiet round says that nothing more comes. */
async function settled() {
  for (let quiet = 0, last = -1; quiet < 20;) { await new Promise((r) => setTimeout(r, 1000)); quiet = desk.state.batches.length === last ? quiet + 1 : 0; last = desk.state.batches.length }
}

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  till.listen(9922); desk = board(BOARD); desk.state.sold = { north: { prod_1: 126 } }; shop = await startShop({ env: { SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY }, record: { measure: true, signals: { sold: { least: 5, days: 30 }, viewing: { least: 2 } } } })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop(); desk?.server.close(); till.close() })

it("counts exactly one of each step for one order, however often its pages are opened", async () => {
  const context = await browser.newContext({ userAgent: phone, viewport: { width: 390, height: 844 } }), tab = await context.newPage()
  await tab.goto(`${site}/shop/gh/en?utm_source=whatsapp`)
  // Long enough for the page to fetch ahead what it wants to, and for the offline worker to keep its copy.
  await tab.waitForTimeout(3000)
  await tab.goto(`${site}/shop/gh/en`, { referer: `${site}/shop/gh/en` })
  await tab.getByRole("searchbox").or(tab.getByRole("combobox")).locator("visible=true").first().fill("purple ladder"); await tab.keyboard.press("Enter")
  await tab.waitForURL(/search\?q=purple/)
  await tab.goto(`${site}/shop/gh/en/products`, { referer: `${site}/shop/gh/en` })
  await tab.locator('main a[href*="/products/paint"]').first().click(); await tab.waitForURL(/products\/paint/)
  await tab.waitForTimeout(3000); await tab.reload()
  for (let i = 0; i < 2; i++) await tab.evaluate(() => fetch("/shop/gh/en/basket/add", { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ variant: "variant_1", handle: "paint", quantity: "1" }) }).then((r) => r.json()))
  await tab.goto(`${site}/shop/gh/en/basket`, { referer: `${site}/shop/gh/en/products/paint` }); await tab.waitForTimeout(2000)
  await tab.locator('main a[href$="/checkout"]').first().click(); await tab.waitForURL(/checkout$/); await tab.reload()
  for (const [name, value] of Object.entries({ email: "ama@example.test", name: "Ama Test", phone: "+233 20 000 0000", address_1: "1 Test Street", city: "Accra" })) await tab.locator(`main [name=${name}]`).fill(value)
  await tab.locator("main [name=province]").selectOption("Greater Accra")
  await tab.locator('form[action$="/save-address"] button').click(); await tab.waitForURL(/checkout\/delivery$/)
  await tab.locator("[name=option]").first().check(); await tab.locator('form[action$="/save-delivery"] button').click(); await tab.waitForURL(/checkout\/pay$/); await tab.reload()
  await tab.locator('form[action$="/checkout/start"] button').click(); await tab.waitForURL(/pay\.localhost/)
  // Back without paying, and to the payment page again: the same basket.
  await tab.goto(`${site}/shop/gh/en/checkout/pay`); await tab.locator('form[action$="/checkout/start"] button').click(); await tab.waitForURL(/pay\.localhost/)
  shop.back.state.paid = true
  await tab.getByRole("link").click(); await tab.waitForURL(/\/order$/)
  desk.state.deaf = true // The dashboard keeps the next batch, but its answer is lost.
  await tab.goto(`${site}/shop/payment/return`); await tab.waitForURL(/\/order$/); await tab.reload()
  await new Promise((r) => setTimeout(r, 16_000)); desk.state.deaf = false
  await context.close(); await settled()
  const all = sum()
  expect(all).toEqual({ steps: { visit: 1, search: 1, empty: 1, product: 1, basket: 1, address: 1, delivery: 1, pay: 1, sent: 1, order: 1 }, sources: { chat: 1 }, emptyFor: { "purple ladder": 1 } })
  for (const b of desk.state.batches) expect(totalsSchema.safeParse(b).success).toBe(true)
  // The pieces of that one order, once.
  expect((desk.state.batches as Totals[]).flatMap((b) => b.totals).flatMap((r) => (r.sold ? [r.sold] : []))).toEqual([{ prod_1: 2 }])
  // Without the batch's own random number, which can hold "233" by chance. The schema above has checked its form.
  expect(JSON.stringify((desk.state.batches as Totals[]).map(({ batch: _, ...kept }) => kept))).not.toMatch(/example\.test|Ama|Test Street|233|cart_|order_|Mozilla/)
}, 180_000)

it("shows what was sold, and how many look at a product while two people do", async () => {
  const open = async () => { const c = await browser.newContext({ userAgent: phone }), tab = await c.newPage(); await tab.goto(`${site}/shop/gh/en/products/paint`); return tab }
  const one = await open()
  expect(await one.locator(".counts .sold").textContent()).toBe("126 sold in the last 30 days"); expect(await one.locator(".counts .viewing").count()).toBe(0)
  const two = await open()
  await one.locator(".counts .viewing").waitFor({ timeout: 75_000 }); expect(await one.locator(".counts .viewing").textContent()).toBe("2 people viewing this product")
  // Nothing is kept on the device for it, and a request from elsewhere or from a program doesn't count.
  expect(await one.evaluate(() => Object.keys(sessionStorage).length)).toBe(0)
  const url = "http://127.0.0.1:4000/shop/gh/en/viewing", body = new URLSearchParams({ product: "prod_1" })
  expect((await fetch(url, { method: "POST", body })).status).toBe(403)
  expect((await fetch(url, { method: "POST", body: new URLSearchParams({ product: "a b" }), headers: { origin: site } })).status).toBe(400)
  await two.context().close(); await one.locator(".counts .viewing").waitFor({ state: "detached", timeout: 100_000 })
  await one.context().close()
}, 240_000)
