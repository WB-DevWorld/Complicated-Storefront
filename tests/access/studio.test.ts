// What only the studio design does: its header says what the basket comes to, and it has a product page of its own (src/themes/studio).
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, someArticles, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  const { articles } = await someArticles(), [picture, plain, ...rest] = articles
  // One with a product in its text, and none with a picture of its own but the first.
  const about = { ...plain!, products: ["chair-one"], body: { en: [...plain!.body.en, { kind: "products", title: "To sit on", products: ["chair-one"] }] } }
  shop = await startShop({ design: "studio", content: { articles: [picture, about, ...rest] } })
  const chair = (n: string, was: number | null, more: object) => ({
    id: `chair_${n}`, title: `Chair ${n}`, handle: `chair-${n}`, description: null, subtitle: null, thumbnail: null, images: [], categories: [], created_at: "2026-12-01T00:00:00Z", metadata: more,
    variants: [{ id: `v_${n}`, title: "Default", sku: `C-${n}`, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, calculated_price: { calculated_amount: 80, original_amount: was ?? 80, currency_code: "ghs", ...(was ? { calculated_price: { price_list_type: "sale" } } : {}) }, prices: [] }],
  })
  const goods = shop.back.state.more
  goods.push(...[
    chair("one", 100, { cetech_brand: "Row", cetech_model: "R-1", cetech_applications: ["Home", "Office"], cetech_key_features: { en: ["Folds flat"] }, cetech_questions: [{ question: "Is it heavy?", answer: "No." }], cetech_specifications: [{ code: "material", name: "Material", value: "Oak" }, { name: "Application", value: "Home, Office" }] }),
    chair("two", null, {}),
  ] as unknown as typeof goods)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it("says in the header what the basket comes to, and keeps it right without a new page", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), button = page.locator(".bagged")
  const says = (words: RegExp) => expect.poll(() => button.locator(".name").innerText(), { timeout: 8000 }).toMatch(words)
  await page.goto(`${site}/shop/gh/en/products/paint`)
  await says(/^Basket$/)
  await page.locator('form.buy .go button:not([name="now"])').first().click()
  const total = page.locator(".tray footer .price").last()
  await total.waitFor()
  const one = await total.innerText()
  expect(await button.locator(".name").innerText()).toBe(one)
  await page.locator('.tray input[name="quantity"]').first().fill("2")
  await expect.poll(() => total.innerText(), { timeout: 8000 }).not.toBe(one)
  expect(await button.locator(".name").innerText()).toBe(await total.innerText())
  // A new page asks again, and says it to those who hear the page too.
  const two = await total.innerText()
  await page.goto(`${site}/shop/gh/en`)
  await expect.poll(() => button.innerText(), { timeout: 8000 }).toContain(two)
  expect(await button.textContent()).toMatch(/^Basket, /)
  await page.close()
})

it.each([320, 820, 1280])("tells what is known about a product, and nothing that isn't, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en/products/chair-one`, { waitUntil: "networkidle" })
  expect(await page.locator(".plate").innerText()).toBe("Row")
  expect(await page.locator(".offer").innerText()).toMatch(/100/)
  for (const fact of ["Row", "R-1", "C-one", "Oak", "Folds flat"]) expect(await page.locator(".particulars").innerText()).toContain(fact)
  // One list, and what it is for stands there once, whichever name it has.
  expect(await page.locator("section:has(> #specs) table").count()).toBe(1)
  expect((await page.locator("section:has(> #specs)").innerText()).match(/Home, Office/g)).toHaveLength(1)
  expect(await page.locator(".fold-row[open] .sending").isVisible()).toBe(true)
  await page.locator(".particulars .fold-row summary").click()
  expect(await page.locator(".particulars").innerText()).toContain("No.")
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.evaluate(() => scrollTo(0, 0))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual([])
  // A product with a name, a code and a price has a table all the same, and no box about a price that isn't lower.
  await page.goto(`${site}/shop/gh/en/products/chair-two`)
  expect(await page.locator("section:has(> #specs)").innerText()).toContain("C-two")
  for (const none of [".offer", ".plate", ".gist", ".about-maker", ".spread", "#description"]) expect(await page.locator(none).count(), none).toBe(0)
  await page.close()
})
it("keeps the filters beside a long list in sight", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 700 } })
  await page.goto(`${site}/shop/gh/en/products`)
  // As far as the end of the list, where the filters go with it.
  await page.evaluate(() => { const list = document.querySelector(".list.with")!.getBoundingClientRect(); scrollTo(0, list.top + Math.max(100, list.height - innerHeight)) })
  const box = (await page.locator("#filters").boundingBox())!
  expect(box.y).toBeGreaterThan(0); expect(box.y + box.height).toBeLessThanOrEqual(700)
  await page.close()
})
it("gives every article a picture, and shows a product that stands in its text only there", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${site}/shop/gh/en/articles`, { waitUntil: "networkidle" })
  const cards = page.locator(".story")
  expect(await cards.count()).toBeGreaterThan(1)
  for (let i = 0; i < await cards.count(); i++) expect(await cards.nth(i).locator("> img, > .stage").count()).toBe(1)
  await page.goto(`${site}/shop/gh/en/articles/store-paint`, { waitUntil: "networkidle" })
  expect(await page.locator('main .card:has(a[href$="/products/chair-one"])').count()).toBe(1)
  await page.close()
})
it.each([390, 1280])("fills the home page of a shop with few products and no categories, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
  // No row of tabs with one tab in it, and no brand without a picture.
  expect(await page.locator("main [role=tab]").count()).toBe(0)
  expect(await page.locator(".talls li:not(:has(img))").count()).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual([])
  await page.close()
})
it("brings out the buying button of a card on the home page for a mouse and for the keyboard, and always shows it to a finger", async () => {
  // A shop with a category has two rows of the newest products here, and the app reads the categories once.
  await shop.stop(); shop = await startShop({ design: "studio" })
  shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }]
  const seen = (page: import("playwright-core").Page, n: number) => page.locator(".bykind .card .act").nth(n).evaluate((e) => getComputedStyle(e).opacity)
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${site}/shop/gh/en`)
  const card = page.locator(".bykind .card:has(.act)").first()
  expect(await seen(page, 0)).toBe("0")
  await card.hover()
  await expect.poll(() => seen(page, 0)).toBe("1")
  await page.mouse.move(0, 0)
  await expect.poll(() => seen(page, 0)).toBe("0")
  await card.locator("a").first().focus()
  await expect.poll(() => seen(page, 0)).toBe("1")
  await page.close()
  const phone = await browser.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true })
  await phone.goto(`${site}/shop/gh/en`)
  expect(await seen(phone, 0)).toBe("1")
  await phone.close()
})

it("leaves no product alone in a row on the front page of a shop without categories", async () => {
  await shop.stop(); shop = await startShop({ design: "studio" })
  shop.back.state.categories = []
  shop.back.state.more = Array.from({ length: 11 }, (_, i) => ({ id: `stool_${i}`, title: `Stool ${i}`, handle: `stool-${i}`, description: null, thumbnail: null, images: [], categories: [], created_at: "2026-12-01T00:00:00Z",
    variants: [{ id: `s_${i}`, title: "Default", sku: `S-${i}`, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, calculated_price: { calculated_amount: 80, original_amount: 80, currency_code: "ghs" }, prices: [] }] })) as unknown as typeof shop.back.state.more
  const page = await browser.newPage(), cards = page.locator(".bykind .card")
  await page.goto(`${site}/shop/gh/en`)
  expect(await cards.count()).toBe(10)
  for (const [width, across] of [[1440, 5], [800, 4], [390, 2]] as const) {
    await page.setViewportSize({ width, height: 900 })
    const tops = await cards.evaluateAll((all) => all.filter((x) => x.getClientRects().length).map((x) => Math.round(x.getBoundingClientRect().top)))
    expect([...new Set(tops)].map((y) => tops.filter((t) => t === y).length % across), `${width} wide`).toEqual(Array(new Set(tops).size).fill(0))
  }
  await page.close()
})

it("draws its own card wherever products stand, with the arrows of a row that slides", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  for (const path of ["", "/products", "/products/stool-1", "/basket", "/saved?p=stool_1,stool_2"]) {
    await page.goto(`${site}/shop/gh/en${path}`)
    const [all, own] = [page.locator("main .card"), page.locator("main .card.piece")]
    await own.first().waitFor()
    expect(await own.count(), path).toBe(await all.count())
  }
  await page.goto(`${site}/shop/gh/en/products/stool-1`)
  const row = page.locator("main .pieces.rail").last(), next = row.locator("+ .arrows .on")
  await next.click()
  await expect.poll(() => row.evaluate((e) => e.scrollLeft)).toBeGreaterThan(100)
  await page.close()
})

it("stands the heart and the two icons of a narrow card right under each other, each on a light plate", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } })
  await page.goto(`${site}/shop/gh/en/products`)
  const icons = await page.locator("main .piece").first().locator(".peek :is(a, button)").evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); return { middle: r.x + r.width / 2, plate: getComputedStyle(e).backgroundImage.startsWith("radial-gradient") } }))
  expect(icons).toHaveLength(3); expect(icons.every((i) => i.plate)).toBe(true)
  for (const i of icons) expect(Math.abs(i.middle - icons[0]!.middle)).toBeLessThan(0.6)
  await page.close()
})

it("keeps the button of a card in one line, in English and French, however narrow the card is", async () => {
  const page = await browser.newPage()
  for (const path of ["", "/products", "/products/stool-1"]) for (const words of ["", "Ajouter au panier"]) {
    await page.goto(`${site}/shop/gh/en${path}`)
    const names = page.locator("main .piece .act button > span:not(.unseen)")
    await names.first().waitFor()
    // The letters are the system's own, and some systems have much wider ones.
    if (words) await names.evaluateAll((all, w) => all.forEach((e) => { e.textContent = w; e.parentElement!.style.fontFamily = "DejaVu Sans" }), words)
    for (const width of [320, 340, 360, 390, 430, 640, 700, 900, 960, 1100, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      const tall = await names.evaluateAll((all) => all.filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > 30).length)
      expect(tall, `${path} ${words} at ${width}`).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} at ${width}`).toBeLessThanOrEqual(0)
    }
  }
  await page.close()
})

it("adds a product once, however long Enter is held", async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" }), page = await context.newPage(); let sent = 0
  page.on("request", (r) => { if (r.method() === "POST" && r.url().endsWith("/basket/add")) sent++ })
  await page.goto(`${site}/shop/gh/en/products/paint`, { waitUntil: "networkidle" })
  await page.locator('form.buy .go button:not([name="now"])').first().focus()
  for (let i = 0; i < 40; i++) { await page.keyboard.down("Enter"); await page.waitForTimeout(30) }
  await page.keyboard.up("Enter"); await page.locator(".tray footer .price").last().waitFor(); await page.waitForTimeout(300)
  expect(sent).toBe(1)
  await context.close()
})
