// Every design a shop can choose, on a phone and a wide screen, checked as pages.test.ts checks the first one.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { sealOrder } from "@/lib/order-link"
import { site, someTexts, startShop } from "../web/start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const SCREENS = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 1000, height: 800 }, { width: 1440, height: 900 }]
const PAGES = ["", "/categories", "/categories/paint", "/products/paint", "/products/tray", "/articles", "/articles/choose-a-brush", "/articles/paint-sizes", "/articles/topics/painting", "/pages/spring", "/help?product=paint", "/wanted", "/products/bucket", "/basket", "/basket/shared?p=1.2", "/quote?p=1.2", ...["", "/return"].map((x) => `/order/${sealOrder({ id: "north" }, "order_designs")}${x}`)]
/** What the PIM may say that needs a place of its own: a notice, a price per litre, a long text and a very long one. */
const SAID = [{ code: "hazards", name: "Dangers", value: "Flammable" }, { code: "net_volume", name: "Net volume", value: "5", unit: "L" }, { code: "ingredients", name: "Ingredients", value: "Water, chalk, ".repeat(12) }, { code: "fits", name: "Fits", value: "Saloon\n".repeat(20) }]
let browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

it.each(designNames.filter((d) => d !== "market"))("%s can be read, used and fitted on every screen", async (design) => {
  const shop = await startShop({ design, content: await someTexts(), record: { discountCodes: true, shareBasket: true, buyAgain: true, returnRequests: true, support: { answerHours: 4, list: true, wanted: true }, quoteRequests: true, buyerDetails: true, orderEmails: { host: "localhost", from: "orders@shop.test", passwordEnv: "MAIL_PASSWORD" } }, env: { SETTINGS_URL: "http://127.0.0.1:9", SETTINGS_KEY: "test-only", MAIL_PASSWORD: "test-only" }, support: "help@north.test" }), found: string[] = []
  try {
    shop.back.state.orders.set("order_designs", { id: "order_designs", display_id: 90, created_at: new Date().toISOString(), currency_code: "ghs", total: 290, shipping_total: 50, payment_status: "captured", items: [{ id: "l1", variant_id: "variant_1", product_id: "prod_1", product_title: "Paint", variant_title: "4L", product_handle: "paint", thumbnail: null, quantity: 2, unit_price: 120, total: 240 }] })
    shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0, description: "Paint for walls." }, { id: "c_2", name: "Wood paint", handle: "wood-paint", parent_category_id: "c_1", rank: 0 }]
    shop.back.state.more = [{ id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [{ id: "c_1", name: "Paint", handle: "paint" }], metadata: { cetech_brand: "Odd", cetech_specifications: [{ code: "condition", name: "Condition", value: "Used" }] }, options: [], variants: [{ id: "variant_b", title: "One", sku: "B", manage_inventory: true, allow_backorder: false, inventory_quantity: 0, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } }] },
      { id: "prod_t", title: "Tray", handle: "tray", description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [], metadata: { cetech_specifications: SAID }, options: [], variants: [{ id: "variant_t", title: "One", sku: "T", manage_inventory: true, allow_backorder: false, inventory_quantity: 400, options: [], metadata: { cetech_wholesale_from: 31 }, prices: [[1200, null], [1100, 5], [1000, 10]].map(([amount, min_quantity]) => ({ amount, min_quantity, currency_code: "ghs", max_quantity: null, price_list_id: null, rules_count: 0 })), calculated_price: { calculated_amount: 1200, currency_code: "ghs" } }] }]
    for (const viewport of SCREENS) {
      const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      const look = async (where: string) => {
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (over > 0) found.push(`${where}: ${over}px too wide`)
        await page.evaluate(axe.source)
        const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
        found.push(...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}`)))
      }
      for (const path of PAGES) {
        const where = `${design}, ${viewport.width}px, ${path || "home"}`
        expect((await page.goto(`${site}/shop/gh/en${path}`))?.status(), where).toBe(200)
        expect(await page.getAttribute("html", "data-design")).toBe(design)
        if (path.endsWith("/return")) expect(await page.locator(".returning").count(), where).toBe(1)
        if (path.startsWith("/products/")) expect(await page.locator('main a[href*="/quote?p="]').count(), `${where}: one way to ask for a price`).toBe(path.endsWith("tray") ? 2 : 1)
        // What is sold out can be asked for as well.
        if (path === "/products/bucket") expect(await page.locator('main a[href*="/wanted?product=bucket&v="]').count(), `${where}: one way to hear when it is back`).toBe(1)
        // A used product never looks new, and a danger is never left out.
        if (path === "/categories/paint") expect(await page.locator(".card .state", { hasText: "Used" }).isVisible(), `${where}: used`).toBe(true)
        if (path === "/products/tray") for (const seen of [".heed", "text=/240\\.00 per litre/"]) expect(await page.locator(seen).first().isVisible(), `${where}: ${seen}`).toBe(true)
        await look(where)
      }
      await page.goto(`${site}/shop/gh/en/basket/shared?p=1.2`); await page.click(".sizes > button"); await page.waitForURL("**/basket")
      await page.click(".send-on summary"); await look(`${design}, ${viewport.width}px, the link to a basket`)
      await context.close()
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 120_000)

it.each(designNames)("%s lets a long row of products slide in every kind of text, and never the page itself", async (design) => {
  const texts = await someTexts(), names = Array.from({ length: 8 }, (_, i) => `tin-${i}`), row = { kind: "products", title: "Chosen for you", products: names }, found: string[] = []
  const words = [{ kind: "heading", level: 2, text: [{ text: "Before you start" }] }, { kind: "paragraph", text: [{ text: "Paint needs dry days." }] }, { kind: "heading", level: 2, text: [{ text: "What you need" }] }, row], en = "A text with products", first = texts.articles[0] as { body: { en: object[] } }
  const content = { ...texts, articles: [{ ...first, products: names, body: { en: [...first.body.en, ...words] } }, ...texts.articles.slice(1)], pages: [...texts.pages,
    { name: "contact", title: { en }, body: { en: words } }, { name: "about-paint", title: { en }, body: { en: words } }, { name: "season", title: { en }, parts: [{ kind: "words", title: { en }, body: { en: words } }, { kind: "newest" }, { kind: "category", handle: "paint", title: { en } }] }] }
  const shop = await startShop({ design, content })
  try {
    shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }]
    shop.back.state.more = names.map((handle, i) => ({ id: `prod_${handle}`, title: `Tin of paint for the walls outside ${i}`, handle, description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [{ id: "c_1", name: "Paint", handle: "paint" }], metadata: { cetech_brand: "Odd" }, options: [], variants: [{ id: `v_${handle}`, title: "One", sku: handle, manage_inventory: true, allow_backorder: false, inventory_quantity: 9, options: [], prices: [], calculated_price: { calculated_amount: 1040 + i, original_amount: 1040 + i, currency_code: "ghs" } }] }))
    for (const viewport of [SCREENS[0]!, SCREENS[1]!, { width: 820, height: 1100 }, SCREENS[3]!]) {
      const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      for (const path of ["/pages/contact", "/pages/about-paint", "/pages/season", "/articles/choose-a-brush"]) {
        await page.goto(`${site}/shop/gh/en${path}`, { waitUntil: "networkidle" })
        const where = `${viewport.width}px, ${path}`, [over, shown] = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.querySelectorAll('main .chosen a[href*="/products/tin-"]').length] as const)
        expect(shown, where).toBeGreaterThanOrEqual(names.length)
        if (over > 0) found.push(`${where}: ${over}px too wide`)
      }
      await context.close()
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 120_000)
