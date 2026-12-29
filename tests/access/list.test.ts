// Filters, order and the way back on a list of products, on a phone and on a computer. The usual page and the one of a theme that draws its own. LIST_DESIGN=volt tries another design.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { site, startShop } from "../web/start"

let browser: Browser, shop: Awaited<ReturnType<typeof startShop>>
const AUTHORS = ["Ama Boateng", "Efua Sarpong", "Émile Faure", "Kofi Mensah"]
const thing = (n: number) => ({ id: `prod_t${n}`, title: `Tin ${n}`, handle: `tin-${n}`, description: "", thumbnail: null, images: [], created_at: `2026-01-${String(n).padStart(2, "0")}`, options: [], categories: [{ id: "c_1", name: "Paint", handle: "paint" }],
  metadata: { cetech_brand: n % 2 ? "Odd" : "Even", cetech_specifications: [{ name: "Brand", value: n > 15 ? "Own" : "Other" }, { code: "author", name: "Author", value: n === 1 ? "Ama Boateng and Kofi Mensah" : AUTHORS[n % 4] }] },
  variants: [{ id: `v_${n}`, title: "One", sku: `T${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: 5, options: [], prices: [], calculated_price: { calculated_amount: 10 + n, currency_code: "ghs" } }] })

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

describe.each(process.env.LIST_DESIGN ? [process.env.LIST_DESIGN] : ["market", "atlas", "volt", "studio", "folio", "clay", "bloom"])("in the design %s", (design) => {
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: design })
  Object.assign(shop.back.state, { own: true, categories: [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }], more: [...Array.from({ length: 28 }, (_, i) => thing(i + 1)), ...[29, 30].map((n) => ({ ...thing(n), categories: [] }))] }) // A brand has a page in a category only when it sells elsewhere too.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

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
  // The newest is Tin 28, so the whole name counts.
  await expect.poll(async () => (await page.locator(".list .card h3").first().textContent())?.trim()).toBe("Tin 2")
  await page.goBack(); await page.waitForURL((u) => u.search === "?brand=Even")
  // The browser changes the address before the page is drawn, and both lists have 14 products, so only the menu says when it is.
  await expect.poll(() => page.locator('.tools select[name="sort"]').inputValue()).toBe("newest")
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
it.runIf(design === "atlas")("opens a product from anywhere on its card, and lets its own buttons be pressed", async () => {
  const { page, errors } = await open(1440, 900, false), card = page.locator(".boxed:has(form[data-add])").first(), to = await card.locator("h3 a").getAttribute("href")
  // The name is the only link to the product, so a screen reader hears it once.
  expect(await card.locator(`a[href="${to}"]:not([data-quick])`).count()).toBe(1)
  await card.hover()
  const hit = (what: string) => card.locator(what).first().evaluate((el) => { const b = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)) })
  expect(await hit(".act button")).toBe(true); expect(await hit(".peek button")).toBe(true); expect(await hit(".peek a")).toBe(true)
  const top = (await card.locator(".boxed-top").boundingBox())!
  await page.mouse.click(top.x + 30, top.y + 120); await page.waitForURL(`**${to}`)
  expect(errors).toEqual([]); await page.context().close()
})
it.runIf(design === "atlas")("shows products in rows for somebody who chose that, also on their next page, and offers a brand in one tap", async () => {
  const { page, errors } = await open(1440, 900, false), goods = page.locator(".goods")
  expect(await goods.getAttribute("data-view")).toBe("grid"); expect(await page.locator(".boxed-facts:visible").count()).toBe(0)
  await page.click('.layouts button[aria-pressed="false"]'); await page.locator('.goods[data-view="rows"]').waitFor(); await page.locator(".boxed .boxed-facts").first().waitFor()
  await page.click('.quickly a:text-is("Odd")'); await said(page, "14 results"); expect(asked(page)).toBe("?brand=Odd"); expect(await goods.getAttribute("data-view")).toBe("rows")
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run("main", { preload: false, runOnly: { type: "tag", values } }), ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([])
  await page.goto(`${site}/shop/gh/en/products`, { waitUntil: "networkidle" }); await page.locator('.goods[data-view="rows"]').waitFor()
  expect(errors).toEqual([])
})
it.runIf(design === "folio")("ends a category with an index of its authors, each with a list of what they wrote", async () => {
  const { page, errors } = await open(1440, 900, false)
  expect(await page.locator(".index dt").allTextContents()).toEqual(["A", "E", "K"])
  // Two people in one text are nobody's name, so that text has no entry.
  expect(await page.locator(".index dd").allTextContents()).toEqual(["Ama Boateng", "Efua Sarpong", "Émile Faure", "Kofi Mensah"])
  // The category's brand pages keep their links here, which search engines follow.
  expect(await page.locator(".inrow a:not([rel])").evaluateAll((all) => all.map((a) => a.getAttribute("href")))).toEqual(["even", "odd"].map((x) => expect.stringMatching(new RegExp(`/categories/paint/${x}$`))))
  await page.click('.index a:text-is("Émile Faure")'); await said(page, "7 results"); expect(asked(page)).toBe("?s.author=%C3%89mile+Faure")
  // Under a list with filters there is no index: it would name people whose books aren't here.
  expect(await page.locator(".index").count()).toBe(0); expect(await page.locator('#filters input[name="s.author"][value="Émile Faure"]').isChecked()).toBe(true)
  expect(errors).toEqual([])
})
it.runIf(design === "volt")("chooses by the main specification in one tap, and lets go of it again", async () => {
  const { page, errors } = await open(390, 844, true), picks = page.locator(".picks")
  expect(await picks.getAttribute("aria-label")).toBe("Brand"); expect(await picks.locator("[aria-current]").textContent()).toBe("All")
  await picks.locator('a:text-is("Own")').click(); await said(page, "13 results"); expect(asked(page)).toBe("?s.Brand=Own")
  // Another one takes its place and does not join it, and what was chosen elsewhere stays.
  await page.selectOption('.tools select[name="sort"]', "name"); await page.waitForURL(/sort=name/)
  await picks.locator('a:text-is("Other")').click(); await said(page, "15 results"); expect(asked(page)).toBe("?sort=name&s.Brand=Other"); expect(await picks.locator("[aria-current]").textContent()).toBe("Other")
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run("main", { preload: false, runOnly: { type: "tag", values } }), ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([])
  await picks.locator('a:text-is("All")').click(); await said(page, "28 results"); expect(asked(page)).toBe("?sort=name")
  expect(errors).toEqual([])
})
it.runIf(design === "clay")("opens one filter at a time over the products, marks those in use, and says which part of the list this is", async () => {
  const { page, errors } = await open(1440, 900, false), parts = page.locator("#filters .part"), top = async () => (await page.locator(".card").first().boundingBox())!.y, before = await top()
  await parts.nth(1).locator("summary").click(); await parts.nth(0).locator("summary").click()
  expect(await page.locator("#filters .part[open]").count()).toBe(1); expect(await top()).toBe(before)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run("main", { preload: false, runOnly: { type: "tag", values } }), ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([])
  await page.goto(`${site}/shop/gh/en/categories/paint?page=2`); expect(await page.textContent(".onto > p")).toBe("25–28 of 28")
  await page.goto(`${site}/shop/gh/en/categories/paint?brand=Even`); expect(await parts.filter({ has: page.locator("summary b") }).locator("summary").allInnerTexts()).toEqual(["Brand1"])
  expect(errors).toEqual([])
})
it.runIf(["volt", "studio"].includes(design))("keeps the filters in sight beside a long list", async () => {
  const { page, errors } = await open(1440, 900, false)
  await page.mouse.wheel(0, 1200); await page.waitForTimeout(400)
  const box = (await page.locator("#filters").boundingBox())!, head = (await page.locator(".top").boundingBox())!
  expect(box.y).toBeGreaterThanOrEqual(head.y + head.height); expect(box.y + box.height).toBeLessThanOrEqual(900)
  expect(errors).toEqual([])
})
it.runIf(design === "studio")("keeps the way to the filters under the header on a phone, and says which products are shown", async () => {
  const { page, errors } = await open(390, 844, true)
  expect(await page.textContent('.tools [role="status"]')).toBe("1–24 of 28 results")
  await page.evaluate(() => scrollTo(0, 1500)); await page.waitForTimeout(300)
  const button = (await page.locator('.tools [popovertarget="filters"]').boundingBox())!, head = (await page.locator(".finder").boundingBox())!
  expect(button.y).toBeGreaterThanOrEqual(head.y + head.height); expect(button.y + button.height).toBeLessThan(200)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run("main", { preload: false, runOnly: { type: "tag", values } }), ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([])
  expect(errors).toEqual([])
})
it.runIf(design === "bloom")("shows how to buy without a mouse over the card, and a closer look with one", async () => {
  const { page, errors } = await open(1440, 900, false), card = page.locator(".ware").first()
  expect(await card.locator(".act button").evaluate((e) => getComputedStyle(e.parentElement!.parentElement!).opacity)).toBe("1")
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run("main", { preload: false, runOnly: { type: "tag", values } }), ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(" | ")}`)).toEqual([])
  await card.locator(".nearlook").click(); await page.locator("dialog.quick[open]").waitFor(); expect(asked(page)).toBe(""); await page.keyboard.press("Escape")
  await card.locator(".act button").click(); await page.locator("dialog.tray[open]").waitFor(); await page.keyboard.press("Escape")
  // Anywhere else on the card leads to the product.
  await card.locator(".cost").click({ force: true }); await page.waitForURL(/\/products\/tin-28$/)
  expect(errors).toEqual([])
})
it.runIf(design !== "market")("filters, sorts and turns pages without scripts", async () => {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false })).newPage()
  await page.goto(`${site}/shop/gh/en/categories/paint`)
  await page.getByRole("link", { name: "Next", exact: true }).click(); expect(asked(page)).toBe("?page=2")
  expect(await page.locator("main").innerText()).toContain({ atlas: "25–28 of 28", folio: "Page 2 of 2" }[design] ?? "Tin 1")
  await unfold(page, 'input[name="brand"]')
  await page.locator('#filters input[name="brand"][value="Even"]').check(); await page.click("#filters .go button"); await said(page, "14 results")
  await page.selectOption('.tools select[name="sort"]', "price-asc"); await page.click(".tools form button"); await page.waitForURL(/sort=price-asc/); expect(await page.locator(".card h3").first().textContent()).toContain("Tin 2")
  expect(new URL(page.url()).searchParams.get("brand")).toBe("Even"); expect(await page.isVisible(".layouts, .perrow")).toBe(false)
})
})
