// What only the bloom design does: its own product page (src/themes/bloom), and a product's picture on a banner without a photo.
import { cpSync, readFileSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import axe from "axe-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { shopsFile, site, startShop } from "../web/start"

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
it("says at the bottom of every page where the shop is, when it is open and where else to follow it, once staff gave that", async () => {
  await shop.stop()
  const place = { address: "1 Test Road, Accra", hours: [{ days: ["mon", "tue", "wed", "thu", "fri"], from: "08:00", to: "17:30" }] }
  const { brand } = JSON.parse(readFileSync(shopsFile({ design: "bloom" }), "utf8"))[0]
  shop = await startShop({ design: "bloom", record: { signals: { place }, brand: { ...brand, sameAs: ["https://www.facebook.com/north", "https://x.com/north"] } } })
  for (const viewport of [{ width: 320, height: 640 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport })
    await page.goto(`${site}/shop/gh/en/basket`)
    const words = await page.locator("footer.foot .comeby").innerText()
    expect(words).toMatch(/Visit us\s+1 Test Road, Accra\s+Mon – Fri: 8:00 AM – 5:30 PM\s+Sat, Sun: Closed\s+Get directions/)
    expect(await page.locator("footer.foot .others a").allInnerTexts()).toEqual(["Facebook", "X"])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await page.evaluate(axe.source)
    expect(await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run("footer.foot")).violations.map((v) => v.id))).toEqual([])
    await page.close()
  }
})
it.each([390, 1280])("puts products on the design's own card wherever they stand, with the way into the basket in sight, %i wide", async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" }), page = await context.newPage()
  const row = page.locator(".rail:not([aria-hidden])")
  for (const path of ["", "/products", "/search?q=zzqqx", "/basket", "/saved?p=prod_1"]) {
    await page.goto(`${site}/shop/gh/en${path}`); await page.locator("main .ware").first().waitFor()
    expect(await page.locator("main .card:not(.ware, [aria-hidden] *)").count(), path).toBe(0)
    for (const button of await page.locator("main .ware .act").all()) expect(await button.evaluate((e) => getComputedStyle(e).opacity), path).toBe("1")
    for (const one of await row.locator(".ware").all()) expect(await one.evaluate((e) => [...e.querySelectorAll(".tell, .doing, .act")].filter((x) => x.scrollWidth > x.clientWidth + 1).length), path).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
  await page.goto(`${site}/shop/gh/en`)
  expect(await page.locator("main .ware .fresh").first().isVisible()).toBe(true)
  await context.close()
})
it.each([360, 390, 1280])("keeps the words on a card's button on one line, also in French, %i wide with a mouse", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products`)
  const card = page.locator("main .ware").first(), words = card.locator(".act button > span").first()
  const lines = (say: string) => words.evaluate((e, say) => { e.textContent = say; const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size }, say)
  for (const say of ["Add to basket", "Ajouter au panier"]) expect(await lines(say), say).toBe(1)
  // Nothing on the card covers another button of it.
  await card.hover()
  for (const button of [".nearlook", ".peek button:not(.beside)", ".peek .beside"]) await card.locator(button).click({ trial: true, timeout: 5000 })
  await page.close()
})
