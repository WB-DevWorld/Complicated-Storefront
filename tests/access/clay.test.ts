// What only the clay design does: its own product page (src/themes/clay), the row of categories above the lists, and the basket's sum in the header.
import { cpSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "clay" })
  shop.back.state.categories.push({ id: "c_paint", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }, { id: "c_tools", name: "Tools", handle: "tools", parent_category_id: null, rank: 1 })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it("draws its own product page, with the shop's promises beside the product", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products/paint`)
  const product = page.locator("article.product")
  expect(await product.getAttribute("data-pictures")).toBe("staggered")
  expect(await product.locator("h1").count()).toBe(1)
  expect(await product.locator(".worth .price").innerText()).toMatch(/\d/)
  expect(await product.locator(".promises").innerText()).toContain("Test delivery")
  await page.close()
})
it("says in the header what the basket comes to", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), name = page.locator(".tobasket .name")
  await page.goto(`${site}/shop/gh/en/products/paint`)
  await expect.poll(() => name.innerText(), { timeout: 8000 }).toBe("Basket")
  await page.locator('form.buy .go button:not([name="now"])').first().click()
  const total = page.locator(".tray footer .price").last()
  await total.waitFor()
  expect(await name.innerText()).toBe(await total.innerText())
  await page.close()
})
it.each([390, 820, 1280])("leads from every list to the main categories, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  for (const path of ["products", "search?q=paint"]) {
    await page.goto(`${site}/shop/gh/en/${path}`)
    expect(await page.locator('main .subs a[href*="/categories/"]').count(), path).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
  await page.close()
})
