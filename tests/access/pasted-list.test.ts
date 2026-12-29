// A list pasted as people write it: on a phone, with the keyboard alone, and without scripts.
// Checked with axe-core as in pages.test.ts. Build first. CHROME names the browser's file.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { site, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], PHONE = { width: 360, height: 740 }
const home = `${site}/shop/gh/en`
let browser: Browser, context: BrowserContext, page: Page, shop: Awaited<ReturnType<typeof startShop>>

const size = (id: string, title: string, stock: number) => ({ id, title, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [{ option_id: "o1", value: title }], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } })
const goods = (id: string, title: string, variants: object[]) => ({ id: `prod_${id}`, title, handle: id, description: "<p>Good</p>", thumbnail: null, images: [], created_at: "2026-01-01", metadata: {}, categories: [], options: [], variants })

async function start(design?: string) {
  shop = await startShop({ design })
  shop.back.state.more = [goods("cement", "Portland Cement 50 kg", [size("cement", "50 kg", 40)]), goods("brush", "Paint Brush", [size("brush2", "2 inch", 9), size("brush4", "4 inch", 9)]), goods("tape", "Insulating Tape 5 m", [size("tape", "5 m", 9)]), goods("few", "Primer", [size("few", "4L", 3)])]
}
const LIST = "Pls 2 bags cement\n3 paint brush 2 inch\n5m tape x1\ngreen cement\nxylophone\nP4, 2"

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close() })
afterEach(async () => { await context?.close() })

const enter = async (more: object = {}) => { context = await browser.newContext({ viewport: PHONE, serviceWorkers: "block", reducedMotion: "reduce", ...more }); page = await context.newPage(); page.setDefaultTimeout(10_000) }
const open = async (path: string) => expect((await page.goto(path.startsWith("http") ? path : home + path))?.status(), path).toBe(200)
async function faults(where: string) {
  expect(await page.evaluate(() => getComputedStyle(document.body).margin), `${where}: the styles`).toBe("0px")
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]'))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  return [...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}`)), ...(over > 0 ? [`${where}: ${over}px too wide`] : [])]
}
async function tabTo(selector: string) {
  for (let i = 0; i < 160; i++) {
    await page.keyboard.press("Tab")
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return
  }
  throw new Error(`The keyboard never reaches ${selector} on ${page.url()}`)
}
const picked = () => page.locator(".guess input:checked").evaluateAll((l) => l.map((x) => (x as HTMLInputElement).value))
const many = () => page.locator(".guess .many input").evaluateAll((l) => l.map((x) => (x as HTMLInputElement).value))
/** What is in this browser's basket, as the pretend Medusa has it. */
const count = async () => {
  const id = (await context.cookies()).find((c) => c.name === "sf_north_cart_gh")?.value.split("~")[0]
  return (shop.back.state.carts.get(id)?.lines ?? []).reduce((n: number, l: { quantity: number }) => n + l.quantity, 0)
}

describe("in the first design", () => {
  beforeAll(() => start()); afterAll(() => shop?.stop())

  it("turns a pasted list into a basket by keyboard, and only when it is confirmed", async () => {
    await enter(); await open("/quick-order"); const found = await faults("the empty list")
    await tabTo("#list"); await page.keyboard.insertText(LIST); await page.keyboard.press("Tab"); await Promise.all([page.waitForURL(/list=/), page.keyboard.press("Enter")])
    expect(await picked()).toEqual(["cement", "brush2", "tape", ""]); expect(await many()).toEqual(["2", "3", "1", "1"])
    expect(await page.locator("main").innerText()).toContain("xylophone: we did not understand this line"); expect(await count()).toBe(0)
    found.push(...await faults("the lines read"))
    // Another size with the arrow keys, another quantity by typing.
    await tabTo('[name="pick.1"]'); await page.keyboard.press("ArrowDown"); expect((await picked())[1]).toBe("brush4")
    await tabTo('[name="many.2"]'); await page.keyboard.press("Control+A"); await page.keyboard.type("4")
    await tabTo(".sizes > button"); await Promise.all([page.waitForURL("**/basket"), page.keyboard.press("Enter")])
    expect(await count()).toBe(2 + 3 + 4 + 2); expect(found).toEqual([])
  })
  it("works without scripts", async () => {
    await enter({ javaScriptEnabled: false }); await open("/quick-order"); await page.fill("#list", "2 bags cement"); await page.click(".lines button"); await page.waitForURL(/list=/)
    await page.click(".sizes > button"); await page.waitForURL("**/basket"); expect(await count()).toBe(2)
  })
})

it.each(designNames.filter((d) => d !== "market"))("has no fault on a narrow phone in the %s design", async (design) => {
  await start(design)
  try {
    await enter(); await open(`/quick-order?list=${encodeURIComponent(LIST)}`); const found = await faults("the lines read")
    expect(found).toEqual([])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${design}.png`, fullPage: true })
  } finally { await shop.stop() }
}, 60_000)
