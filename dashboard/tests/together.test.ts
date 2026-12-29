// A person at the dashboard in a real browser, and the built shop beside it: from typing a page to a customer reading it.
import { type ChildProcess, spawn } from "node:child_process"
import { request } from "node:http"
import { resolve } from "node:path"
import sharp from "sharp"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { medusa } from "../../tests/web/medusa.mjs"
import { KEY, LOBBY, ORIGIN, PORT, published, startDashboard } from "./start"

const SHOP = 3390, BACK = 4990
let board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, back: ReturnType<typeof medusa>, browser: Browser, page: Page
const pictures = process.env.PICTURES
const look = async (name: string, on = page) => { if (pictures) await on.screenshot({ path: `${pictures}/${name}.png`, fullPage: true }) }
const customer = (path: string, host = "south.localhost:3100", more: Record<string, string> = {}) => new Promise<{ status: number; body: string }>((done) => {
  request({ host: "127.0.0.1", port: SHOP, path, headers: { host, ...more } }, (r) => { let body = ""; r.on("data", (x) => (body += x)); r.on("end", () => done({ status: r.statusCode!, body })) }).on("error", () => done({ status: 0, body: "" })).end()
})
const errors: string[] = []
/** The editor hands its text to the form when the browser is idle, up to half a second later. Publishing before that sends an empty text, so this waits its turn behind the editor. */
const write = async (text: string) => {
  await page.locator("[contenteditable=true]").first().click()
  await page.keyboard.type(text)
  await page.evaluate(() => new Promise<void>((done) => { requestIdleCallback(() => done()) }))
}

beforeAll(async () => {
  board = await startDashboard()
  back = medusa(BACK, "http://pay.localhost:9922")
  shop = spawn("node", ["../.next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: resolve("../config/test.json"),
    MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: `http://127.0.0.1:${PORT}`, SETTINGS_KEY: KEY, PREVIEW_ORIGIN: `http://localhost:${SHOP}` } })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), // The shop was built for port 3100; its styles come from the copy running here.
    args: ["--no-sandbox", `--host-resolver-rules=MAP north-host.localhost:3100 127.0.0.1:${SHOP}`] })
  page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  page.setDefaultTimeout(10_000)
  page.on("pageerror", (e) => errors.push(e.message))
})
afterAll(async () => { await browser?.close(); shop?.kill(); back?.server.close(); await board?.stop() })

it("takes a person from sign-in to a page that customers read", async () => {
  board.lobby.state.person = board.owner
  await page.goto(ORIGIN)
  await page.getByRole("link", { name: "Sign in with AccessLobby" }).waitFor()
  await look("1-sign-in")
  await page.getByRole("link", { name: "Sign in with AccessLobby" }).click()
  await page.waitForURL(`http://127.0.0.1:${LOBBY}/**`)
  await page.goto(board.lobby.approve(page.url())) // what the person does on AccessLobby's own page
  await page.getByRole("heading", { name: "Your shops" }).waitFor()
  await look("2-home")

  await page.goto(`${ORIGIN}/admin/collections/pages/create`)
  await page.locator("#field-shop .rs__control").click()
  await page.getByRole("option", { name: "South Garden" }).click()
  await page.fill("#field-name", "returns")
  await page.fill("#field-title", "Returns and refunds")
  await write("Bring it back within seven days.")
  await look("3-page")
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()

  await page.goto(`${ORIGIN}/admin/collections/articles/create`)
  await page.locator("#field-shop .rs__control").click()
  await page.getByRole("option", { name: "South Garden" }).click()
  await page.fill("#field-title", "Sowing in the dry season")
  await page.fill("#field-description", "What to sow, and how to keep it wet.")
  await write("Water early in the morning.")
  await look("3-article")
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()

  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.fill("#field-look__tagline", "Seeds and tools for every garden")
  await look("4-shop-look")
  await page.getByRole("button", { name: "Words and links" }).click()
  await page.fill("#field-content__notice", "Closed on Friday")
  await look("5-shop-words")
  await page.setViewportSize({ width: 390, height: 844 })
  await look("5-shop-words-phone")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole("button", { name: "Search engines" }).click()
  await page.fill("#field-search__homeTitle", "Garden")
  await page.getByText("Home page, English: The title is short.").waitFor()
  await page.getByRole("button", { name: "Add List" }).click()
  await page.fill("#field-search__lists__0__handle", "paint")
  await page.fill("#field-search__lists__0__title", "garden")
  await page.getByText("Category paint, English: Another page has the same title.").waitFor()
  await look("13-search")
  await page.fill("#field-search__homeTitle", "Seeds and tools for your garden in {country}")
  await page.fill("#field-search__lists__0__title", "Paint for every wall in {country}")
  await page.locator(".search-advice").waitFor({ state: "detached" })
  await page.getByRole("button", { name: "Countries and payment" }).click()
  await look("6-shop-countries")
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()

  await page.goto(`${ORIGIN}/admin/collections/pictures/create`)
  await page.setInputFiles("input[type=file]", { name: "banner.png", mimeType: "image/png", buffer: await sharp({ create: { width: 2000, height: 1000, channels: 3, background: "#1d6b3a" } }).png().toBuffer() })
  await page.fill("#field-title", "Rows of seedlings")
  await page.locator("#field-shop .rs__control").click()
  await page.getByRole("option", { name: "South Garden" }).click()
  await look("8-picture")
  await page.getByRole("button", { name: "Save", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()

  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Words and links" }).click()
  await page.getByRole("button", { name: "Add Part" }).click()
  await page.getByRole("button", { name: "Banner", exact: true }).click()
  await page.fill("#field-content__home__0__title", "Planting season is here")
  await page.getByRole("button", { name: "Choose one you have" }).last().click()
  await page.getByRole("button", { name: /Rows of seedlings/ }).first().click()
  await page.getByRole("button", { name: "Add Part" }).click()
  await page.getByRole("button", { name: "New products" }).click()
  await page.getByRole("button", { name: "Add Part" }).click()
  await page.getByRole("button", { name: "Short promises" }).click()
  await page.getByRole("button", { name: "Add Promise" }).click()
  await page.fill("#field-content__home__2__promises__0__title", "Collect it yourself")
  await look("9-home-page")
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()

  let body = ""
  for (let i = 0; i < 150 && !body.includes("Planting season is here"); i++) { await new Promise((r) => setTimeout(r, 200)); body = (await customer("/gh/en")).body }
  expect(body).toContain("<title>Seeds and tools for your garden in Ghana</title>"); expect((await customer("/gh/en/categories/paint")).status).toBeLessThan(500)
  expect(body).toContain("Collect it yourself"); expect(body).toContain("Closed on Friday"); expect(body).toContain("Seeds and tools for every garden")
  expect((await customer("/gh/en/pages/returns")).body).toContain("Bring it back within seven days.")
  const article = (await customer("/gh/en/articles/sowing-in-the-dry-season")).body
  expect(article).toContain("Water early in the morning."); expect((await customer("/gh/en/articles")).body).toContain("What to sow, and how to keep it wet.")

  // The customer's picture comes from the shop, smaller, and never from the dashboard.
  const picture = /<section class="banner"[^>]*><img[^>]* src="([^"]+)"/.exec(body)?.[1]
  expect(picture).toMatch(/^\/media\/960\//); expect(body).not.toContain(ORIGIN)
  expect((await customer(picture!)).status).toBe(200)

  await page.goto(`${ORIGIN}/admin`)
  await page.getByText("The shop's server is connected.").waitFor()
  await look("7-home-after")
  expect(errors).toEqual([])
}, 90_000)

it("shows a draft and its new design on the preview address, and to customers once it is published", async () => {
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Look and contact" }).click()
  await page.fill("#field-look__tagline", "Only a draft")
  await page.getByRole("radio", { name: /^Market/ }).check()
  await look("12-designs")
  await page.getByRole("button", { name: "Save draft" }).click()
  await page.getByText(/successfully/i).first().waitFor()
  await page.goto(`${ORIGIN}/admin`)
  await page.getByText("Published, with changes that are not public yet").waitFor()
  const link = await page.getByRole("link", { name: "See the latest draft" }).last().getAttribute("href")
  const preview = await browser.newPage()
  let seen = ""
  for (let i = 0; i < 25 && !seen.includes("Only a draft"); i++) {
    await preview.goto(link!)
    await preview.goto(`http://localhost:${SHOP}/south/gh/en`)
    seen = await preview.content()
    if (!seen.includes("Only a draft")) await new Promise((r) => setTimeout(r, 1000))
  }
  expect(seen).toContain("Only a draft"); expect(seen).toContain('data-design="market"')
  await preview.setViewportSize({ width: 1280, height: 900 }); await look("10-draft-shop", preview)
  await preview.setViewportSize({ width: 390, height: 844 }); await look("11-draft-shop-phone", preview)
  const before = (await customer("/gh/en")).body
  expect(before).not.toContain("Only a draft"); expect(before).toContain('data-design="studio"')
  expect((await customer("/south/gh/en", `localhost:${SHOP}`)).status).toBe(403)

  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()
  let after = ""
  for (let i = 0; i < 150 && !after.includes('data-design="market"'); i++) { await new Promise((r) => setTimeout(r, 200)); after = (await customer("/gh/en")).body }
  expect(after).toContain('data-design="market"'); expect(after).toContain("Only a draft"); expect(after).toContain("Planting season is here")
}, 90_000)

it("shows the draft beside its form, new at every save, and offers the shop's own places for a link", async () => {
  back.state.categories = [{ id: "c1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }]
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.locator("#live-preview-toggler").click()
  const beside = page.frameLocator("iframe")
  await beside.getByText("Only a draft").first().waitFor()
  await page.getByRole("button", { name: "Look and contact" }).click()
  await page.fill("#field-look__tagline", "Seen beside the form")
  await page.getByRole("button", { name: "Save draft" }).click()
  await beside.getByText("Seen beside the form").first().waitFor()
  await look("14-beside")
  await page.getByRole("button", { name: "Words and links" }).click()
  const to = page.locator("#field-content__noticeTo"), choose = page.getByRole("combobox", { name: "Choose where it goes" }).first()
  await choose.selectOption({ label: "Returns and refunds" })
  expect(await to.inputValue()).toBe("/pages/returns")
  await to.fill("/pages/nowhere")
  await page.getByText("This shop has no page with this address yet.").waitFor()
  await page.locator("#live-preview-toggler").click()
  await page.locator("iframe").waitFor({ state: "hidden" })
  expect(errors).toEqual([])
}, 90_000)

it("makes a menu by mouse and keyboard, shows it before it is public, and gives it to one shop's customers", async () => {
  back.state.categories = [{ id: "c1", name: "Paint", handle: "paint", parent_category_id: null, rank: 0 }]
  await page.goto(`${ORIGIN}/admin`)
  await page.getByRole("link", { name: "Menus", exact: true }).click()
  await page.waitForURL("**/collections/menus**"); await page.goto(`${ORIGIN}/admin/collections/menus/create`)
  await page.fill("#field-name", "Main menu")
  await page.locator("#field-shop input").first().click(); await page.getByRole("option", { name: "South Garden" }).click()
  const add = page.getByRole("button", { name: "Add a link", exact: true }), rows = page.locator(".tree-rows > li"), names = () => page.locator(".tree-name b").evaluateAll((all) => all.map((b) => b.firstChild?.textContent ?? "")), levels = () => rows.evaluateAll((all) => all.map((el) => Number(getComputedStyle(el).getPropertyValue("--level"))))
  const write = async (words: string, to?: string) => { await add.click(); await page.getByLabel(/^Words( in English)?$/).fill(words); if (to) await page.getByLabel("Goes to").fill(to) }
  // A beginning from what the shop has, and back. Then several at once, and back.
  const undo = page.getByRole("button", { name: "Undo" })
  await page.locator(".tree-none .tree-add").first().waitFor(); await look("18-menu-start"); await page.locator(".tree-none .tree-add").first().click()
  expect((await names())[0]).toBe("Shop"); await undo.click(); expect(await names()).toEqual([])
  await page.getByText("Add several at once").click()
  for (const name of ["Returns and refunds", "All brands"]) await page.locator(".tree-several").getByLabel(name).check()
  await look("19-menu-several"); await page.getByRole("button", { name: "Add 2 links" }).click(); expect(await names()).toEqual(["Returns and refunds", "All brands"])
  await page.getByRole("button", { name: "Remove All brands" }).click(); await undo.click(); expect(await names()).toEqual(["Returns and refunds", "All brands"]); await undo.click(); expect(await names()).toEqual([])

  await write("Garden", "/products"); await page.getByLabel(/^A word after it(, in English)?$/).fill("New"); await write("Seeds", "/search?q=seeds"); await write("Help")
  // A link with no words takes them from the place that was chosen.
  await add.click(); await page.getByRole("combobox", { name: "Choose where it goes" }).selectOption({ label: "Returns and refunds" })
  await add.click(); await page.getByLabel("Or find a product").fill("paint"); await page.locator(".tree-find li button").first().click()
  expect(await page.getByLabel("Goes to").inputValue()).toMatch(/^\/products\/./)
  const [, , , returns, product] = await names(); expect([returns, product!.length > 0]).toEqual(["Returns and refunds", true])
  await page.getByRole("button", { name: "Add all categories" }).click()
  await look("20-menu-form")

  const grip = (words: string) => page.getByRole("button", { name: `Move ${words}`, exact: true })
  /** Drags one row onto the height of another, so far to the side. */
  const drag = async (words: string, onto: string, side: number, below = true) => {
    await grip(words).scrollIntoViewIfNeeded()
    const a = (await grip(words).boundingBox())!, b = (await rows.filter({ has: grip(onto) }).boundingBox())!, x = a.x + a.width / 2
    await page.mouse.move(x, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(x + 6, a.y + a.height / 2 + 6)
    await page.mouse.move(x + side, below ? b.y + b.height - 4 : b.y + 4, { steps: 6 }); if (words === "Returns and refunds") await look("21-menu-drag"); await page.mouse.up()
  }
  // The open one closes when something is dragged.
  await page.locator(".tree-name[aria-expanded=true]").click()
  await drag("Seeds", "Garden", 30); expect(await levels()).toEqual([0, 1, 0, 0, 0, 0])
  await drag("Returns and refunds", "Help", 30); expect(await levels()).toEqual([0, 1, 0, 1, 0, 0])
  await drag("Shop", "Garden", 0, false); expect((await names()).slice(0, 3)).toEqual(["Shop", "Garden", "Seeds"])
  // The product goes under Seeds with the arrow keys alone: up over Help and what is under it, then to the right twice.
  await grip(product!).focus(); for (const key of ["ArrowUp", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key)
  expect(await names()).toEqual(["Shop", "Garden", "Seeds", product, "Help", "Returns and refunds"]); expect(await levels()).toEqual([0, 0, 1, 2, 0, 1])
  expect(await page.evaluate(() => document.activeElement?.getAttribute("aria-label"))).toBe(`Move ${product}`)
  await page.getByText(`${product}: number 1 of 1 under Seeds`).waitFor({ state: "attached" })

  // By a finger too: Help goes up over Garden with what is under it, and Undo brings it back.
  const touch = await page.context().newCDPSession(page), finger = (type: string, x?: number, y?: number) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] } as never)
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true }); await grip("Garden").evaluate((el) => el.scrollIntoView({ block: "center" }))
  const a = (await grip("Help").boundingBox())!, b = (await rows.filter({ has: grip("Garden") }).boundingBox())!, x = a.x + a.width / 2
  await finger("touchStart", x, a.y + 20); for (const y of [a.y + 5, (a.y + b.y) / 2, b.y + 6, b.y + 4]) await finger("touchMove", x, y); await finger("touchEnd")
  await expect.poll(names).toEqual(["Shop", "Help", "Returns and refunds", "Garden", "Seeds", product]); await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false })
  await undo.click(); expect(await names()).toEqual(["Shop", "Garden", "Seeds", product, "Help", "Returns and refunds"])

  await page.getByRole("button", { name: "Save draft" }).click()
  await page.getByText(/successfully/i).first().waitFor()
  expect(await levels()).toEqual([0, 0, 1, 2, 0, 1])
  await page.locator("#live-preview-toggler").click()
  const beside = page.frameLocator("iframe")
  await beside.getByText(/^Garden/).first().waitFor({ state: "attached" })
  // As a computer shows it, though the room beside the form is narrow.
  await beside.locator(".wayline").getByText("Garden").waitFor().catch(async (e) => { await look("22-menu-beside"); throw e }); await page.waitForTimeout(400); await look("22-menu-beside")
  expect((await customer("/gh/en")).body).not.toContain(">Garden")
  await page.locator("#live-preview-toggler").click(); await page.locator("iframe").waitFor({ state: "hidden" })
  await page.setViewportSize({ width: 390, height: 844 }); await look("23-menu-phone"); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).nth(0).waitFor()
  let body = ""
  for (let i = 0; i < 150 && !body.includes(">Garden"); i++) { await new Promise((r) => setTimeout(r, 200)); body = (await customer("/gh/en")).body }
  expect(body).toContain(">Garden"); expect(body).toContain('/gh/en/categories"'); expect(body).toMatch(/Garden[^"]{0,20}<small class="waymark">New</); expect(body).toMatch(/href="[^"]*\/gh\/en\/search\?q=seeds"/)
  const { storefronts } = (await published()).body; expect(storefronts.filter((s: { content?: { menus?: unknown } }) => s.content?.menus).map((s: { id: string }) => s.id)).toEqual(["south"])
  expect(errors).toEqual([])
}, 90_000)

it("fills a part that was added while an answer was on its way", async () => {
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "North Tools" }).first().click()
  await page.getByRole("button", { name: "Words and links" }).click()
  await page.locator("form[data-form-ready=true]").first().waitFor()
  // Holds the answer to the first part until the second one has just been added.
  let caught = () => {}, letGo = () => {}, first = true
  const held = new Promise<void>((done) => { caught = done }), added = new Promise<void>((done) => { letGo = done })
  await page.route("**/admin/**", async (route) => {
    if (!first || route.request().method() !== "POST" || !route.request().postData()?.includes('"blockType":"newest"')) return route.fallback()
    first = false
    const answer = await route.fetch(); caught(); await added; await route.fulfill({ response: answer })
  })
  const add = async (part: string) => { await page.getByRole("button", { name: "Add Part" }).click(); await page.getByRole("button", { name: part }).click() }
  await add("New products"); await held
  await page.getByRole("button", { name: "Add Part" }).click()
  await page.getByRole("button", { name: "Short promises" }).click().then(letGo)
  await page.getByRole("button", { name: "Add Promise" }).click()
  await page.locator("#field-content__home__1__promises__0__title").waitFor()
  await page.unroute("**/admin/**")
  expect(errors).toEqual([])
}, 60_000)

it("takes a customer's review to staff, and to the product's page once somebody approves it", async () => {
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Countries and payment" }).click()
  await page.getByLabel("Customers may review what they bought").check()
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()
  const sent = (words: string) => fetch(`${ORIGIN}/reviews`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ do: "save", shop: "south", product: "prod_1", by: "b".repeat(43), proof: "p".repeat(43), title: "Paint", stars: 4, words, name: "Ama", lang: "en" }) })
  expect((await sent("Covers well in one coat.")).status).toBe(200)

  await page.goto(`${ORIGIN}/admin`)
  await page.getByRole("link", { name: "1 review waits for a look" }).click()
  await look("13-reviews")
  await page.locator("tbody a").first().click()
  await page.locator("#field-words").waitFor()
  // The customer's words are there to read, not to change.
  expect(await page.locator("#field-words blockquote").textContent()).toBe("Covers well in one coat."); expect(await page.locator("#field-words").locator("input, textarea").count()).toBe(0)
  const show = async () => {
    await page.getByText("Show it", { exact: true }).click()
    await page.getByRole("button", { name: "Save", exact: true }).click()
  }
  // The customer changes it while it is open here: nobody approves words they never read.
  await sent("Covers well in two coats.")
  await show(); await page.getByText("The customer changed this review").first().waitFor()
  await page.reload(); await page.fill("#field-answer", "Thank you, Ama.")
  await look("14-review")
  await show(); await page.getByText(/successfully/i).first().waitFor()
  let body = ""
  for (let i = 0; i < 100 && !body.includes("Covers well in two coats."); i++) { await new Promise((r) => setTimeout(r, 200)); body = (await customer("/gh/en/products/paint")).body }
  expect(body).toContain("Covers well in two coats."); expect(body).toContain("Thank you, Ama."); expect(body).toContain('"aggregateRating"')
  await page.setViewportSize({ width: 390, height: 844 }); await look("15-review-phone"); await page.setViewportSize({ width: 1280, height: 900 })
  expect(errors).toEqual([])
}, 60_000)

it("shows staff the visits and baskets the shop counted", async () => {
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Countries and payment" }).click()
  await page.getByLabel("Count visits, baskets and orders").check()
  await page.getByRole("button", { name: "Publish", exact: true }).click()
  await page.getByText(/successfully/i).first().waitFor()
  // A person comes from a search engine until the shop has the new setting, and what it counted has arrived.
  const visitor = { "user-agent": "Mozilla/5.0 (Linux; Android 14)", accept: "text/html", referer: "https://www.google.com/" }
  const row = page.getByRole("row", { name: /Search engines/ })
  for (let i = 0; i < 40 && !(await row.count()); i++) { await customer("/gh/en/products/paint", undefined, visitor); await customer("/gh/en/search?q=purple+ladder", undefined, visitor); await new Promise((r) => setTimeout(r, 1000)); await page.goto(`${ORIGIN}/admin/totals?shop=south&days=7`) }
  await row.waitFor()
  // Numbers as in a busy shop, for the picture only.
  if (pictures) {
    const day = new Date().toISOString().slice(0, 10)
    await fetch(`${ORIGIN}/totals`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ batch: crypto.randomUUID(), totals: [{ shop: "south", day, country: "gh", steps: { visit: 1240, product: 2310, search: 402, empty: 61, basket: 180, address: 121, delivery: 96, pay: 88, sent: 71, order: 58 }, sources: { search: 610, chat: 240, direct: 205, social: 130, own: 40, ai: 15 }, emptyFor: { "purple ladder": 9, "water tank": 21 } }] }) })
    await page.reload()
  }
  await look("16-totals")
  await page.setViewportSize({ width: 390, height: 844 }); await look("17-totals-phone")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.setViewportSize({ width: 1280, height: 900 })
  expect(errors).toEqual([])
}, 90_000)

it("takes a theme's own setting from its form to the customer's page", async () => {
  back.state.facts = { cetech_specifications: Array.from({ length: 20 }, (_, n) => ({ name: `Detail ${n + 1}`, value: `Value ${n + 1}` })) }
  await page.goto(`${ORIGIN}/admin`)
  await page.locator("a[href*='/collections/shops/']", { hasText: "South Garden" }).first().click()
  await page.getByRole("button", { name: "Look and contact" }).click()
  await page.getByRole("radio", { name: /^Atlas/ }).check()
  const publish = async () => { await page.getByRole("button", { name: "Publish", exact: true }).click(); await page.getByText(/successfully/i).first().waitFor() }
  /** How many specifications stand before "See all" on the customer's page, once the shop has what was published. */
  const shown = async (wanted: number) => {
    let n = 0
    for (let i = 0; i < 150 && n !== wanted; i++) {
      await new Promise((r) => setTimeout(r, 200))
      const { body } = await customer("/gh/en/products/paint")
      n = /<section class="atlas-card facts"[^>]*>.*?<\/table>/s.exec(body)?.[0].match(/<tr>/g)?.length ?? 0
    }
    return n
  }
  // A ready-made look fills the boxes, one tap brings the old ones back, and customers get what was published.
  const main = page.locator("#field-look__primary"), before = await main.inputValue(), counter = page.getByRole("button", { name: /^Counter/ })
  await counter.click(); expect(await main.inputValue()).toBe("#166534"); expect(await page.getByLabel(/^Specifications shown/).inputValue()).toBe("12"); expect(await counter.getAttribute("aria-pressed")).toBe("true")
  await look("18-looks")
  await page.getByRole("button", { name: "Back to what I had" }).click(); expect(await main.inputValue()).toBe(before); expect(await page.getByLabel(/^Specifications shown/).inputValue()).toBe("8")
  await publish(); expect(await shown(8)).toBe(8)
  await counter.click(); await publish(); expect(await shown(12)).toBe(12); expect((await customer("/gh/en/products/paint")).body).toContain("--primary:#166534")
  await page.getByLabel(/^Specifications shown/).fill("5")
  await look("18-theme-settings")
  await publish(); expect(await shown(5)).toBe(5)
  expect(errors).toEqual([])
}, 90_000)
