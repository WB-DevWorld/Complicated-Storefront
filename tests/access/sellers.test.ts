// The pages that only a shop with several sellers has: a delivery for each seller, and an order seller by seller, against
// WCAG 2.2 AA in every design, on a phone and on a wide screen. What they say is tested in tests/web/sellers.test.ts.
import { randomUUID } from "node:crypto"
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { board, KEY } from "../web/board.mjs"
import { site, startShop, visitor } from "../web/start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
const BOARD = 4941, path = "/shop/gh/en", RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], at = "2026-12-28T10:00:00.000Z"
const SELLERS = ["ama", "kofi"].map((name) => ({ name, place: `plc_${name}`, title: `${name[0]!.toUpperCase()}${name.slice(1)} Tools` }))
let browser: Browser
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

describe.each([undefined, "market", "volt", "folio", "clay", "studio", "bloom", "atlas"])("in the design %s", (design) => {
  let shop: Awaited<ReturnType<typeof startShop>>, desk: ReturnType<typeof board>
  beforeAll(async () => {
    desk = board(BOARD); shop = await startShop({ design, record: { marketplace: true, returnRequests: true }, env: { SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY } })
    Object.assign(shop.back.state, {
      more: SELLERS.map(({ name, place, title }) => ({ id: `prod_${name}`, handle: name, title: `Goods of ${name}`, description: null, thumbnail: null, images: [], categories: [], created_at: at, metadata: { core: { place, seller: title } }, variants: [{ id: `variant_${name}`, title: "One", sku: name, manage_inventory: false, allow_backorder: true, metadata: null, calculated_price: { calculated_amount: 40, currency_code: "ghs" } }] })),
      sellers: Object.fromEntries(SELLERS.map(({ name, place, title }) => [place, [{ id: `so_${name}`, name: `Delivery by ${title}`, amount: 30, type: { code: `${name}-delivery-standard`, description: "Two days" } }, { id: `so_${name}_bus`, name: `${title} by bus`, amount: 9, type: { code: `${name}-delivery-station`, description: "" } }]])),
    })
  })
  afterAll(async () => { await shop?.stop(); desk?.server.close() })

  it.each([390, 1280])("has no faults and nothing wider than the screen, %i wide", async (width) => {
    const go = visitor(); for (const { name } of SELLERS) await go(`${path}/basket/add`, { variant: `variant_${name}`, handle: name, quantity: "1" })
    await go(`${path}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
    const id = `order_${width}`, lines = SELLERS.map(({ name }) => ({ id: `item_${name}`, product_id: `prod_${name}`, variant_id: `variant_${name}`, product_title: `Goods of ${name}`, variant_title: "One", product_handle: name, thumbnail: null, quantity: 1, unit_price: 40, total: 40, metadata: {} }))
    shop.back.state.orders.set(id, { id, display_id: width, created_at: new Date().toISOString(), email: "ama@example.test", currency_code: "ghs", total: 140, shipping_total: 60, items: lines, payment_status: "captured", fulfillment_status: "not_fulfilled", shipping_methods: [], shipping_address: {}, metadata: {} })
    const part = (n: number, over: object) => ({ id: `prt_${randomUUID()}`, seller: SELLERS[n]!.title, own: false, state: "ready", deliveryBy: "By van", lines: [{ line: lines[n]!.id, pieces: 1, back: 1 }], parcels: [], returns: [], refunded: 0, returnable: false, returnUntil: null, ...over }), of = [{ line: lines[1]!.id, pieces: 1 }]
    const kofi = part(1, { state: "delivered", refunded: 550, parcels: [{ lines: of, carrier: "Rider One", tracking: "T9", state: "delivered", at }], returns: [{ id: "rtn_1", lines: of, state: "refused", answer: "It is meant to hum", at }], returnable: true, returnUntil: "2027-01-11T10:00:00.000Z" })
    desk.state.parts[id] = [part(0, {}), kofi]
    const context = await browser.newContext({ viewport: { width, height: 900 } }), page = await context.newPage(), order = `${path}/order/${sealOrder({ id: "north" }, id)}`
    await context.addCookies([...go.jar].map(([name, value]) => ({ name, value, domain: new URL(site).hostname, path: "/" })))
    for (const [where, has] of [[`${path}/basket`, ".sending h4"], [`${path}/checkout/delivery`, "fieldset"], [order, ".sellers article"], [`${order}/return?part=${kofi.id}`, 'input[name="key"]']] as const) {
      expect((await page.goto(site + where))?.status(), where).toBe(200); expect(await page.locator(has).count(), where).toBeGreaterThan(0)
      expect(await page.evaluate(() => getComputedStyle(document.body).margin), "the styles").toBe("0px"); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0)
      await page.waitForFunction(() => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]')); await page.evaluate(axe.source)
      const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
      expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}: ${n.failureSummary}`)), where).toEqual([])
    }
    // A picture beside its words, and not a page of its own.
    await page.goto(site + order); expect((await page.locator(".sellers article li > :first-child").first().boundingBox())!.width).toBeLessThan(90)
    await context.close()
  }, 30_000)
})
