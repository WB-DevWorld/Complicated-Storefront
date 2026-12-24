// What a real browser and the built app tell the visitor statistics. The pretend Umami keeps every word it was sent.
import { cpSync } from "node:fs"
import http from "node:http"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { FRONT, site, startShop } from "../web/start"

const PORT = 4970, websiteId = "0b0e3c1e-6a53-4c0a-9d1d-2f3a4b5c6d7e", home = "/shop/gh/en"
const got: { path?: string; headers: http.IncomingHttpHeaders; body: any }[] = []
let away = false, refused = 0, shop: Awaited<ReturnType<typeof startShop>>, browser: Browser
const umami = http.createServer(async (req, res) => {
  let raw = ""; for await (const x of req) raw += x
  if (away) { refused++; res.destroy(); return }
  got.push({ path: req.url, headers: req.headers, body: JSON.parse(raw) }); res.writeHead(200).end("{}")
})
const urls = () => got.map((x) => x.body.payload.url)
const until = (n: number) => expect.poll(() => got.length, { timeout: 5000 }).toBe(n)
const quiet = () => new Promise((r) => setTimeout(r, 700))
async function visit(init = "") {
  const context = await browser.newContext({ locale: "en-GB", viewport: { width: 390, height: 844 }, serviceWorkers: "block", extraHTTPHeaders: { "x-client-ip": "192.0.2.7" } })
  if (init) await context.addInitScript(init)
  const tab = await context.newPage(), faults: string[] = []
  tab.on("console", (m) => { if (m.type() === "error") faults.push(m.text()) })
  return { context, tab, faults }
}

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  await new Promise<void>((r) => umami.listen(PORT, r))
  process.env.VISITS_URL = `http://127.0.0.1:${PORT}`
  shop = await startShop({ record: { visitors: { urlEnv: "VISITS_URL", websiteId } } })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
beforeEach(() => { got.length = 0; away = false; refused = 0 })
afterAll(async () => { await browser?.close(); await shop?.stop(); umami.close(); umami.closeAllConnections() })

it("tells each page once, with the visitor's address for the country and nothing else about them", async () => {
  const { context, tab, faults } = await visit()
  await tab.goto(`${site}${home}?utm_source=facebook&utm_medium=social&fbclid=secret`); await until(1)
  expect(got[0]).toMatchObject({ path: "/api/send", body: { type: "event", payload: { website: websiteId, hostname: "company.localhost", url: `${home}?utm_source=facebook&utm_medium=social`, referrer: "", language: "en-GB" } } })
  expect(Object.keys(got[0]!.body.payload).sort()).toEqual(["hostname", "language", "referrer", "screen", "url", "website"])
  expect(got[0]!.headers["user-agent"]).toContain("Mozilla/5.0"); expect(got[0]!.headers["x-visitor-ip"]).toBeTruthy(); expect(got[0]!.headers.cookie).toBeUndefined()
  // Going on inside the shop, without a new load.
  await tab.locator(`a[href="${home}/products"]`).first().evaluate((a: HTMLElement) => a.click()); await tab.waitForURL(`**${home}/products`); await until(2)
  await tab.goto(`${site}${home}/search?q=ama+mensah`); await until(3); await quiet()
  expect(urls()).toEqual([expect.any(String), `${home}/products`, `${home}/search`])
  expect(JSON.stringify(got.map((x) => x.body))).not.toMatch(/secret|mensah/)
  expect(await context.cookies()).toEqual([]); expect(faults).toEqual([])
  await context.close()
})
it.each([["Do Not Track", "doNotTrack", `"1"`], ["Global Privacy Control", "globalPrivacyControl", "true"]])("tells nothing about somebody whose browser asks for %s", async (_, name, value) => {
  const { context, tab } = await visit(`Object.defineProperty(navigator, "${name}", { value: ${value} })`)
  await tab.goto(site + home); await quiet(); expect(got).toEqual([])
  await context.close()
})
it("tells each page with the offline worker there too", async () => {
  // Without the made-up header: a browser asks the files' host first whether it may send one, and that fails.
  const context = await browser.newContext(), tab = await context.newPage(), told: string[] = []
  tab.on("response", (r) => { if (r.url().endsWith("/shop/visits")) told.push(`${r.status()} ${JSON.parse(r.request().postData()!).path}`) })
  await tab.goto(site + home); await tab.evaluate(async () => { await navigator.serviceWorker.ready })
  for (const path of ["/products", "/products/paint"]) { await tab.goto(site + home + path); await expect.poll(() => told.at(-1), { timeout: 5000 }).toBe(`204 ${home}${path}`) }
  expect(told).toHaveLength(3); expect(await tab.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  // Nobody can say whose view it was, so it is not passed on.
  await quiet(); expect(got).toEqual([])
  await context.close()
})
it("works the same for customers while the statistics are away", async () => {
  away = true
  const { context, tab, faults } = await visit()
  await tab.goto(site + home); const answer = tab.waitForResponse((r) => r.url().endsWith("/shop/visits") && JSON.parse(r.request().postData()!).path === `${home}/products`); await tab.goto(`${site}${home}/products`)
  expect((await answer).status()).toBe(204); expect(faults).toEqual([])
  // The shop passes a report on after it has answered. Both must have been tried, or the last one lands in the next test.
  await expect.poll(() => refused, { timeout: 5000 }).toBe(2)
  await context.close()
})
it("takes a report only from the shop's own pages, and only one that fits", async () => {
  const post = (origin: string, body: string) => fetch(`http://127.0.0.1:${FRONT}/shop/visits`, { method: "POST", headers: { origin }, body }).then((r) => r.status)
  expect(await post("https://evil.test", "{}")).toBe(403); expect(await post(site, "{")).toBe(400); expect(await post(site, JSON.stringify({ path: home, email: "a@b.test" }))).toBe(400)
  await quiet(); expect(got).toEqual([])
})
