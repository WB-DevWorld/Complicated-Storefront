// What only the bloom design does: its own product page (src/themes/bloom), and a product's picture on a banner without a photo.
import { cpSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "bloom" })
  shop.back.state.facts = { cetech_model: "WP-4", cetech_applications: ["Walls", "Ceilings"], cetech_key_features: { "en-GH": ["Dries in an hour", "No smell"] }, cetech_questions: [{ question: "Is it washable?", answer: "Yes." }] }
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it("says what the product's record says, without scripts", async () => {
  const page = await browser.newPage({ javaScriptEnabled: false })
  await page.goto(`${site}/shop/gh/en/products/paint`)
  const product = page.locator("article.product")
  expect(await product.locator("h1").count()).toBe(1)
  expect(await product.locator(".brief").innerText()).toMatch(/^Good.*paint$/)
  expect(await product.locator(".points li").allInnerTexts()).toEqual(["Dries in an hour", "No smell"])
  await page.locator("#specs button").first().click()
  expect(await page.locator("#specs-panel").innerText()).toMatch(/Model\s+WP-4[\s\S]*Made for\s+Walls, Ceilings/)
  await page.keyboard.press("Escape")
  await page.locator("#questions button").first().click()
  expect(await page.locator("#questions-panel").innerText()).toContain("Is it washable?")
  await page.close()
})
it("shares the public address, and only by plain links", async () => {
  const page = await browser.newPage()
  await page.goto(`${site}/shop/gh/en/products/paint`)
  const links = await page.locator(".share a").evaluateAll((all) => all.map((a) => decodeURIComponent((a as HTMLAnchorElement).href)))
  expect(links).toHaveLength(4)
  for (const link of links) expect(link).toContain("/gh/en/products/paint")
  await page.close()
})
it.each([390, 820, 1280])("puts the key points under the picture, or under the panel on a phone, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products/paint`)
  const [picture, panel, points] = await Promise.all([".gallery", ".deal", ".points"].map(async (part) => (await page.locator(`article.product ${part}`).boundingBox())!))
  expect(points!.y).toBeGreaterThanOrEqual(picture!.y + picture!.height)
  if (width < 700) expect(points!.y).toBeGreaterThanOrEqual(panel!.y + panel!.height)
  else expect(points!.x + points!.width).toBeLessThanOrEqual(panel!.x)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.close()
})
it("leads from the menu to the search, without scripts", async () => {
  const page = await browser.newPage({ javaScriptEnabled: false, reducedMotion: "reduce", viewport: { width: 390, height: 844 } })
  await page.goto(`${site}/shop/gh/en`)
  await page.locator(".bar [popovertarget=menu]").click()
  await page.locator("#menu .seek").click()
  expect(await page.locator("#menu").isVisible()).toBe(false)
  await page.locator("#find input").first().fill("paint")
  await page.keyboard.press("Enter")
  await page.waitForURL(/search\?q=paint/)
  await page.close()
})
