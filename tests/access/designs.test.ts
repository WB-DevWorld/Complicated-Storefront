// Every design a shop can choose, on a phone and a wide screen, checked as pages.test.ts checks the first one.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { site, someTexts, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const SCREENS = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 1000, height: 800 }, { width: 1440, height: 900 }]
const PAGES = ["", "/categories", "/categories/paint", "/products/paint", "/articles", "/articles/choose-a-brush", "/articles/paint-sizes", "/articles/topics/painting", "/pages/spring", "/basket"]
let browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

it.each(designNames.filter((d) => d !== "market"))("%s can be read, used and fitted on every screen", async (design) => {
  const shop = await startShop({ design, content: await someTexts(), record: { discountCodes: true } }), found: string[] = []
  try {
    shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0, description: "Paint for walls." }, { id: "c_2", name: "Wood paint", handle: "wood-paint", parent_category_id: "c_1", rank: 0 }]
    shop.back.state.more = [{ id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [{ id: "c_1", name: "Paint", handle: "paint" }], metadata: { cetech_brand: "Odd" }, options: [], variants: [{ id: "v_b", title: "One", sku: "B", manage_inventory: true, allow_backorder: false, inventory_quantity: 0, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } }] }]
    for (const viewport of SCREENS) {
      const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      for (const path of PAGES) {
        const where = `${design}, ${viewport.width}px, ${path || "home"}`
        expect((await page.goto(`${site}/shop/gh/en${path}`))?.status(), where).toBe(200)
        expect(await page.getAttribute("html", "data-design")).toBe(design)
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (over > 0) found.push(`${where}: ${over}px too wide`)
        await page.evaluate(axe.source)
        const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
        found.push(...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}`)))
      }
      await context.close()
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 60_000)
