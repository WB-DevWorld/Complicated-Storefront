// A control that can do nothing more says why, what is put aside stays in reach, and a message is never where nobody
// can read it. From a test in which people who had never seen another shop of ours used it without help.
import { cpSync } from "node:fs"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop } from "../web/start"

const home = `${site}/shop/gh/en`
let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop()
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

async function opened(path: string, width = 390): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" }), page = await context.newPage()
  page.setDefaultTimeout(8_000)
  await page.goto(home + path, { waitUntil: "networkidle" })
  return { page, context }
}
/** What lies on top in the middle of something on the screen. */
const onTop = (page: Page, what: string) => page.locator(what).evaluate((e) => { const b = e.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return e === top || e.contains(top) })

it("says how many there are when + can't go on", async () => {
  const { page, context } = await opened("/products/paint", 1280)
  await page.fill('.buy input[name="quantity"]', "20"); await page.click(".buy .count button:last-of-type")
  await page.locator(".said", { hasText: "You can order 20 of this at most right now." }).waitFor()
  expect(await page.inputValue('.buy input[name="quantity"]')).toBe("20")
  await context.close()
})

it("shows a message over the quick view, where it can be read and closed", async () => {
  const { page, context } = await opened("/products", 1280)
  await page.locator('a[data-quick][href$="/products/paint"]').first().dispatchEvent("click")
  await page.fill('dialog input[name="quantity"]', "20"); await page.click("dialog .count button:last-of-type")
  await page.locator(".said p", { hasText: "at most right now" }).waitFor()
  expect(await onTop(page, ".said p button")).toBe(true)
  await page.click(".said p button"); expect(await page.locator(".said p").count()).toBe(0)
  await context.close()
})

it("says when something leaves a list, and when a full comparison lets the first one go", async () => {
  const { page, context } = await opened("/products/paint"), press = () => page.click(".product .keep .beside")
  await press(); await page.locator(".said", { hasText: "Ready to compare." }).waitFor()
  await press(); await page.locator(".said", { hasText: "Taken off the list." }).waitFor()
  await page.evaluate(() => { const key = Object.keys(localStorage).find((k) => k.endsWith("_compare"))!; localStorage.setItem(key, JSON.stringify(["a", "b", "c", "d"])) })
  await page.reload({ waitUntil: "networkidle" })
  await press(); await page.locator(".said", { hasText: "the one you chose first made way" }).waitFor()
  await context.close()
})

it("leads from the saved products to those that are compared", async () => {
  const { page, context } = await opened("/products/paint")
  await page.click(".product .keep .beside")
  await page.goto(`${home}/saved`, { waitUntil: "networkidle" })
  await Promise.all([page.waitForURL(/\/compare/), page.click('main a[href$="/compare"]')])
  await page.waitForSelector("tbody")
  await context.close()
})

it("covers nothing at the end of a page with the offer to install, and doesn't ask while a form is filled in", async () => {
  const { page, context } = await opened("/products")
  const offer = () => page.evaluate(() => { dispatchEvent(Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => {} })) })
  await offer(); await page.locator(".app-bar button").first().waitFor()
  const bar = async () => (await page.locator(".app-bar button").first().locator("..").boundingBox())!
  // In sight at once, above the bottom bar.
  const at = await bar(), dock = (await page.locator(".dock").boundingBox())!
  expect(at.y).toBeGreaterThan(600); expect(at.y + at.height).toBeLessThanOrEqual(dock.y + 1); expect(at.width).toBe(390)
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  const last = await page.locator(".foot :is(a, p)").evaluateAll((all) => Math.max(...all.filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect().bottom)))
  expect(last).toBeLessThanOrEqual((await bar()).y + 1)
  await page.goto(`${home}/quick-order`, { waitUntil: "networkidle" }); await offer()
  await page.waitForTimeout(300); expect(await page.locator(".app-bar button").count()).toBe(0)
  await context.close()
})

it("keeps \"Not now\" readable on its dark band in a design that colours such buttons itself", async () => {
  await shop.stop(); shop = await startShop({ design: "atlas" })
  const { page, context } = await opened("/products")
  await page.evaluate(() => { dispatchEvent(Object.assign(new Event("beforeinstallprompt", { cancelable: true }), { prompt: async () => {} })) })
  const no = page.locator(".app-bar button.plain"); await no.waitFor()
  const colours = () => no.evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor])
  expect(await colours()).toEqual(["rgb(255, 255, 255)", "rgba(0, 0, 0, 0)"])
  await context.close()
})
