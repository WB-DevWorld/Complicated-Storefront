// The built app in WebKit, the engine of every iPhone browser, with an iPhone's screen. It is not a
// real iPhone: installing, offline use and Apple Pay need one. Get the browser with
// `pnpm exec playwright-core install --with-deps webkit`. With FIREFOX=1 the same runs in Firefox, on a screen as wide as a phone's.
import { type Browser, devices, firefox, type Page, webkit } from "playwright-core"
import { afterAll, beforeAll, beforeEach, afterEach, expect, it } from "vitest"
import { startShop } from "../speed/start"

const FIREFOX = Boolean(process.env.FIREFOX)
const home = "http://company.localhost:4000/shop/gh/en"
let stop: () => void, browser: Browser, page: Page, wrong: string[]

beforeAll(async () => { stop = await startShop(); browser = await (FIREFOX ? firefox : webkit).launch() })
afterAll(async () => { await browser?.close(); stop?.() })
beforeEach(async () => {
  wrong = []
  page = await (await browser.newContext(FIREFOX ? { viewport: { width: 412, height: 915 }, hasTouch: true } : devices["iPhone 15"])).newPage()
  page.on("pageerror", (e) => wrong.push(`error: ${e.message}`))
  page.on("console", (m) => { if (m.type() === "error") wrong.push(`console: ${m.text()}`) })
  page.on("response", (r) => { if (r.status() >= 400) wrong.push(`${r.status()}: ${r.url()}`) })
})
afterEach(() => page.context().close())

it.each([["home", ""], ["product", "/products/paint"], ["category", "/categories/paints"], ["search", "/search?q=paint"]])("the %s page works and fits the screen", async (_, path) => {
  expect((await page.goto(home + path, { waitUntil: "load" }))?.status()).toBe(200)
  await page.locator("main img[srcset]").first().waitFor()
  // Pictures on the screen have loaded, as the small copies.
  await page.waitForFunction(() => { const seen = [...document.querySelectorAll<HTMLImageElement>("main img[srcset]")].filter((i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0 }); return seen.length > 0 && seen.every((i) => i.complete && i.naturalWidth > 0 && i.currentSrc.includes("/shop/media/")) })
  const [wide, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  expect(wide, "nothing to scroll sideways").toBeLessThanOrEqual(screen!)
  expect(wrong).toEqual([])
})

/** The shop asks for its offline worker once a page is idle. Leaving while that runs makes WebKit report an error that no customer sees. */
const settled = async () => { await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined)); await page.waitForLoadState("networkidle") }

it("a product goes into the basket and on to the checkout", async () => {
  await page.goto(`${home}/products/paint`)
  await page.click("text=Add to basket"); await page.waitForSelector("dialog.tray li"); await settled()
  await page.click('dialog.tray footer a[href$="/basket"]'); await page.waitForURL("**/basket")
  expect(await page.textContent("main")).toContain("Paint"); await settled()
  await page.locator('main a[href$="/checkout"]').first().click(); await page.waitForURL("**/checkout")
  await page.locator('main form input[name="email"]').waitFor()
  // Under 16 px, an iPhone zooms the page when a box is tapped.
  const small = await page.locator("main input:visible, main select:visible, main textarea:visible").evaluateAll((all) => all.filter((e) => !["checkbox", "radio"].includes((e as HTMLInputElement).type) && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => (e as HTMLInputElement).name))
  expect(small).toEqual([])
  expect(wrong).toEqual([])
})
