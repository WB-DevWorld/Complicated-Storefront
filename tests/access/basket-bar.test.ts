// On a phone, some themes keep the total and the way to the checkout in sight. Nothing may be hidden behind that bar, and nothing may lie on it.
import { cpSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { site, startShop, visitor } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser
/** The theme, and what it calls the bar. */
describe.each([["atlas", ".goon"], ["volt", ".payon"], ["studio", ".settle"], ["folio", ".forth"]])("in the design %s", (design, name) => {
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it("keeps what has the focus out from behind the bar with the total, and messages above it", async () => {
  const go = visitor(); await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: "block" }), page = await context.newPage()
  await context.addCookies([...go.jar].map(([name, value]) => ({ name, value, domain: new URL(site).hostname, path: "/" })))
  await page.goto(`${site}/shop/gh/en/basket`, { waitUntil: "networkidle" })
  const bar = async () => (await page.locator(name).boundingBox())!
  expect((await bar()).y).toBeGreaterThan(600)
  const hidden: string[] = []; let steps = 0
  for (; steps < 80; steps++) {
    await page.keyboard.press("Tab")
    const at = await page.evaluate((name) => {
      const el = document.activeElement; if (!el || el === document.body) return null
      const b = el.getBoundingClientRect(), fixed = !!el.closest(`${name}, .dock`), top = document.querySelector(name)!.getBoundingClientRect().top
      return { name: el.textContent?.trim().slice(0, 40) || el.outerHTML.slice(0, 80), under: !fixed && b.top >= top }
    }, name)
    if (!at) break
    if (at.under) hidden.push(at.name)
  }
  expect(steps).toBeGreaterThan(20); expect(hidden).toEqual([])

  const above = async (what: string) => { const box = page.locator(what); await box.waitFor(); const b = (await box.boundingBox())!; expect(b.y + b.height, what).toBeLessThanOrEqual((await bar()).y + 1) }
  await page.evaluate(() => scrollTo(0, 0)); await context.setOffline(true)
  await above(".app-bar-offline")
  // A change that can't be sent says so.
  await page.locator(".line-count button").last().click()
  await above(".said p")
  await context.close()
}, 60_000)
})
