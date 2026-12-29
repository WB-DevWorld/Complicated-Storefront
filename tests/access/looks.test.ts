// Every ready-made look (src/themes/looks.ts) on real pages, checked for colours that can't be read. It takes minutes and the
// colours seldom change, so it runs only when asked: LOOKS=1. PICTURES=<folder> keeps a picture of each front page.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { looks } from "@/themes/looks"
import { site, someTexts, startShop } from "../web/start"

const PAGES = ["", "/categories/paint", "/products/paint", "/articles/paint-sizes", "/basket"]
let browser: Browser
const run = it.runIf(process.env.LOOKS)
beforeAll(async () => {
  if (!process.env.LOOKS) return
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

run.each(designNames.flatMap((design) => looks[design].map((look) => [design, look.name, look] as const)))("%s can be read in %s", async (design, name, { settings, primary, accent, header, fonts }) => {
  const usual = (await import("../../config/test.json")).default[0]!.brand, found: string[] = []
  const brand = { ...usual, design, phone: "+233 20 000 0000", primary, accent, header, fonts }
  const shop = await startShop({ content: await someTexts(), record: { brand, shareBasket: true, ...(settings && { themeSettings: { [design]: settings } }) } })
  try {
    shop.back.state.categories = [{ id: "c_1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0, description: "Paint for walls." }]
    for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
      const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }), page = await context.newPage()
      for (const path of PAGES) {
        const where = `${name}, ${viewport.width}px, ${path || "home"}`
        // One thing in the basket, so that its button and its amounts are there to read.
        if (path === "/basket") { await page.goto(`${site}/shop/gh/en/basket/shared?p=1.2`); await page.click(".sizes > button"); await page.waitForURL("**/basket") }
        else expect((await page.goto(`${site}/shop/gh/en${path}`))?.status(), where).toBe(200)
        expect(await page.evaluate(() => [document.documentElement.dataset.design, getComputedStyle(document.documentElement).getPropertyValue("--primary")])).toEqual([design, primary])
        if (process.env.PICTURES && !path) await page.screenshot({ path: `${process.env.PICTURES}/${design}-${name.replace(/ /g, "-")}-${viewport.width}.png` })
        await page.evaluate(axe.source)
        const { violations } = await page.evaluate(() => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: ["color-contrast", "link-in-text-block"] }))
        found.push(...violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}: ${n.any[0]?.message}`)))
      }
      await context.close()
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 90_000)
