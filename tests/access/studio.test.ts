// The header of the studio design says what the basket comes to. designs.test.ts checks its pages with an empty one.
import { cpSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>, browser: Browser

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  shop = await startShop({ design: "studio" })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); await shop?.stop() })

it("says in the header what the basket comes to, and keeps it right without a new page", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }), button = page.locator(".bagged")
  const says = (words: RegExp) => expect.poll(() => button.locator(".name").innerText(), { timeout: 8000 }).toMatch(words)
  await page.goto(`${site}/shop/gh/en/products/paint`)
  await says(/^Basket$/)
  await page.locator('form.buy .go button:not([name="now"])').first().click()
  const total = page.locator(".tray footer .price").last()
  await total.waitFor()
  const one = await total.innerText()
  expect(await button.locator(".name").innerText()).toBe(one)
  await page.locator('.tray input[name="quantity"]').first().fill("2")
  await expect.poll(() => total.innerText(), { timeout: 8000 }).not.toBe(one)
  expect(await button.locator(".name").innerText()).toBe(await total.innerText())
  // A new page asks again, and says it to those who hear the page too.
  const two = await total.innerText()
  await page.goto(`${site}/shop/gh/en`)
  await expect.poll(() => button.innerText(), { timeout: 8000 }).toContain(two)
  expect(await button.textContent()).toMatch(/^Basket, /)
  await page.close()
})
