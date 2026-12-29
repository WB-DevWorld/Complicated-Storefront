// The menu of the volt design has two shapes, and opens under the mouse. designs.test.ts checks its pages while it is closed.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, someArticles, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const heading = (text: string) => ({ kind: "heading", level: 2, text: [{ text }] }), words = (text: string, to?: string) => ({ kind: "paragraph", text: [{ text, to }] })
const CONTACT = { name: "contact", title: { en: "Contact us" }, body: { en: [heading("Our store"), words("1 High Street"), words("Open the map", "https://example.com/map"), heading("Opening hours"), words("Every day")] } }
const RETURNS = { name: "returns", title: { en: "Returns" }, body: { en: [words("You have 14 days."), heading("What we ask"), words("Unused goods."), heading("What stays yours"), words("Opened paint."), heading("Your refund"), words("As you paid.")] } }
let browser: Browser, shop: Awaited<ReturnType<typeof startShop>>

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "volt" })
  shop.back.state.categories = [
    { id: "c_0", name: "Offers", handle: "offers", parent_category_id: null, rank: -1 },
    { id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }, { id: "c_2", name: "Wood paint", handle: "wood-paint", parent_category_id: "c_1", rank: 0 },
    { id: "c_3", name: "Varnish", handle: "varnish", parent_category_id: "c_2", rank: 0 }, { id: "c_4", name: "Tools", handle: "tools", parent_category_id: null, rank: 1 }, { id: "c_5", name: "Hammers", handle: "hammers", parent_category_id: "c_4", rank: 0 },
  ]
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

async function open(width: number, height: number) {
  const page = await (await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", reducedMotion: "reduce" })).newPage()
  await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
  return page
}
async function wrong(page: Page) {
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(" ")}`))
}

it("opens the menu under the mouse, keeps it open there, and closes it behind the mouse", async () => {
  const page = await open(1440, 900), menu = page.locator("#menu")
  await page.hover(".finder .all"); await menu.waitFor({ state: "visible" })
  // A press right after the mouse opened it doesn't close it again.
  await page.click(".finder .all"); expect(await menu.isVisible()).toBe(true)
  // What is under the first category that has something shows by itself, and under another one once the mouse is on it. One with nothing opens no empty panel.
  expect(await menu.getByRole("link", { name: "Varnish" }).isVisible()).toBe(true)
  await menu.locator(".first > li > a", { hasText: "Offers" }).hover()
  expect(await menu.getByRole("link", { name: "Varnish" }).isVisible()).toBe(true)
  await menu.locator(".first > li > a", { hasText: "Tools" }).hover()
  await menu.getByRole("link", { name: "Hammers" }).waitFor({ state: "visible" })
  expect(await menu.getByRole("link", { name: "Varnish" }).isVisible()).toBe(false)
  expect(await wrong(page)).toEqual([])
  // Where none of them has anything below it, the menu is no wider than their names.
  await menu.evaluate((nav) => { for (const x of nav.querySelectorAll(".below")) x.remove() })
  expect((await menu.boundingBox())!.width).toBeLessThan(300)
  await page.mouse.move(700, 890); await menu.waitFor({ state: "hidden" })
  await page.context().close()
})

it("is all there for the keyboard", async () => {
  const page = await open(1440, 900), menu = page.locator("#menu")
  await page.focus(".finder .all"); await page.keyboard.press("Enter"); await menu.waitFor({ state: "visible" })
  await menu.locator(".first > li > a", { hasText: "Tools" }).focus()
  expect(await menu.getByRole("link", { name: "Hammers" }).isVisible()).toBe(true)
  await page.keyboard.press("Escape"); await menu.waitFor({ state: "hidden" })
  await page.context().close()
})

it("is a drawer on a phone, with the search, the categories and the other links", async () => {
  const page = await open(390, 844), menu = page.locator("#menu")
  await page.locator(".masthead .open").first().click(); await menu.waitFor({ state: "visible" })
  expect(await menu.getByRole("searchbox").or(menu.locator('input[name="q"]')).first().isVisible()).toBe(true)
  expect(await menu.getByRole("link", { name: "Tools" }).isVisible()).toBe(true)
  expect(await wrong(page)).toEqual([])
  await menu.getByRole("button", { name: "Menu", exact: true }).click()
  expect(await menu.getByRole("link", { name: "Quick order" }).isVisible()).toBe(true)
  expect(await menu.getByRole("link", { name: "Tools" }).isVisible()).toBe(false)
  expect(await wrong(page)).toEqual([])
  await page.context().close()
})

it("says what delivery costs above the price, and on a phone and a tablet under it", async () => {
  const at = async (width: number, height: number) => {
    const page = await open(width, height)
    await page.goto(`${site}/shop/gh/en/products/paint`, { waitUntil: "networkidle" })
    const [sending, price] = await Promise.all([".deal .sending", ".deal .big"].map((x) => page.locator(x).boundingBox()))
    expect(await wrong(page)).toEqual([])
    await page.context().close()
    return sending!.y - price!.y
  }
  expect(await at(1440, 900)).toBeLessThan(0)
  expect(await at(390, 844)).toBeGreaterThan(0)
  expect(await at(820, 1100)).toBeGreaterThan(0)
})

it("shows what goes with a product beside it, once, with a button that says what it does", async () => {
  const bucket = { id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], external_id: "BUCKET-1", created_at: "2026-01-01", collection_id: null, categories: [], metadata: {}, options: [], variants: [{ id: "v_b", title: "One", sku: "B", manage_inventory: false, allow_backorder: false, inventory_quantity: 0, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } }] }
  const roller = { ...bucket, id: "prod_r", title: "Roller", handle: "roller", external_id: "ROLLER-1", metadata: { cetech_model: "R-9", cetech_key_features: { en: ["Washes clean"] }, cetech_related: { needs: ["ROLLER-1", "BUCKET-1", "NOBODY"] } } }
  shop.back.state.more = [bucket, roller]
  await shop.stop(); const { back } = shop; shop = await startShop({ design: "volt" }); shop.back.state.more = back.state.more
  for (const [width, height] of [[1440, 900], [320, 640]] as const) {
    const page = await open(width, height)
    await page.goto(`${site}/shop/gh/en/products/roller`, { waitUntil: "networkidle" })
    const box = page.locator(".needs")
    expect(await box.getByRole("heading", { level: 3 }).allTextContents()).toEqual(["Bucket"])
    expect(await page.getByText("Washes clean").isVisible()).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(await wrong(page)).toEqual([])
    await page.context().close()
  }
})

it("gives every kind of product text its place, and a product with little to say no empty one", async () => {
  const kind = (id: string) => ({ id: `v_${id}`, title: "One", sku: id, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } })
  const plain = (id: string) => ({ id, title: `Thing ${id}`, handle: id, description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [], metadata: {}, options: [], variants: [kind(id)] })
  const spec = (name: string, group: string) => ({ code: name.toLowerCase(), name, value: "12", group })
  const list = "<p>A lamp for a room.</p><ul><li>White light</li><li>Pin base</li></ul>"
  const full = { ...plain("full"), description: list, metadata: { cetech_brand: "Bright", cetech_key_features: { en: ["Runs all night", "Charges by day"] }, cetech_applications: ["Camping", "Reading"], cetech_questions: [{ question: "Is it loud?", answer: "It makes no sound." }], cetech_specifications: [spec("Voltage", "Power"), spec("Weight", "Size"), spec("Charger", "In the box")] } }
  await shopWith([full, { ...plain("bulb"), description: list }, ...["a", "b", "c"].map(plain)])
  for (const [width, height] of [[1440, 900], [320, 640]] as const) {
    const page = await open(width, height), fine = async () => { expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0); expect(await wrong(page)).toEqual([]) }
    await page.goto(`${site}/shop/gh/en/products/full`, { waitUntil: "networkidle" })
    expect(await page.locator(".jump a").allTextContents()).toEqual(["Overview", "Key features", "Description", "Specifications", "Questions and answers"])
    for (const [box, words] of [["#features", "Runs all night"], ["#features", "Camping"], ["#description", "White light"], ["#specs", "In the box"]] as const) expect(await page.locator(box).getByText(words).first().isVisible(), words).toBe(true)
    await page.getByText("Is it loud?").click(); expect(await page.getByText("It makes no sound.").isVisible()).toBe(true)
    // The heading of a group stands on one line, not in the column of the names.
    expect((await page.locator("#specs caption", { hasText: "In the box" }).boundingBox())!.height).toBeLessThan(50)
    await fine()
    // The list in its text stands under the pictures, and not again in the description. Others of the shop close the page.
    await page.goto(`${site}/shop/gh/en/products/bulb`, { waitUntil: "networkidle" })
    expect(await page.getByText("White light").count()).toBe(1); expect(await page.locator(".product .ticks li").count()).toBe(2)
    expect(await page.locator("#description").textContent()).toContain("A lamp for a room.")
    expect(await page.getByRole("heading", { name: "New in the shop" }).isVisible()).toBe(true)
    await fine(); await page.context().close()
  }
}, 60_000)

/** Four products that cost less now, one more each time. */
const lowered = (ends: string[]) => ends.map((day, i) => ({ id: `prod_l${i}`, title: `Lamp ${i}`, handle: `lamp-${i}`, description: "", thumbnail: null, images: [], created_at: `2026-01-0${i + 1}`, collection_id: null, categories: [{ id: `c_${i % 2 ? 1 : 4}`, name: "Lamps" }], metadata: {}, options: [],
  variants: [{ id: `v_l${i}`, title: "One", sku: `L${i}`, manage_inventory: false, allow_backorder: false, inventory_quantity: 0, options: [], prices: [], metadata: day ? { cetech_sale_ends: day } : {}, calculated_price: { calculated_amount: 90 - 10 * i, original_amount: 100, currency_code: "ghs", calculated_price: { price_list_type: "sale" } } }] }))
async function shopWith(more: object[], content = {}) {
  await shop.stop(); const { back } = shop
  shop = await startShop({ design: "volt", support: "help@example.com", content }); shop.back.state.more = more
  shop.back.state.categories = back.state.categories.length ? back.state.categories : Array.from({ length: 6 }, (_, i) => ({ id: `c_${i + 1}`, name: `Kind ${i + 1}`, handle: `kind-${i + 1}`, parent_category_id: null, rank: i }))
}
it("gives lower prices a place on the front page, the largest drop first, with a day only when all of them end on it", async () => {
  const later = new Date(Date.now() + 9 * 86400e3).toISOString(), other = new Date(Date.now() + 5 * 86400e3).toISOString()
  shop.back.state.categories = []
  for (const [ends, says] of [[[later, later, later, later], "Until"], [[later, later, later, other], "less than before"], [[later, later, later], null]] as const) {
    await shopWith(lowered([...ends]))
    const page = await open(390, 844), box = page.locator(".offers")
    if (!says) expect(await box.count()).toBe(0)
    else {
      await box.waitFor()
      expect(await box.locator("> a strong").textContent()).toBe("Lamp 3")
      expect(await box.locator("> header p").textContent()).toContain(says)
      expect(await wrong(page)).toEqual([])
      await page.setViewportSize({ width: 1440, height: 900 }); expect(await wrong(page)).toEqual([])
    }
    await page.context().close()
  }
})
it("shows them too in a shop whose products are in no category", async () => {
  await shopWith(lowered(["", "", "", ""]), { footer: [{ label: { en: "Everything" }, to: "/products" }] }); shop.back.state.categories = []
  const page = await open(1440, 900)
  await page.locator(".offers").waitFor(); expect(await page.locator(".kinds-side").count()).toBe(0)
  // Staff's own link to a page takes the place of the usual one.
  expect(await page.locator('.foot a[href$="/products"]').allTextContents()).toEqual(["Everything"]); expect(await wrong(page)).toEqual([])
  await page.context().close()
})
it("can be read by everybody where there is little to show: nothing saved, no such page, articles, and products while typing", async () => {
  await shopWith(lowered(["", "", "", ""]), await someArticles())
  for (const [width, height] of [[1440, 900], [320, 640]] as const) {
    const page = await open(width, height)
    for (const tail of ["", "/saved", "/compare", "/no-such-page", "/articles", "/articles/choose-a-brush"]) {
      await page.goto(`${site}/shop/gh/en${tail}`, { waitUntil: "networkidle" })
      expect([tail, await wrong(page)]).toEqual([tail, []])
      // The theme's own card on every page, also on those that all themes share.
      expect([tail, await page.locator("main .card:not(.ware)").count()]).toEqual([tail, 0])
      expect([tail, await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) > 0]).toEqual([tail, false])
    }
    await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
    if (width < 900) await page.locator(".masthead .open").last().click()
    await page.locator('input[name="q"]').locator("visible=true").first().fill("lamp")
    await page.getByRole("option", { name: /Lamp 3/ }).first().waitFor()
    expect(await wrong(page)).toEqual([])
    await page.context().close()
  }
})

it("puts the ways to reach the shop on cards, and the parts of a long page on panels with a list of them", async () => {
  const chosen = { kind: "products", title: "Chosen for you", products: [0, 1, 2, 3].map((i) => `lamp-${i}`) }
  await shopWith(lowered(["", "", "", ""]), { pages: [{ ...CONTACT, body: { en: [...CONTACT.body.en, chosen] } }, RETURNS] })
  for (const [width, height] of [[1440, 900], [820, 1100], [320, 700]] as const) {
    const page = await open(width, height)
    await page.goto(`${site}/shop/gh/en/pages/contact`)
    await page.locator(".contacts a").first().waitFor()
    // From the shop's own record, so that they are the same as in the footer.
    expect(await page.locator(".contacts a").count()).toBeGreaterThan(0); expect(await page.locator(".contacts a").first().getAttribute("href")).toMatch(/^(tel:|https:\/\/wa\.me\/|mailto:)/)
    // Products in a text stand in a row that slides, which never makes the page itself wider.
    await page.locator(".sheet .ware").first().waitFor(); expect(await page.locator(".sheet .ware").count()).toBe(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    expect(await page.locator(".sheet h2").allTextContents()).toEqual(["Our store", "Opening hours", "Chosen for you"]); expect(await page.locator(".onpage").count()).toBe(0)
    expect(await wrong(page)).toEqual([])
    await page.goto(`${site}/shop/gh/en/pages/returns`)
    await page.locator(".onpage").waitFor()
    expect(await page.locator(".contacts").count()).toBe(0); expect(await page.locator(".written > header").textContent()).toBe("ReturnsYou have 14 days.")
    await page.locator(".onpage").getByRole("link", { name: "Your refund" }).click()
    expect(new URL(page.url()).hash).toBe("#part-your-refund"); expect(await page.locator("h2#part-your-refund").isVisible()).toBe(true)
    expect(await wrong(page)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
    await page.context().close()
  }
})
it("says where the store is and when it is open, at the bottom and beside the phone number, and only to people nearby", async () => {
  const place = { address: "1 Test Road, Accra", hours: [{ days: ["mon", "tue", "wed", "thu", "fri"], from: "08:00", to: "17:30" }, { days: ["sat"], from: "09:00", to: "14:00" }] }
  await shop.stop(); shop = await startShop({ design: "volt", record: { signals: { place } } })
  for (const [width, height] of [[1440, 900], [390, 844], [320, 700]] as const) {
    const page = await open(width, height), foot = page.locator("footer.foot"), now = page.locator(".masthead .opennow")
    expect(await foot.innerText()).toMatch(/Visit us\s+1 Test Road, Accra[\s\S]*Sun\s+Closed\s+Get directions/)
    expect(await now.textContent()).toMatch(/^(Open until .+|Closed now)$/); expect(await now.isVisible()).toBe(width > 900)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0); expect(await wrong(page)).toEqual([])
    await page.context().close()
  }
  const abroad = await (await fetch("http://127.0.0.1:4000/shop/us/en")).text()
  expect(abroad).toContain('class="foot"'); expect(abroad).not.toContain("1 Test Road")
})
