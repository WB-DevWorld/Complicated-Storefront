// What only the clay design does: its own product page (src/themes/clay), the row of categories above the lists, and the basket's sum in the header.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, someArticles, startShop } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "clay", content: await someArticles() })
  shop.back.state.categories.push({ id: "c_paint", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }, { id: "c_tools", name: "Tools", handle: "tools", parent_category_id: null, rank: 1 })
  const one = (id: string, title: string, price: number, metadata: object) => ({ id, external_id: id, title, handle: id, description: "<p>Fired twice.</p>", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [], options: [], metadata,
    variants: [{ id: `v_${id}`, title: "One", sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: 9, options: [], prices: [], calculated_price: { calculated_amount: price, currency_code: "ghs" } }] })
  shop.back.state.more.push(one("bowl", "Bowl", 40, { cetech_related: { needs: ["spoon", "nowhere", "mat"] }, cetech_model: "B-7", cetech_key_features: { en: ["Fired twice", "Goes in the oven"] }, cetech_questions: [{ question: "Is it heavy?", answer: "No." }] }), one("spoon", "Spoon", 10, {}), one("mat", "Mat", 25, {}))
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
it("shows what the PIM says about a product, and nothing twice", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products/bowl`)
  expect(await page.locator("#specs").innerText()).toContain("B-7")
  expect(await page.locator("#features li").allInnerTexts()).toEqual(["Goes in the oven"]) // The description says the other.
  await page.locator("#questions summary").click()
  expect(await page.locator("#questions").innerText()).toContain("No.")
  await page.goto(`${site}/shop/gh/en/products/spoon`)
  expect(await page.locator(":is(.together, #features, #questions, #specs)").count()).toBe(0)
  await page.close()
})
it("says no fact twice, and leaves out a size that says nothing", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), bowl = shop.back.state.more.find((p: { id: string }) => p.id === "bowl"), before = bowl.metadata
  bowl.metadata = { ...before, cetech_applications: ["Soup", "Rice"], cetech_specifications: [{ name: "Size", value: "One" }, { name: "Application", value: "Soup, Rice" }, { name: "Material", value: "Clay" }] }
  await page.goto(`${site}/shop/gh/en/products/bowl?again`)
  await expect.poll(async () => { await page.reload(); return page.locator("#specs th").allInnerTexts() }, { timeout: 15_000 }).toEqual(["Model", "Application", "Material"])
  bowl.metadata = before
  await page.close()
})
it.each([390, 820, 1280])("puts the long facts and the delivery under the product, beside each other where there is room, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products/bowl`)
  const box = async (name: string) => (await page.locator(name).first().boundingBox())!
  const specs = await box("#specs"), sending = await box(".further .sending"), told = await box(".told")
  expect(specs.y).toBeGreaterThanOrEqual(told.y + told.height)
  if (width < 700) expect(sending.y).toBeGreaterThan(specs.y + specs.height - 1)
  else expect([sending.x > specs.x + specs.width - 1, Math.abs(sending.y - specs.y) < 2]).toEqual([true, true])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.evaluate(axe.source)
  expect(await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run(".further")).violations.map((v) => v.id))).toEqual([])
  await page.close()
})
it.each([390, 1280])("puts what goes together in the basket at once, without what was left out, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products/bowl`)
  const part = page.locator(".together"), sum = part.locator(".comes .price")
  await expect.poll(() => sum.innerText()).toContain("75.00")
  // A press before the page's scripts are ready is undone by React, box and sum alike, so press until it stays.
  const spoon = part.getByLabel(/^Spoon/)
  await expect.poll(async () => { if (await spoon.isChecked()) { await spoon.focus(); await page.keyboard.press("Space") } return sum.innerText() }).toContain("65.00")
  expect(await spoon.isChecked()).toBe(false)
  await page.evaluate(axe.source)
  expect(await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run(".together")).violations.map((v) => v.id))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const from = shop.back.state.calls.length
  await part.getByRole("button", { name: "Add to basket together" }).click()
  await page.locator(".tray footer .price").last().waitFor()
  // Both in the one question that makes the basket.
  expect(shop.back.state.calls.slice(from).filter((c) => c.method === "POST").map((c) => [c.path, c.body.items?.map((i: { variant_id: string }) => i.variant_id)])).toEqual([["/store/carts", ["v_bowl", "v_mat"]]])
  await page.close()
})
it("opens with one of its products where a banner has no photograph", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  shop.back.state.more.at(-1).thumbnail = "https://127.0.0.1:9/mat.webp"
  await page.goto(`${site}/shop/gh/en`)
  const banner = page.locator(".opening .banner").first(), words = (await banner.locator("h2").boundingBox())!, picture = (await banner.locator(".still .pic").boundingBox())!
  expect(picture.y + picture.height).toBeLessThanOrEqual(words.y)
  await page.close()
})
it("lists articles as rows with one link each, and shows the others beside an article", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  for (const path of ["", "/articles"]) {
    await page.goto(`${site}/shop/gh/en${path}`)
    const row = page.locator(".story").first()
    expect(await row.getByRole("link").count(), path).toBe(1)
    expect(await row.locator(".button").innerText(), path).toBe("Continue reading")
  }
  // The button is only drawn. The link of the title covers it, so a press on it opens the article.
  const button = (await page.locator(".story .button").first().boundingBox())!, name = await page.locator(".story h2").first().innerText()
  await page.mouse.click(button.x + 10, button.y + 10)
  await expect.poll(() => page.locator("h1").innerText()).toBe(name)
  const text = (await page.locator(".reading").boundingBox())!, more = page.locator(".reading ~ .section")
  if (await more.count()) expect((await more.boundingBox())!.x).toBeGreaterThan(text.x + text.width - 1)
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
it.each([390, 1280])("keeps the basket a table for everybody, with the way on in sight, %i wide", async (width) => {
  const context = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: "block" }); context.setDefaultTimeout(6000)
  const page = await context.newPage()
  for (const id of ["bowl", "mat"]) { await page.goto(`${site}/shop/gh/en/products/${id}`); await page.locator('form.buy .go button:not([name="now"])').first().click(); await page.locator(".tray footer .price").last().waitFor() }
  await page.goto(`${site}/shop/gh/en/basket`)
  const table = page.getByRole("table")
  expect(await table.getByRole("columnheader").count()).toBe(5); expect(await table.getByRole("row").count()).toBe(3); expect(await table.getByRole("cell").count()).toBe(10)
  const on = await page.getByRole("main").getByRole("link", { name: "Checkout", exact: true }).filter({ visible: true }).first().boundingBox()
  expect(on!.y + on!.height).toBeLessThanOrEqual(844)
  await page.evaluate(axe.source)
  expect(await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run("main")).violations.map((v) => v.id))).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  const total = page.locator(".reckon .all .price"), before = await total.innerText()
  await table.getByRole("button", { name: /^Remove/ }).last().click()
  await expect.poll(() => table.getByRole("row").count()).toBe(2); expect(await total.innerText()).not.toBe(before)
  await context.close()
})
it.each([[390, true], [1280, false]])("puts every product on a plate of its own: the name is the link, all of the plate leads there, and the handle does the rest, %i wide", async (width, touch) => {
  const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch }), page = await context.newPage()
  for (const path of ["", "/products", "/search?q=bowl", "/saved?p=bowl,spoon", "/basket"]) {
    await page.goto(`${site}/shop/gh/en${path}`); await page.locator("main .plate").first().waitFor()
    expect(await page.locator("main .card:not(.plate, [aria-hidden] *)").count(), path).toBe(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
  await page.goto(`${site}/shop/gh/en/products`)
  const plate = page.locator(".plate").filter({ hasText: "Spoon" }), add = plate.locator(".act button")
  expect(await plate.getByRole("link", { name: "Spoon", exact: true }).count()).toBe(1)
  if (!touch) { expect(await add.evaluate((e) => getComputedStyle(e.closest(".act")!).opacity)).toBe("0"); await plate.hover() }
  await expect.poll(() => add.evaluate((e) => getComputedStyle(e.closest(".act")!).opacity)).toBe("1")
  const box = (await add.boundingBox())!, name = (await plate.locator("h3").boundingBox())!, price = (await plate.locator(".price").boundingBox())!
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
  expect(name.y).toBeLessThan(price.y); if (touch) expect(price.x + price.width).toBeLessThanOrEqual(box.x)
  await page.evaluate(axe.source)
  expect(await page.evaluate(async () => (await (window as unknown as { axe: typeof axe }).axe.run(".plates")).violations.map((v) => v.id))).toEqual([])
  // A mark, such as "Out of stock", never lies over the name, however long that is, nor under the handle, in any language or font.
  for (const [said, font] of [["−8%", ""], ["Out of stock", ""], ["Rupture de stock", ""], ["Rupture de stock", "monospace"]] as const) expect(await plate.evaluate((e, [said, font]) => {
    const mark = Object.assign(document.createElement("strong"), { className: "mark none", textContent: said }), link = e.querySelector("h3 a")!, was = link.textContent
    mark.style.fontFamily = font; e.append(mark); link.textContent = "Clamping bristle paint brush with a long handle"
    const words = document.createRange(); words.selectNodeContents(link)
    const m = mark.getBoundingClientRect(), hits = (r: DOMRect) => r.left < m.right - 1 && r.right > m.left + 1 && r.top < m.bottom - 1 && r.bottom > m.top + 1
    const found = [...words.getClientRects(), ...[...e.querySelectorAll(".handle, .price")].map((x) => x.getBoundingClientRect())].filter(hits).length
    mark.remove(); link.textContent = was
    return found
  }, [said, font] as const), `${said} ${font}`).toBe(0)
  const { x, y } = (await plate.locator(".pics").boundingBox())!
  await page.mouse.click(x + 5, y + 5); await page.waitForURL(/\/products\/spoon$/)
  await context.close()
})
