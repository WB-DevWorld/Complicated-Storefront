// Filters, order and the way back on a list of products, on a phone and on a computer. LIST_DESIGN=volt tries another design.
import { cpSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop } from "../web/start"

let browser: Browser, shop: Awaited<ReturnType<typeof startShop>>
const thing = (n: number) => ({ id: `prod_t${n}`, title: `Tin ${n}`, handle: `tin-${n}`, description: "", thumbnail: null, images: [], created_at: `2026-01-${String(n).padStart(2, "0")}`, options: [], categories: [{ id: "c_1", name: "Paint", handle: "paint" }],
  metadata: { cetech_brand: n % 2 ? "Odd" : "Even", cetech_specifications: [{ name: "Brand", value: n > 15 ? "Own" : "Other" }] },
  variants: [{ id: `v_${n}`, title: "One", sku: `T${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: 5, options: [], prices: [], calculated_price: { calculated_amount: 10 + n, currency_code: "ghs" } }] })

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: process.env.LIST_DESIGN ?? "market" })
  Object.assign(shop.back.state, { own: true, categories: [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }], more: Array.from({ length: 28 }, (_, i) => thing(i + 1)) })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

async function open(width: number, height: number, mobile: boolean) {
  const page = await (await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block", reducedMotion: "reduce" })).newPage(), errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  await page.goto(`${site}/shop/gh/en/categories/paint`, { waitUntil: "networkidle" })
  return { page, errors }
}
// The pottery design has no room for the number on a wide screen.
const said = (page: Page, words: string) => page.locator('.tools [role="status"]', { hasText: words }).waitFor({ state: "attached" })
/** Some designs start with the groups of filters closed. */
async function unfold(page: Page, field: string) {
  const part = page.locator("#filters .part").filter({ has: page.locator(field) })
  if (await part.getAttribute("open") === null) await part.locator("summary").click()
}
const asked = (page: Page) => new URL(page.url()).search

it("filters from a sheet on a phone, sorts at once, and goes back", async () => {
  const { page, errors } = await open(390, 844, true), sheet = page.locator("#filters")
  await said(page, "28 results"); expect(await sheet.isVisible()).toBe(false)
  await page.click('.tools [popovertarget="filters"]'); await sheet.waitFor({ state: "visible" })
  const brand = sheet.locator('input[name="brand"][value="Even"]')
  await unfold(page, 'input[name="brand"]')
  await brand.check()
  // The list is hidden behind the sheet, so a phone waits for the button.
  await page.waitForTimeout(500); expect(asked(page)).toBe("")
  await sheet.locator(".go button").click(); await said(page, "14 results")
  expect(asked(page)).toBe("?brand=Even"); expect(await sheet.isVisible()).toBe(false)
  await page.selectOption('.tools select[name="sort"]', "price-asc"); await page.waitForURL(/sort=price-asc/); await said(page, "14 results")
  expect(await page.locator(".list .card h3").first().textContent()).toContain("Tin 2")
  await page.goBack(); await page.waitForURL((u) => u.search === "?brand=Even"); expect(await page.locator('.tools select[name="sort"]').inputValue()).toBe("newest")
  await page.goBack(); await page.waitForURL((u) => u.search === ""); await said(page, "28 results"); expect(await brand.isChecked()).toBe(false)
  expect(errors).toEqual([])
})
it("applies each choice at once on a computer, also in a specification named like our own group", async () => {
  const { page, errors } = await open(1440, 900, false), own = page.locator('#filters input[name="s.Brand"][value="Own"]')
  await unfold(page, 'input[name="s.Brand"]')
  await own.check(); await said(page, "13 results"); expect(asked(page)).toBe("?s.Brand=Own")
  await page.locator(".used a").first().click(); await said(page, "28 results"); expect(await own.isChecked()).toBe(false)
  await page.goBack(); await said(page, "13 results"); expect(await own.isChecked()).toBe(true)
  expect(errors).toEqual([])
})
