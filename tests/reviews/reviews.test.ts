// Reviews in the built app, by somebody who ordered without an account: only a real, paid order lets them write one.
import { cpSync } from "node:fs"
import axe from "axe-core"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { board, KEY } from "../web/board.mjs"
import { site, startShop, visitor } from "../web/start"

const BOARD = 4391, page = "/shop/gh/en/products/paint", form = `${page}/review`
const said = { stars: "4", words: "Covers well.\r\nDries fast. <script>x</script>", name: "Ama" }
let shop: Awaited<ReturnType<typeof startShop>>, desk: ReturnType<typeof board>
let browser: Browser
const plainly = (html: string) => html.replaceAll("<!-- -->", "")
async function order(v: ReturnType<typeof visitor>) {
  shop.back.state.paid = true
  await v("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  await v("/shop/gh/en/checkout/save-address", { email: "a@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await v("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  await v("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "170" })
  expect((await v("/shop/payment/return")).to).toContain("/gh/en/order")
  return [...shop.back.state.orders.values()].at(-1)
}
/** The shop asks for approved reviews every 15 seconds. */
async function until(want: (html: string) => boolean) {
  for (let i = 0; i < 100; i++) { const { body } = await visitor()(page); if (want(body)) return plainly(body); await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The product page never changed")
}

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  desk = board(BOARD); Object.assign(process.env, { SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY }); shop = await startShop()
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); shop?.stop(); desk?.server.close() })

it("shows no stars and no rating data while nobody has reviewed the product", async () => {
  const { body } = await visitor()(page)
  expect(body).toContain("No reviews yet"); expect(body).toContain(`href="${form}"`)
  expect(body).not.toContain("★"); expect(body).not.toContain("aggregateRating")
  expect((await visitor()("/shop/gh/en/products")).body).not.toContain("★")
})

it("lets nobody write one who didn't buy it, whatever they send", async () => {
  const v = visitor()
  expect((await v(form)).body).toContain("We found no order of this product")
  await v(`${form}/save`, { ...said, by: "x".repeat(43), proof: "x".repeat(43), order: "order_cart_1" })
  expect(desk.state.asks).toEqual([])
  expect((await v(`${form}/save`, said, { origin: "https://evil.test" })).status).toBe(403)
})

it("takes one review from an order that is paid and had time to arrive, and shows it once it is approved", async () => {
  const v = visitor(), o = await order(v)
  expect((await v(form)).body).toContain("once your order is paid")
  Object.assign(o, { payment_status: "captured", created_at: new Date().toISOString() })
  expect((await v(form)).body).toContain("You can review it once you have it, from")
  await v(`${form}/save`, said); expect(desk.state.reviews).toEqual([])
  o.created_at = new Date(Date.now() - 6 * 86_400_000).toISOString()
  const open = await v(form)
  expect(open.body).toContain('name="stars"'); expect(open.body).toMatch(/<meta name="robots" content="noindex, nofollow"/); expect(open.headers["cache-control"]).toContain("no-store")

  expect((await v(`${form}/save`, { ...said, stars: "9" })).to).toContain("error=review_details")
  expect((await v(`${form}/save`, { ...said, words: "  " })).to).toContain("error=review_details")
  expect((await v(`${form}/save`, said)).to).toMatch(/\/review$/)
  const [kept] = desk.state.reviews
  expect(kept).toMatchObject({ shop: "north", product: "prod_1", stars: 4, words: "Covers well.\nDries fast. <script>x</script>", name: "Ama", lang: "en", state: "waiting" })
  // Nothing that tells who it was leaves the shop.
  expect(JSON.stringify(desk.state.asks)).not.toMatch(/example\.test|order_|Test Street|\+233/)
  expect((await v(form)).body).toContain("it shows here once we have checked it")
  expect((await visitor()(page)).body).not.toContain("Covers well")

  // Sending it again changes the one they have.
  await v(`${form}/save`, { ...said, stars: "5" }); expect(desk.state.reviews).toHaveLength(1)
  Object.assign(desk.state.reviews[0], { state: "shown", answer: "Thank you, Ama." })
  desk.state.reviews.push({ ...desk.state.reviews[0], by: "other", proof: "other", stars: 2, words: "Too thin.", name: "Kofi", answer: undefined })
  const body = await until((x) => x.includes("Covers well"))
  expect(body).toContain("3.5"); expect(body).toContain("out of 5 stars, 2 reviews"); expect(body).toContain("Too thin."); expect(body).toContain("Answer from North Tools"); expect(body).toContain("&lt;script&gt;x")
  expect(body).toContain('"aggregateRating":{"@type":"AggregateRating","ratingValue":3.5,"bestRating":5,"reviewCount":2}')
  expect(plainly((await visitor()("/shop/gh/en/products")).body)).toContain("out of 5 stars, 2 reviews")
  expect((await v(form)).body).toContain("Your review is on the product")
}, 60_000)

it("has no accessibility fault on a phone or a wide screen, and works by keyboard and without scripts", async () => {
  const v = visitor(), o = await order(v)
  Object.assign(o, { payment_status: "captured", fulfillment_status: "delivered", created_at: new Date().toISOString() })
  const cookies = [...v.jar].map(([name, value]) => ({ name, value, url: site }))
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
    const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }); await context.addCookies(cookies)
    const tab = await context.newPage()
    for (const path of [page, "/shop/gh/en/products", form]) {
      await tab.goto(site + path); await tab.waitForFunction(() => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]')); await tab.evaluate(axe.source)
      const { violations } = await tab.evaluate(() => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } }))
      expect(violations.flatMap((x) => x.nodes.map((n) => `${path}: ${x.id}: ${n.target.join(" ")}`))).toEqual([])
      expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width)
    }
    await context.close()
  }
  const context = await browser.newContext({ javaScriptEnabled: false }); await context.addCookies(cookies)
  const tab = await context.newPage(); await tab.goto(site + form)
  await tab.getByRole("radio", { name: "4 · Good" }).focus(); await tab.keyboard.press("Space")
  await tab.getByLabel("What should other shoppers know?").fill("By keyboard"); await tab.getByLabel("Name to show").fill("Efua"); await tab.keyboard.press("Enter")
  await tab.getByText("Thank you. We have your review").waitFor(); await context.close()
}, 60_000)

it("keeps the reviews and thanks nobody while the dashboard is away", async () => {
  const v = visitor(), o = await order(v)
  Object.assign(o, { payment_status: "captured", fulfillment_status: "delivered", created_at: new Date().toISOString() })
  expect((await v(form)).body).toContain('name="stars"')
  desk.state.down = true
  expect((await v(`${form}/save`, said)).to).toContain("error=review")
  const after = (await v(`${form}?error=review`)).body
  expect(after).toContain("Your review was not saved"); expect(after).not.toContain("Thank you")
  expect((await visitor()(page)).body).toContain("Too thin.")
  desk.state.down = false
}, 30_000)

it("lets the writer change a refused review or delete it", async () => {
  const v = visitor(), o = await order(v)
  Object.assign(o, { payment_status: "captured", fulfillment_status: "delivered", created_at: new Date().toISOString() })
  await v(`${form}/save`, { ...said, name: "Yaw" })
  const mine = () => desk.state.reviews.find((r) => r.name === "Yaw")
  Object.assign(mine(), { state: "refused", reason: "off-topic" })
  expect(plainly((await v(form)).body)).toContain("Reason: it is not about the product")
  await v(`${form}/save`, { ...said, name: "Yaw", words: "Good paint" }); expect(mine().state).toBe("waiting")
  expect((await v(`${form}/save`, { remove: "1" })).to).toContain("removed=1"); expect(mine()).toBeUndefined()
}, 30_000)
