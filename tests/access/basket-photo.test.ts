// A photo in the basket is as large as the design means it to be, in every design and on every screen. The other
// tests have goods without a photo, whose drawing is no `img`, so a photo that shrank to nothing in its column went unseen.
import { cpSync } from "node:fs"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { site, startShop, visitor } from "../web/start"

let browser: Browser
beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(() => browser?.close())

it.each(designNames)("shows the photo of what is in the basket of %s", async (design) => {
  const shop = await startShop({ design })
  try {
    shop.back.state.picture = "http://127.0.0.1:4100/paint.jpg"
    const go = visitor(); await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
    for (const width of [320, 834, 1440]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, serviceWorkers: "block" }), page = await context.newPage()
      await context.addCookies([...go.jar].map(([name, value]) => ({ name, value, domain: new URL(site).hostname, path: "/" })))
      // Taller than wide, as many photos of a box are.
      await page.route("**/media/**", (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="49" height="92"><rect width="49" height="92" fill="red"/></svg>' }))
      await page.goto(`${site}/shop/gh/en/basket`, { waitUntil: "networkidle" })
      const photo = (await page.locator('main img.pic').first().boundingBox())!
      expect(Math.min(photo.width, photo.height), `${design}, ${width}px`).toBeGreaterThanOrEqual(40)
      await context.close()
    }
  } finally { await shop.stop() }
})
