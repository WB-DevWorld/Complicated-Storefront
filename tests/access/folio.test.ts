// What only the folio design does: its own product page (src/themes/folio), the articles above every footer, and names that staff can keep in sight.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, someArticles, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], BY = ["Ama Boateng", "Ruth Okafor-Christodoulopoulou", "Kofi Mensah", "Nora Whitlock", "Lucien Faure"]
let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "folio", content: await someArticles() })
  shop.back.state.categories = [["novels", null], ["crime", "novels"], ["travel", null], ["maps", "travel"]].map(([id, parent], rank) => ({ id, name: `All ${id}`, handle: id, parent_category_id: parent, rank })) as unknown as typeof shop.back.state.categories
  const paint = shop.back.state.more
  paint.push(...["one", "two", "three"].map((n) => ({
    id: `book_${n}`, title: `Book ${n}`, handle: `book-${n}`, description: "Every spring the road disappears.", subtitle: "A novel about a road.", thumbnail: null, images: [], categories: [], created_at: "2026-12-01T00:00:00Z",
    metadata: { cetech_brand: "Harbour Press", cetech_model: "HP-1", cetech_key_features: { en: ["Large print"] }, cetech_questions: [{ question: "Is it a series?", answer: "Yes." }], cetech_specifications: BY.map((value) => ({ code: "author", name: "Author", value })) },
    variants: [{ id: `v_${n}`, title: "Default", sku: n, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, calculated_price: { calculated_amount: 80, currency_code: "ghs" }, prices: [] }],
  })) as unknown as typeof paint)
  // One with a photo, used and with a price for more pieces.
  paint.push({ id: "hills", title: "Hills", handle: "hills", description: "", thumbnail: "https://pics.north.test/hills.jpg", images: [], categories: [], created_at: "2026-12-02T00:00:00Z",
    metadata: { cetech_brand: "Field Notes", cetech_specifications: [{ code: "condition", name: "Condition", value: "Used" }] },
    variants: [{ id: "v_hills", title: "Default", sku: "hills", manage_inventory: false, allow_backorder: false, inventory_quantity: 0, calculated_price: { calculated_amount: 40, currency_code: "ghs" }, prices: [{ amount: 40, currency_code: "ghs", min_quantity: null, max_quantity: 9 }, { amount: 35, currency_code: "ghs", min_quantity: 10, max_quantity: null }] }],
  } as unknown as (typeof paint)[number])
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it.each([320, 820, 1280])("says who wrote a book, everything else about it, and what else they wrote, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en/products/book-one`, { waitUntil: "networkidle" })
  expect(await page.locator(".who .maker a").allInnerTexts()).toEqual(BY)
  expect(await page.locator(".told .brief").innerText()).toBe("A novel about a road.")
  expect(await page.locator(".told .points").innerText()).toContain("Large print")
  // No photo yet: a drawn cover says the name, and says it once to a screen reader.
  expect(await page.locator(".slides .plain").innerText()).toContain("Book one")
  expect(await page.locator(".slides .plain").getAttribute("aria-hidden")).toBe("true")
  // One line says what delivery costs, and every choice opens under it.
  expect(await page.locator("#delivery > summary").innerText()).toMatch(/Delivery\s+From GH₵30\.00/)
  expect(await page.locator("#delivery .sending li").first().isVisible()).toBe(false)
  await page.locator("#delivery > summary").click()
  expect(await page.locator("#delivery .sending li").first().isVisible()).toBe(true)
  await page.locator("#specs summary").click()
  for (const fact of ["Harbour Press", "HP-1", BY[1]!]) expect(await page.locator("#specs").innerText()).toContain(fact)
  expect(await page.locator(".by h2").first().innerText()).toBe(`More by ${BY[0]}`)
  expect(await page.locator(".by .card").count()).toBe(2)
  expect(await page.locator(".closing .story").first().isVisible()).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  // From the top, as the other pages are checked: halfway down, whatever the buying bar happens to cover in part counts as too small.
  await page.evaluate(() => scrollTo(0, 0))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual([])
  await page.close()
})
it("leaves the articles out where a page has its own", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await page.goto(`${site}/shop/gh/en/articles`)
  expect(await page.locator("main .story").first().isVisible()).toBe(true)
  expect(await page.locator(".closing").isVisible()).toBe(false)
  await page.close()
})
it("opens the menu as a wide panel with a computer: what is in one category at a time, and the newest books", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
  await page.locator("header button.all").click()
  const inside = (name: string) => page.locator(".menu details a", { hasText: name })
  await expect.poll(() => inside("All crime").isVisible()).toBe(true)
  expect(await inside("All maps").isVisible()).toBe(false)
  await page.locator(".kindred > li > a", { hasText: "All travel" }).focus()
  await expect.poll(() => inside("All maps").isVisible()).toBe(true)
  await expect.poll(() => inside("All crime").isVisible()).toBe(false)
  expect(await page.locator(".menu .arrivals li").count()).toBeGreaterThan(0)
  expect(await page.locator(".menu .ways a").first().isVisible()).toBe(true)
  // Right under the header, so that nothing of the page shows between them.
  const [bar, menu] = await Promise.all([page.locator("header .finder").boundingBox(), page.locator(".menu").boundingBox()])
  expect(Math.abs(bar!.y + bar!.height - menu!.y)).toBeLessThanOrEqual(3)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(".menu", { runOnly: { type: "tag", values } }), RULES)
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual([])
  await page.close()
})
it("keeps the categories and the shop's other pages apart in a phone's menu, and the way to pay at the thumb", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
  await page.locator("header button.all").click()
  expect(await page.locator(".menu .ways").isVisible()).toBe(false)
  await page.locator(".menu [role=tab]").nth(1).click()
  expect(await page.locator(".menu .ways").isVisible()).toBe(true)
  expect(await page.locator(".menu .kindred").isVisible()).toBe(false)
  expect(await page.locator(".menu .arrivals").isVisible()).toBe(false)
  await page.goto(`${site}/shop/gh/en/products/paint`, { waitUntil: "networkidle" })
  await page.getByRole("button", { name: /add to basket/i }).first().click()
  await page.waitForTimeout(1000)
  await page.goto(`${site}/shop/gh/en/basket`, { waitUntil: "networkidle" })
  const pay = await page.locator(".forth .button").boundingBox(), dock = await page.locator(".dock").boundingBox()
  expect(pay!.y + pay!.height).toBeLessThanOrEqual(dock!.y)
  expect(pay!.y).toBeGreaterThan(700)
  // The page ends above it, not behind it.
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  const [last, held] = await Promise.all([page.locator(".foot .last").boundingBox(), page.locator(".forth").boundingBox()])
  expect(last!.y + last!.height).toBeLessThanOrEqual(held!.y + 1)
  await page.close()
})
it("shows a photo alone until a mouse or the keyboard is on it, and leads to the product from anywhere on the card", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" })
  await page.route(/hills\.jpg/, (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420"><rect width="300" height="420"/></svg>' }))
  await page.goto(`${site}/shop/gh/en/products`, { waitUntil: "networkidle" })
  const card = page.locator(".tome", { hasText: "Hills" }), slip = card.locator(".slip"), seen = () => slip.evaluate((e) => getComputedStyle(e).opacity)
  await page.mouse.move(0, 0)
  expect(await seen()).toBe("0")
  // What a shopper must know stands on the cover itself.
  expect(await card.locator("figcaption .state").innerText()).toBe("Used")
  await card.locator("h3 a").focus()
  await expect.poll(seen).toBe("1")
  await page.evaluate(() => (document.activeElement as HTMLElement).blur())
  await card.hover()
  await expect.poll(seen).toBe("1")
  for (const said of ["Hills", "Field Notes", "GH₵40.00", "GH₵35.00"]) expect(await slip.innerText()).toContain(said)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(".list", { runOnly: { type: "tag", values } }), RULES)
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))).toEqual([])
  // The button puts it in the basket and stays on the page.
  await card.locator(".act button").click()
  await page.locator("dialog.tray[open]").waitFor()
  await page.keyboard.press("Escape")
  expect(page.url()).toMatch(/\/products$/)
  // The rows of cards with and without a photo end on one line.
  const ends = await page.locator(".list .tome").evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).filter((r, _, l) => Math.abs(r.top - l[0]!.top) < 2).map((r) => Math.round(r.bottom)))
  expect(new Set(ends).size).toBe(1)
  // And no card is wider than its place.
  expect(await page.locator(".list .tome").evaluateAll((all) => new Set(all.map((e) => Math.round(e.getBoundingClientRect().width))).size)).toBe(1)
  await card.locator("figure").click({ position: { x: 20, y: 200 }, force: true })
  await page.waitForURL(/\/products\/hills$/)
  await page.close()
})
it("shows the words under a photo on a phone", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await page.goto(`${site}/shop/gh/en/products`, { waitUntil: "networkidle" })
  const card = page.locator(".tome", { hasText: "Hills" }), [cover, slip] = await Promise.all([card.locator("figure").boundingBox(), card.locator(".slip").boundingBox()])
  expect(slip!.y).toBeGreaterThanOrEqual(cover!.y + cover!.height - 1)
  expect(await card.locator(".slip").evaluate((e) => getComputedStyle(e).opacity)).toBe("1")
  await page.close()
})
