// "Paint a room" in every design a shop can choose: WCAG 2.2 AA by axe-core, 360 pixels wide, by keyboard alone, and
// without scripts. SHOTS names a folder for pictures of it.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { categories, goods, jobs } from "../web/jobs.mjs"
import { site, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const at = `${site}/shop/gh/en/jobs/paint-a-room`, room = "?length=5&width=4&height=2.5&doors=1&windows=2&coats=2"
let browser: Browser
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

async function faults(page: Page, where: string) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  return [...(over > 0 ? [`${where}: ${over}px too wide`] : []), ...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}`))]
}
async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 120; i++) { await page.keyboard.press("Tab"); if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return }
  throw new Error(`The keyboard never reaches ${selector}`)
}

it.each(designNames)("%s: a room is counted, changed and ordered", async (design) => {
  const shop = await startShop({ design, record: { jobs } }), found: string[] = []
  try {
    shop.back.state.more = goods(); shop.back.state.categories = categories
    for (const width of [320, 360, 768, 1280]) {
      const context = await browser.newContext({ viewport: { width, height: width < 700 ? 780 : 900 }, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      page.setDefaultTimeout(10_000)
      for (const [name, path] of [["first", ""], ["wrong", "?length=5&width=x&height="], ["list", room]] as const) {
        expect((await page.goto(at + path))?.status()).toBe(200); expect(await page.getAttribute("html", "data-design")).toBe(design)
        if (name === "list") await page.locator(".joblist summary").first().click()
        // Back up, or a bar of the design may lie half over a box and make it look too small.
        await page.evaluate(() => scrollTo(0, 0))
        found.push(...await faults(page, `${design}, ${width}px, ${name}`))
        if (process.env.SHOTS && [360, 1280].includes(width)) await page.screenshot({ path: `${process.env.SHOTS}/${design}-${width}-${name}.png`, fullPage: true })
      }
      await context.close()
    }
    // By keyboard alone, with scripts and without.
    for (const javaScriptEnabled of [true, false]) {
      const context = await browser.newContext({ viewport: { width: 360, height: 780 }, serviceWorkers: "block", reducedMotion: "reduce", javaScriptEnabled }), page = await context.newPage()
      page.setDefaultTimeout(10_000)
      await page.goto(at)
      for (const [name, value] of Object.entries({ length: "5", width: "4", height: "2.5" })) { await tabTo(page, `[name="${name}"]`); await page.keyboard.type(value) }
      await Promise.all([page.waitForURL(/length=5.*#list$/), page.keyboard.press("Enter")])
      const total = page.locator('.sum-up [role="status"]'), before = await total.innerText()
      await tabTo(page, 'a[href*="without=primer"]'); await Promise.all([page.waitForURL(/without=primer/), page.keyboard.press("Enter")])
      await page.waitForFunction((was) => document.querySelector<HTMLElement>('.sum-up [role="status"]')?.innerText !== was, before)
      if (javaScriptEnabled) expect(await page.evaluate(() => document.activeElement?.textContent), "the focus stays").toContain("Put on the list: Primer")
      await tabTo(page, 'form[action$="/basket/add"] button'); await Promise.all([page.waitForURL("**/basket"), page.keyboard.press("Enter")])
      await context.close()
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 90_000)
