// The built app in a real browser, slowed down to a mid-range phone on a mobile network, with a
// pretend Medusa and large pretend photographs. Run `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` first.
// CHROME names the browser's file; without it, the installed Google Chrome is used.
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { startShop } from "./start"

/** The pass marks. The first three are Google's own for a "good" page; blocking time stands in for INP, which needs real people. */
const MARKS = { lcp: 2500, cls: 0.1, blocking: 200, scriptKB: 200, pictureKB: 500 }
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
const site = "http://company.localhost:4000", home = `${site}/shop/gh/en`, product = `${home}/products/paint`, studio = "http://south.localhost:3100/gh/en"

let stop: () => void, browser: Browser

beforeAll(async () => {
  stop = await startShop()
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); stop?.() })

async function slowPhone() {
  const context = await browser.newContext({ ...PHONE, serviceWorkers: "block" }), page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send("Network.enable")
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_638_400 / 8, uploadThroughput: 750_000 / 8 })
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
  return { context, page, cdp }
}
async function measure(url: string) {
  const { context, page, cdp } = await slowPhone()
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
  it.each([["the home page", home], ["a product page", product], ["a product page without a photo", `${home}/products/paint-bare`], ["a category", `${home}/categories/paints`], ["search results", `${home}/search?q=paint`],
    ["the studio design's home page", studio], ["its product page", `${studio}/products/paint`],
    ["the bloom home page", "http://spring.localhost:3100/gh/en"], ["a bloom product page", "http://spring.localhost:3100/gh/en/products/paint"]])("%s passes every mark", async (name, url) => {
    await measure(url) // The first visit makes the smaller pictures. In use, the CDN has them.
    const runs = [await measure(url), await measure(url), await measure(url)]
    // The middle of each mark on its own, so one odd reading in one visit doesn't decide.
    const of = (mark: keyof typeof MARKS) => runs.map((r) => r[mark]).sort((a, b) => a - b)[runs.length >> 1]!
    const all = () => ({ lcp: of("lcp"), cls: of("cls"), blocking: of("blocking"), scriptKB: of("scriptKB"), pictureKB: of("pictureKB") })
    let middle = all()
    // On a busy machine the same page blocks for 100 ms in one visit and 250 in the next. Seven visits then decide, against the same marks.
    if (Object.entries(MARKS).some(([mark, most]) => middle[mark as keyof typeof MARKS] > most)) { for (let i = 0; i < 4; i++) runs.push(await measure(url)); middle = all() }
    process.stdout.write(`${name}: ${JSON.stringify(middle)}, blocking in each visit ${runs.map((r) => r.blocking).join(", ")}\n`)
    for (const mark of Object.keys(MARKS) as (keyof typeof MARKS)[]) expect(middle[mark], mark).toBeLessThanOrEqual(MARKS[mark])
    expect(middle.lcp).toBeGreaterThan(0)
  }, 90_000) // Eight slow visits take 35 seconds or more. This is only how long the measuring may take.
})

describe("the main picture of a product page", () => {
  it.each([["a usual phone", 390, 2], ["a sharper phone", 412, 2.625], ["a small tablet", 768, 2]])("is fetched once, no larger than %s can show", async (_, width, dots) => {
    for (const url of [product, `${studio}/products/paint`, "http://spring.localhost:3100/gh/en/products/paint"]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: dots, serviceWorkers: "block" }), page = await context.newPage()
      await page.goto(url, { waitUntil: "load" })
      const seen = await page.locator('img[fetchpriority="high"]').evaluate((img: HTMLImageElement) => {
        const at = /\/media\/(\d+)\//, file = img.currentSrc.split("/").at(-1)!
        return { shown: img.getBoundingClientRect().width, got: performance.getEntriesByType("resource").filter((e) => e.name.endsWith(`/${file}`)).map((e) => Number(at.exec(e.name)?.[1])).filter((w) => w > 240) }
      })
      expect(seen.got, url).toHaveLength(1)
      // Two dots for each point are enough. Sharper than that, nobody sees it, and everybody waits for it.
      expect(seen.got[0]! / seen.shown, url).toBeGreaterThan(1.9); expect(seen.got[0]! / seen.shown, url).toBeLessThan(2.7)
      await context.close()
    }
  }, 60_000)
})

/** The owner's targets of 31 December 2026, in ms: pages under 2.5 seconds, a step about 1 second and 2 at most. A step's middle visit must keep to the first number, and every visit's step to the second. */
const PAGE = 2500, STEP = 1000, STEP_MOST = 2000
describe("buying on a mid-range phone, with a Medusa as slow as the real one", () => {
  it("shows the basket, and each step of the checkout, in time", async () => {
    const runs: Record<string, number>[] = []
    for (let i = 0; i < 4; i++) {
      const { context, page } = await slowPhone(), took: Record<string, number> = {}
      page.setDefaultTimeout(20_000)
      // From the press itself: to the goods in the panel, or to the next page's main content.
      await page.addInitScript(() => {
        addEventListener("submit", () => sessionStorage.setItem("pressed", String(Date.now())), true)
        new MutationObserver(() => { if (document.querySelector("dialog.tray li")) (window as unknown as { shown?: number }).shown ??= Date.now() }).observe(document, { childList: true, subtree: true })
      })
      const main = () => page.evaluate(() => new Promise<{ lcp: number; since: number }>((done) => {
        let lcp = 0; new PerformanceObserver((l) => { lcp = l.getEntries().at(-1)!.startTime }).observe({ type: "largest-contentful-paint", buffered: true })
        setTimeout(() => done({ lcp, since: performance.timeOrigin + lcp - Number(sessionStorage.getItem("pressed")) }), 1000)
      }))
      await page.goto(product); await page.waitForTimeout(1000)
      await page.getByRole("button", { name: "Add to basket" }).first().click({ noWaitAfter: true }); await page.locator("dialog.tray li").first().waitFor()
      took["add to basket"] = await page.evaluate(() => (window as unknown as { shown: number }).shown - Number(sessionStorage.getItem("pressed")))
      for (const step of ["basket", "checkout"]) { await page.goto(`${home}/${step}`); took[`${step} page`] = (await main()).lcp }
      const form = page.locator('form[action$="save-address"]')
      for (const [name, value] of Object.entries({ name: "Ama Test", phone: "+233 20 000 0000", email: "ama@example.test", address_1: "1 Test Street", city: "Accra" })) await form.locator(`[name=${name}]`).fill(value)
      await form.locator("[name=province]").selectOption("Greater Accra")
      await form.locator("button").last().click({ noWaitAfter: true }); await page.waitForURL("**/checkout/delivery"); took["after the address"] = (await main()).since
      await page.locator("label:has(input[name=option])").first().click()
      await page.locator('form[action$="save-delivery"] button').last().click({ noWaitAfter: true }); await page.waitForURL("**/checkout/pay"); took["after the delivery"] = (await main()).since
      await context.close()
      if (i) runs.push(took) // The first visit warms the server up.
    }
    for (const name of Object.keys(runs[0]!)) {
      const all = runs.map((r) => Math.round(r[name]!)).sort((a, b) => a - b), middle = all[all.length >> 1]!, whole = name.endsWith("page")
      process.stdout.write(`${name}: ${all.join(", ")} ms\n`)
      expect(all[0], name).toBeGreaterThan(0)
      expect(middle, name).toBeLessThanOrEqual(whole ? PAGE : STEP)
      if (!whole) expect(all.at(-1), name).toBeLessThanOrEqual(STEP_MOST)
    }
  }, 120_000)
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

  it("offers nothing to install on this phone until the browser does, and tells an iPhone how", async () => {
    // Chrome with the one property that only Apple's browsers have.
    const apple = await browser.newContext({ ...PHONE, serviceWorkers: "block" }), at = await apple.newPage(), hint = at.locator("text=Add to Home Screen")
    await at.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: false }))
    const look = async () => { await at.goto(home); await at.waitForLoadState("networkidle"); expect(await hint.count()).toBe(0); await at.locator('main a[href*="/products/"]:visible').first().click(); await at.waitForURL("**/products/**") }
    await look(); await hint.waitFor()
    await at.click("text=Not now"); expect(await hint.count()).toBe(0)
    await look(); await at.waitForTimeout(500); expect(await hint.count()).toBe(0)
    await apple.close()
  })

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
    await page.click("text=Add to basket"); await page.waitForSelector("dialog.tray li"); await page.goto(`${home}/basket`)
    await page.goto(`${home}/checkout`); await page.goto(`${home}/search?q=paint`); await page.waitForTimeout(2500)
    expect((await keptPages()).sort()).toEqual(["/shop/gh/en", "/shop/gh/en/products/paint"])
  })

  it("keeps the pictures of the pages it keeps", async () => {
    await page.goto(product); await page.waitForTimeout(1000)
    expect(await page.evaluate(async () => (await (await caches.open("sf:north:pictures-1")).keys()).length)).toBeGreaterThan(0)
  })

  it("stays out of the way when somebody comes back from signing in or paying", async () => {
    expect((await page.goto(home))?.fromServiceWorker()).toBe(true)
    for (const path of ["/payment/checking", "/account/callback?code=once"]) expect((await page.goto(`${site}/shop${path}`))?.fromServiceWorker(), path).toBe(false)
    expect((await keptPages()).join()).not.toMatch(/account|payment/)
  })

  it("renews a copy, so an old price doesn't come back when the connection goes", async () => {
    const copy = (change: boolean) => page.evaluate(async (change) => {
      const cache = await caches.open("sf:north:pages-1"), had = (await cache.match("/shop/gh/en/products/paint"))!, html = await had.text()
      // As if it was kept eleven minutes ago, when the price was another.
      if (change) { const headers = new Headers(had.headers); headers.set("x-kept-at", new Date(Date.now() - 660_000).toISOString()); await cache.put("/shop/gh/en/products/paint", new Response(html.replaceAll("120.00", "99.00"), { headers })) }
      return html
    }, change)
    await copy(true); expect(await copy(false)).toContain("99.00")
    await page.goto(product)
    await expect.poll(() => copy(false), { timeout: 10_000 }).not.toContain("99.00")
    expect(await copy(false)).toContain("120.00")
  })

  it("shows a kept product as a copy that can't be ordered", async () => {
    await context.setOffline(true)
    await page.goto(product)
    expect(await page.textContent("h1")).toContain("Paint")
    expect(await page.isVisible("text=This is a saved copy")).toBe(true)
    await page.locator(".app-bar-kept", { hasText: /Saved: .*\d{4}/ }).waitFor()
    // The basket can't be asked for, so the page doesn't say that it is empty.
    expect(await page.locator('a[href$="/basket"] .badge').count()).toBe(0)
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
  /** Some designs keep the search box in the menu on a phone. */
  const openBox = async (on: Page) => { if (!(await on.locator('[role="combobox"]:visible').count())) await on.locator("header button.all").click() }
  const box = () => page.locator('[role="combobox"]:visible').first(), waits = () => page.locator("text=Your search starts when it is back")
  it("runs the last search sent without a connection once it is back", async () => {
    await page.goto(home); await openBox(page); await context.setOffline(true)
    await box().fill("bucket"); await box().press("Enter"); await waits().waitFor()
    // Nothing lies over it: some designs search from a menu that covers the page.
    expect(await waits().evaluate((e) => { const at = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(at.x + at.width / 2, at.y + at.height / 2)) })).toBe(true)
    await openBox(page); await box().fill("paint"); expect(await waits().isVisible()).toBe(false)
    await box().press("Enter"); await waits().waitFor(); expect(page.url()).toBe(home)
    await context.setOffline(false); await page.waitForURL(`${home}/search?q=paint`)
    expect(await page.locator('main a[href*="/products/"]').count()).toBeGreaterThan(0)
  })
  it("leaves a search alone when somebody has typed something else since", async () => {
    await page.goto(home); await openBox(page); await context.setOffline(true)
    await box().fill("paint"); await box().press("Enter"); await waits().waitFor(); await openBox(page); await box().fill("paint br")
    await context.setOffline(false); await page.waitForTimeout(6000) // Longer than it takes to ask again.
    expect(page.url()).toBe(home); expect(await box().inputValue()).toBe("paint br")
  })
  it("searches in a browser that says it is offline when it isn't", async () => {
    const wrong = await browser.newContext({ ...PHONE, serviceWorkers: "block" }), at = await wrong.newPage()
    await at.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false }))
    await at.goto(home); await at.locator(".app-bar-offline").waitFor(); await openBox(at)
    const field = at.locator('[role="combobox"]:visible').first(); await field.fill("paint"); await field.press("Enter")
    await at.waitForURL(`${home}/search?q=paint`); await wrong.close()
  })
  it("runs from its kept files alone, so a saved copy still looks right", async () => {
    await context.setOffline(true)
    await page.goto(product)
    expect(await page.evaluate(() => getComputedStyle(document.body).margin)).toBe("0px")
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

describe("pictures that were taken down", () => {
  const broken = (page: Page) => page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).length)
  it("leave the empty picture box, and never the browser's broken-picture sign", async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: "block" }), page = await context.newPage()
    await context.route("**/media/**", (r) => r.fulfill({ status: 404 }))
    // Once without waiting for scripts, and once with pictures that fail long after them.
    for (const late of [false, true]) {
      if (late) { await context.unroute("**/media/**"); await context.route("**/media/**", async (r) => { await new Promise((go) => setTimeout(go, 1500)); await r.fulfill({ status: 404 }) }) }
      for (const url of [home, product, `${home}/categories/paints`, studio, `${studio}/products/paint`]) {
        await page.goto(url); await page.locator("main span.pic:visible").first().waitFor()
        await expect.poll(() => broken(page), { message: url }).toBe(0)
      }
    }
    await page.goto(product); await page.click("text=Add to basket"); await page.locator("dialog.tray li span.pic").waitFor()
    await page.goto(`${home}/basket`); await page.locator(".bag span.pic").first().waitFor(); expect(await broken(page)).toBe(0)
    await page.goto(`${home}/checkout`); await page.locator("main span.pic").first().waitFor({ state: "attached" }); expect(await broken(page)).toBe(0)
    await context.close()
  }, 60_000)
  it("go from a phone that kept them, after a day", async () => {
    const context = await browser.newContext(PHONE), page = await context.newPage()
    await page.goto(home); await page.evaluate(() => navigator.serviceWorker.ready.then(() => {})); await page.waitForTimeout(500)
    const { resizedPath } = await import("@/media/address"), { parseStorefronts } = await import("@/lib/config"), { readFileSync } = await import("node:fs")
    process.env.SESSION_SECRET = "test-only"
    const north = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))[0]!, path = (name: string) => resizedPath(north, 400, `http://127.0.0.1:4950/${name}.jpg`)
    // Kept two days ago: one that is gone since, one that is still there.
    const has = (at: string) => page.evaluate(async (at) => (await (await caches.open("sf:north:pictures-1")).match(at))?.headers.get("x-old") ?? null, at)
    for (const at of [path("gone"), path("photo-1")]) {
      await page.evaluate(async (at) => (await caches.open("sf:north:pictures-1")).put(at, new Response("old", { headers: { "content-type": "image/webp", "x-old": "yes", date: new Date(Date.now() - 2 * 86_400_000).toUTCString() } })), at)
      expect(await page.evaluate(async (at) => (await fetch(at)).text(), at)).toBe("old")
      await expect.poll(() => has(at), { timeout: 10_000 }).toBeNull()
    }
    const left = await page.evaluate(async ([a, b]) => { const c = await caches.open("sf:north:pictures-1"); return [!!(await c.match(a!)), !!(await c.match(b!))] }, [path("gone"), path("photo-1")])
    expect(left).toEqual([false, true])
    await context.close()
  })
})

it("sends a picture that can't be resized to its own site, and refuses made-up addresses", async () => {
  const { resizedPath } = await import("@/media/address"), { parseStorefronts } = await import("@/lib/config"), { readFileSync } = await import("node:fs")
  process.env.SESSION_SECRET = "test-only"
  const north = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))[0]!
  const get = (path: string, headers = {}) => fetch(`http://127.0.0.1:4000${path}`, { redirect: "manual", headers })
  const good = await get(resizedPath(north, 400, "http://127.0.0.1:4950/photo-1.jpg"))
  expect([good.status, good.headers.get("content-type")]).toEqual([200, "image/webp"])
  // No longer than two days in all, so that a picture that was taken down doesn't stay in copies.
  expect(good.headers.get("cache-control")).toBe("public, max-age=86400, stale-while-revalidate=86400")
  const again = await get(resizedPath(north, 400, "http://127.0.0.1:4950/photo-1.jpg"), { "if-none-match": `W/${good.headers.get("etag")}` })
  expect([again.status, again.headers.get("etag"), await again.text()]).toEqual([304, good.headers.get("etag"), ""])
  const gone = await get(resizedPath(north, 400, "http://127.0.0.1:4950/gone.jpg"))
  expect([gone.status, gone.headers.get("location")]).toEqual([404, null])
  const strange = await get(resizedPath(north, 400, "http://127.0.0.1:4950/not-a-picture.jpg"))
  expect([strange.status, strange.headers.get("location")]).toEqual([307, "http://127.0.0.1:4950/not-a-picture.jpg"])
  // While the picture's site is away, nobody loses the copy they hold.
  const held = await get(resizedPath(north, 400, "http://127.0.0.1:4950/not-a-picture.jpg"), { "if-none-match": '"0123456789abcdefghijkl"' })
  expect(held.status).toBe(304)
  expect((await get(resizedPath(north, 400, "http://127.0.0.1:4950/photo-1.jpg").replace("/400/", "/640/"))).status).toBe(404)
})
