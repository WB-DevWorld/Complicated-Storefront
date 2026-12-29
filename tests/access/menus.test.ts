// The menus staff arrange, in every design: read, opened by keyboard and fitted on every screen.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { site, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const SCREENS = [{ width: 320, height: 640 }, { width: 390, height: 844 }, { width: 1000, height: 800 }, { width: 1440, height: 900 }]
const link = (en: string, to?: string, items?: object[], fill?: boolean) => ({ label: { en }, ...(to && { to }), ...(items && { items }), ...(fill && { fill }) })
const long = "Everything for painting walls, doors and wooden floors", under = [link("White paint", "/search?q=white", [link("Matt", "/search?q=matt")]), { ...link("Brushes", "/products", [link("Small", "/search?q=small")]), mark: { en: "Sale" } }]
const menus = [
  { place: "top", items: [link("Track an order", "/order"), link("Help", undefined, [link("Returns", "/pages/returns")])] },
  { place: "header", items: [link("Shop", "/categories", undefined, true), { ...link("Paints", "/categories/paint", under), mark: { en: "New" } }, link("Services", undefined, [link("Returns", "/pages/returns"), link("Away", "https://a.test/x")]), link("Brands", "/brands"), link(long, "/products")] },
  { place: "side", on: "phone", items: [link("Phone paint", "/categories/paint", under), link("More", undefined, [link("Brands", "/brands")])] },
  { place: "beside", title: { en: "Read next" }, items: [link("Returns", "/pages/returns"), link("Paint", "/categories/paint", undefined, true)] },
  ...["First", "Second", "Third"].map((en) => ({ place: "footer", title: { en }, items: under })),
  { place: "footer", on: "phone", title: { en: "Phone column" }, items: under },
]
/** Too wide for a phone, so it scrolls by itself. */
const sizes = ["Measurements", "Performance", "Electricity", "Recommended", "Accessories", "Certificates"]
const pages = [{ name: "returns", title: { en: "Returns" }, body: { en: [{ kind: "paragraph", text: [{ text: "Bring it back." }] }, { kind: "table", head: sizes, rows: [sizes] }] } }]
let browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

it.each(designNames)("%s shows a shop's own menus on every screen", async (design) => {
  const shop = await startShop({ design, content: { menus, pages } }), found: string[] = []
  try {
    shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }, { id: "c_2", name: "Wood paint", handle: "wood-paint", parent_category_id: "c_1", rank: 0 }]
    await Promise.all(SCREENS.map(async (viewport) => {
      const wide = viewport.width >= 900, context = await browser.newContext({ viewport, hasTouch: !wide, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      const check = async (what: string) => {
        const where = `${design}, ${viewport.width}px, ${what}`, over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (over > 0) found.push(`${where}: ${over}px too wide`)
        await page.evaluate(axe.source)
        const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
        found.push(...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}`)))
      }
      await page.goto(`${site}/shop/gh/en`, { waitUntil: "networkidle" })
      const bar = page.locator("header .wayline, .wayline").filter({ hasText: "Paints" }).first()
      expect(await bar.isVisible(), `${design} ${viewport.width}`).toBe(wide)
      if (wide) {
        const button = bar.getByRole("button", { name: /: Paints$/ }), matt = bar.getByRole("link", { name: "Matt" })
        expect(await matt.isVisible()).toBe(false)
        expect(await bar.getByText("New", { exact: true }).isVisible(), `${design} mark`).toBe(true)
        await button.focus(); await page.keyboard.press("Enter")
        expect(await matt.isVisible(), `${design} opens`).toBe(true)
        const box = (await matt.boundingBox())!
        expect(box.x >= 0 && box.x + box.width <= viewport.width, `${design} on screen`).toBe(true)
        // Nothing of the header or the page lies over it.
        expect(await matt.evaluate((el) => { const b = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(b.x + 5, b.y + b.height / 2)) }), `${design} on top`).toBe(true)
        await check("a menu open")
        await page.keyboard.press("Escape")
        expect(await matt.isVisible(), `${design} closes`).toBe(false)
        expect(await button.evaluate((el) => el === document.activeElement)).toBe(true)
      } else {
        // The bar is gone here, and leaves no empty row behind.
        expect(await page.locator("header .wrap").evaluateAll((rows) => rows.filter((r) => r.getBoundingClientRect().height > 0 && ![...r.querySelectorAll("a, button, input")].some((x) => x.checkVisibility())).map((r) => r.className)), `${design} empty row`).toEqual([])
        await page.locator('button[popovertarget="menu"]:visible').first().tap()
        const menu = page.locator("#menu")
        expect(await menu.getByText("Phone paint", { exact: true }).first().isVisible(), `${design} phone`).toBe(true)
        expect(await menu.getByText("Services", { exact: true }).first().isVisible()).toBe(false)
        await check("the menu open")
        await page.keyboard.press("Escape")
      }
      await page.goto(`${site}/shop/gh/en/pages/returns`)
      expect(await page.getByRole("navigation", { name: "Read next" }).isVisible()).toBe(true)
      // The link to the page that is open says so.
      expect(await page.getByRole("navigation", { name: "Read next" }).locator("[aria-current=page]").allTextContents()).toEqual(["Returns"])
      expect(await page.locator("footer").getByText("Phone column").isVisible()).toBe(!wide)
      await check("a page")
      await context.close()
    }))
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 60_000)
