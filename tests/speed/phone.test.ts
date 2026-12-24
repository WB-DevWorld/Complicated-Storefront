// The built app in a real browser, slowed down to a mid-range phone on a mobile network, with a
// pretend Medusa and large pretend photographs. Run `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` first.
// CHROME names the browser's file; without it, the installed Google Chrome is used.
import { type ChildProcess, spawn } from "node:child_process"
import { cpSync } from "node:fs"
import http from "node:http"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { edge } from "../web/edge.mjs"
import { medusa } from "../web/medusa.mjs"
import { testShops } from "../web/start"

/** The pass marks. The first three are Google's own for a "good" page; blocking time stands in for INP, which needs real people. */
const MARKS = { lcp: 2500, cls: 0.1, blocking: 200, scriptKB: 200, pictureKB: 500 }
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const site = "http://company.localhost:4000", home = `${site}/shop/gh/en`, product = `${home}/products/paint`

let app: ChildProcess, front: http.Server, back: ReturnType<typeof medusa>, patched: http.Server, photos: http.Server, browser: Browser

beforeAll(async () => {
  const photo = await sharp({ create: { width: 2000, height: 2000, channels: 3, background: "#777", noise: { type: "gaussian", mean: 128, sigma: 30 } } }).blur(3).jpeg({ quality: 90 }).toBuffer()
  photos = http.createServer((req, res) => { if (req.url?.includes("gone")) { res.writeHead(404); return res.end() } res.writeHead(200, { "content-type": "image/jpeg" }); res.end(photo) }).listen(4950)
  back = medusa(4901, "http://pay.localhost:9922")
  back.state.categories = [{ id: "pcat_1", name: "Paints", handle: "paints", description: "Paint for walls, wood and metal.", parent_category_id: null, rank: 0 }]
  // The same pretend Medusa, with a full page of products that have photographs.
  patched = http.createServer(async (req, res) => {
    const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
    const answer = await fetch(`http://127.0.0.1:4901${req.url}`, { method: req.method, headers: { "x-publishable-api-key": String(req.headers["x-publishable-api-key"]) }, body: chunks.length ? Buffer.concat(chunks) : undefined })
    let text = await answer.text()
    if (answer.ok && req.url?.startsWith("/store/products?")) {
      const body = JSON.parse(text), one = body.products[0]
      if (one) {
        const with_ = (n: number) => ({ ...one, categories: [{ id: "pcat_1", name: "Paints", handle: "paints" }], id: `prod_${n}`, handle: n ? `paint-${n}` : "paint", title: n ? `Paint ${n}` : one.title, thumbnail: `http://127.0.0.1:4950/photo-${n}.jpg`, images: [{ url: `http://127.0.0.1:4950/photo-${n}.jpg` }] })
        body.products = req.url.includes("handle=") ? [with_(0)] : Array.from({ length: 24 }, (_, n) => with_(n)); body.count = body.products.length
      }
      text = JSON.stringify(body)
    }
    res.writeHead(answer.status, { "content-type": "application/json" }); res.end(text)
  }).listen(4900)
  front = edge({ port: 4000, to: 3100, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  // As the Dockerfile does.
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true })
  app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", PORT: "3100", HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: testShops(),
    MEDUSA_URL: "http://127.0.0.1:4900", NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only" } })
  for (let i = 0; ; i++) { try { if ((await fetch("http://127.0.0.1:3100/healthz")).ok) break } catch { /* not up yet */ } if (i > 100) throw new Error("The app did not start"); await new Promise((r) => setTimeout(r, 200)) }
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); app?.kill(); for (const s of [front, patched, photos, back?.server]) s?.close() })

async function measure(url: string) {
  const context = await browser.newContext({ ...PHONE, serviceWorkers: "block" }), page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send("Network.enable")
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_638_400 / 8, uploadThroughput: 750_000 / 8 })
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
  const kinds = new Map<string, string>(), sizes = { Script: 0, Image: 0 } as Record<string, number>
  cdp.on("Network.responseReceived", (e) => kinds.set(e.requestId, e.type))
  cdp.on("Network.loadingFinished", (e) => { const k = kinds.get(e.requestId) ?? ""; sizes[k] = (sizes[k] ?? 0) + e.encodedDataLength })
  await page.addInitScript(() => {
    const seen = { lcp: 0, cls: 0, blocking: 0, element: "" }; Object.assign(window, { seen })
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { element?: Element })[]) { seen.lcp = e.startTime; seen.element = e.element?.tagName ?? "" } }).observe({ type: "largest-contentful-paint", buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) seen.cls += e.value }).observe({ type: "layout-shift", buffered: true })
    new PerformanceObserver((l) => { for (const e of l.getEntries()) seen.blocking += Math.max(0, e.duration - 50) }).observe({ type: "longtask", buffered: true })
  })
  expect((await page.goto(url, { waitUntil: "load" }))?.status(), url).toBe(200)
  await page.waitForTimeout(2500)
  // One main picture may jump the queue. With more, none of them is first.
  expect(await page.locator('img[fetchpriority="high"]').count(), "first pictures").toBeLessThanOrEqual(1)
  expect(await page.locator("img[srcset]").count(), "pictures in several sizes").toBeGreaterThan(0)
  const seen = await page.evaluate(() => (window as unknown as { seen: { lcp: number; cls: number; blocking: number; element: string } }).seen)
  await context.close()
  return { lcp: Math.round(seen.lcp), cls: seen.cls, blocking: Math.round(seen.blocking), element: seen.element, scriptKB: Math.round((sizes.Script ?? 0) / 1024), pictureKB: Math.round((sizes.Image ?? 0) / 1024) }
}

describe("speed on a mid-range phone", () => {
  it.each([["the home page", home], ["a product page", product], ["a category", `${home}/categories/paints`], ["search results", `${home}/search?q=paint`], ["the bloom home page", "http://spring.localhost:3100/gh/en"], ["a bloom product page", "http://spring.localhost:3100/gh/en/products/paint"]])("%s passes every mark", async (name, url) => {
    await measure(url) // The first visit makes the smaller pictures. In use, the CDN has them.
    const runs = [await measure(url), await measure(url), await measure(url)]
    // The middle of each mark on its own, so one odd reading in one visit doesn't decide.
    const of = (mark: keyof typeof MARKS) => runs.map((r) => r[mark]).sort((a, b) => a - b)[1]!
    const middle = { lcp: of("lcp"), cls: of("cls"), blocking: of("blocking"), scriptKB: of("scriptKB"), pictureKB: of("pictureKB") }
    process.stdout.write(`${name}: ${JSON.stringify(middle)}, blocking in each visit ${runs.map((r) => r.blocking).join(", ")}\n`)
    for (const mark of Object.keys(MARKS) as (keyof typeof MARKS)[]) expect(middle[mark], mark).toBeLessThanOrEqual(MARKS[mark])
    expect(middle.lcp).toBeGreaterThan(0)
  }, 60_000) // Four slow visits take 17 seconds or more. This is only how long the measuring may take.
})

describe("the installed app without a connection", () => {
  let context: BrowserContext, page: Page
  const keptPages = () => page.evaluate(async () => (await (await caches.open("sf:north:pages-1")).keys()).map((k) => new URL(k.url).pathname))
  const kept = async (path: string) => { for (let i = 0; i < 50; i++) { if ((await keptPages()).includes(path)) return; await page.waitForTimeout(200) } throw new Error(`${path} was not kept`) }
  beforeAll(async () => {
    context = await browser.newContext(PHONE); page = await context.newPage()
    await page.goto(home); await kept("/shop/gh/en")
  })
  afterAll(() => context?.close())

  it("can be installed, and claims only the shop's own path", async () => {
    const cdp = await context.newCDPSession(page)
    const { errors } = await cdp.send("Page.getAppManifest")
    expect(errors).toEqual([])
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors")
    expect(installabilityErrors.filter((e) => e.errorId !== "in-incognito")).toEqual([])
    expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((r) => new URL(r.scope).pathname))).toEqual(["/shop/"])
  })

  it("keeps no page with a basket, and nobody's details in a page it keeps", async () => {
    await page.goto(product); await kept("/shop/gh/en/products/paint")
    await page.click("text=Add to basket"); await page.waitForURL("**/basket")
    await page.goto(`${home}/checkout`); await page.goto(`${home}/search?q=paint`); await page.waitForTimeout(2500)
    expect((await keptPages()).sort()).toEqual(["/shop/gh/en", "/shop/gh/en/products/paint"])
  })

  it("stays out of the way when somebody comes back from signing in or paying", async () => {
    expect((await page.goto(home))?.fromServiceWorker()).toBe(true)
    for (const path of ["/payment/checking", "/account/callback?code=once"]) expect((await page.goto(`${site}/shop${path}`))?.fromServiceWorker(), path).toBe(false)
    expect((await keptPages()).join()).not.toMatch(/account|payment/)
  })

  it("shows a kept product as a copy that can't be ordered", async () => {
    await context.setOffline(true)
    await page.goto(product)
    expect(await page.textContent("h1")).toContain("Paint")
    expect(await page.isVisible("text=This is a saved copy")).toBe(true)
    expect(await page.isVisible("text=Add to basket")).toBe(false)
  })
  it("shows the offline page for everything else, with what can still be read", async () => {
    await page.goto(`${home}/basket`)
    expect(await page.textContent("h1")).toBe("No connection")
    expect(await page.locator('li a[href="/shop/gh/en/products/paint"]').textContent()).toMatch(/^Paint .* \| .*North Tools/)
    await page.goto(`${site}/shop/tg/fr`)
    expect(await page.textContent("h1")).toBe("Pas de connexion")
  })
  it("goes back to the real page when the connection returns", async () => {
    await context.setOffline(false)
    await page.goto(product)
    expect(await page.isVisible("text=Add to basket")).toBe(true)
    expect(await page.isVisible("text=This is a saved copy")).toBe(false)
  })
  it("runs from its kept files alone, so a saved copy still looks right", async () => {
    await context.setOffline(true)
    await page.goto(product)
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".masthead")!).borderTopWidth)).toBe("4px")
    await context.setOffline(false)
  })
  it("never answers for the website in front, and leaves its storage alone", async () => {
    await page.evaluate(() => caches.open("the-company-website"))
    await page.goto(`${site}/gh`)
    expect(await page.textContent("body")).toBe("the company website")
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull()
    expect(await page.evaluate(() => caches.has("the-company-website"))).toBe(true)
  })
})

it("sends a picture that can't be resized to its own site, and refuses made-up addresses", async () => {
  const { resizedPath } = await import("@/media/address"), { parseStorefronts } = await import("@/lib/config"), { readFileSync } = await import("node:fs")
  process.env.SESSION_SECRET = "test-only"
  const north = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))[0]!
  const get = (path: string) => fetch(`http://127.0.0.1:4000${path}`, { redirect: "manual" })
  const good = await get(resizedPath(north, 400, "http://127.0.0.1:4950/photo-1.jpg"))
  expect([good.status, good.headers.get("content-type")]).toEqual([200, "image/webp"])
  expect(good.headers.get("cache-control")).toContain("immutable")
  const gone = await get(resizedPath(north, 400, "http://127.0.0.1:4950/gone.jpg"))
  expect([gone.status, gone.headers.get("location")]).toEqual([307, "http://127.0.0.1:4950/gone.jpg"])
  expect((await get(resizedPath(north, 400, "http://127.0.0.1:4950/photo-1.jpg").replace("/400/", "/640/"))).status).toBe(404)
})
