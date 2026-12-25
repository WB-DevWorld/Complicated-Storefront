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
  const paint = shop.back.state.more
  paint.push(...["one", "two", "three"].map((n) => ({
    id: `book_${n}`, title: `Book ${n}`, handle: `book-${n}`, description: "Every spring the road disappears.", subtitle: "A novel about a road.", thumbnail: null, images: [], categories: [], created_at: "2026-12-01T00:00:00Z",
    metadata: { cetech_brand: "Harbour Press", cetech_model: "HP-1", cetech_key_features: { en: ["Large print"] }, cetech_questions: [{ question: "Is it a series?", answer: "Yes." }], cetech_specifications: BY.map((value) => ({ code: "author", name: "Author", value })) },
    variants: [{ id: `v_${n}`, title: "Default", sku: n, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, calculated_price: { calculated_amount: 80, currency_code: "ghs" }, prices: [] }],
  })) as unknown as typeof paint)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it.each([320, 820, 1280])("says who wrote a book, everything else about it, and what else they wrote, %i wide", async (width) => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" })
  await page.goto(`${site}/shop/gh/en/products/book-one`, { waitUntil: "networkidle" })
  expect(await page.locator(".who .maker a").allInnerTexts()).toEqual(BY)
  expect(await page.locator(".told .brief").innerText()).toBe("A novel about a road.")
  expect(await page.locator(".told .points").innerText()).toContain("Large print")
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
