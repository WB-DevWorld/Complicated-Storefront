// The pages a customer meets on the way to an order, checked against WCAG 2.2 AA by axe-core in a real browser, and a
// whole order made with the keyboard alone. Build first, as for tests/web. CHROME names the browser's file, and
// FIREFOX=1 runs all of it in Firefox instead.
// A machine finds only some faults: a person with a screen reader still has to try the shop.
import { cpSync, readFileSync } from "node:fs"
import http from "node:http"
import axe from "axe-core"
import { type Browser, type BrowserContext, chromium, firefox, type Page } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { mailbox } from "../web/mail.mjs"
import { site, someTexts, startShop } from "../web/start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const SCREENS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } }
const home = `${site}/shop/gh/en`
/** The same goods in the bloom design. */
const bloom = "http://spring.localhost:3100/gh/en"
let shop: Awaited<ReturnType<typeof startShop>>, payPage: http.Server, browser: Browser, context: BrowserContext, page: Page, mail: ReturnType<typeof mailbox>

const size = (id: string, value: string, stock: number) => ({ id, title: value, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [{ option_id: "o1", value }], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } })

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  const pages = ["delivery", "returns", "privacy", "contact"].map((name) => ({ name, title: { en: `About ${name}` }, body: { en: [{ kind: "paragraph", text: [{ text: "Words." }] }] } }))
  mail = mailbox(9465, FROM, PASSWORD)
  const texts = await someTexts()
  shop = await startShop({ content: { ...texts, pages: [...pages, ...texts.pages] }, record: { payments: [...JSON.parse(readFileSync("config/test.json", "utf8"))[0].payments, { provider: "pp_momo_momo", label: { en: "Mobile Money from your phone", fr: "Mobile Money depuis votre téléphone" } }], discountCodes: true, shareBasket: true, buyAgain: true, returnRequests: true, support: { answerHours: 4, list: true, wanted: true }, quoteRequests: true, buyerDetails: true, delivery: { days: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD" } }, env: { SETTINGS_URL: "http://127.0.0.1:9", SETTINGS_KEY: "test-only", MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca }, support: "help@north.test" })
  payPage = http.createServer((_, res) => { res.writeHead(200, { "content-type": "text/html" }); res.end("<title>Pay</title>") }).listen(9922)
  shop.back.state.categories = [{ id: "c_paint", name: "Paint", handle: "paint", parent_category_id: null, rank: 0, description: "Paint for walls." }]
  shop.back.state.collections = [{ id: "col_1", title: "Best", handle: "best" }]
  if (process.env.DESIGN === "market") shop.back.state.categories.push({ id: "c_gloss", name: "Gloss", handle: "gloss", parent_category_id: "c_paint", rank: 0 })
  shop.back.state.more = [{
    id: "prod_b", title: "Bucket", handle: "bucket", description: "<p>A bucket</p>", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: "col_1", categories: [{ id: "c_paint", name: "Paint", handle: "paint" }],
    metadata: { cetech_brand: "Odd", cetech_specifications: [{ name: "Finish", value: "Matt" }], cetech_documents: [{ title: "Data sheet", url: "https://files.test/a.pdf" }] },
    options: [{ id: "o1", title: "Size", values: [{ value: "4L" }, { value: "20L" }] }], variants: [size("b4", "4L", 0), size("b20", "20L", 3)],
  }]
  // Enough of one brand for a price list.
  shop.back.state.more.push(...Array.from({ length: 8 }, (_, n) => ({ ...shop.back.state.more[0], id: `row${n}`, title: `Row ${n}`, handle: `row-${n}`, categories: [], collection_id: null, options: [], metadata: { cetech_brand: "Row" }, variants: [size(`row${n}`, "4L", n)] })))
  // A design other than the first shows more on its home page, so there is more to look at.
  if (process.env.DESIGN) {
    const [one] = shop.back.state.more
    shop.back.state.categories.push({ id: "c_tools", name: "Tools", handle: "tools", parent_category_id: null, rank: 1 })
    shop.back.state.more.push(...["Odd", "Even", "Prime", "Whole", "Half"].flatMap((maker, n) => ["paint", "tools"].map((kind) => ({ ...one, id: `${kind}${n}`, title: `${kind} ${n}`, handle: `${kind}-${n}`, metadata: { cetech_brand: maker }, collection_id: null, categories: [{ id: `c_${kind}`, name: kind, handle: kind }] }))))
  }
  // Firefox has no permission for reading what was copied, only this setting for tests.
  browser = process.env.FIREFOX ? await firefox.launch({ firefoxUserPrefs: { "dom.events.testing.asyncClipboard": true } }) : await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); payPage?.close(); await shop?.stop(); mail?.server.close() })

/** The faults on the page as it is now, in words that say where to look. */
async function faults(where: string) {
  // Without the styles, sizes and colours mean nothing.
  expect(await page.evaluate(() => getComputedStyle(document.body).margin), `${where}: the styles`).toBe("0px")
  // React holds late parts of a page back for a moment, and axe passes over what is hidden.
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]'))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  return violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}: ${n.failureSummary?.split("\n").slice(1).join(" ").trim()}`))
}
const open = async (path: string, status = 200) => expect((await page.goto(path.startsWith("http") ? path : home + path))?.status(), path).toBe(status)

/** Opens a page and waits until its helper listens. Before that, "add" and "look" lead to another page, as they do without scripts. */
async function openWithHelper(path: string) {
  await page.addInitScript(() => {
    const add = window.addEventListener
    window.addEventListener = function (this: Window, ...a: Parameters<typeof add>) { if (a[0] === "said") document.documentElement.dataset.helper = ""; return add.apply(this, a) } as typeof add
  })
  await open(path); await page.waitForSelector("html[data-helper]")
}

/** Presses Tab until the thing has the focus, as a person without a mouse does. */
async function tabTo(selector: string) {
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press("Tab")
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return
  }
  throw new Error(`The keyboard never reaches ${selector} on ${page.url()}`)
}
/** The search box, in sight and ready to type in. A design may keep it behind a button of its own, or in the menu on a phone. */
async function searchBox() {
  const box = page.locator('[role="combobox"]:visible').first()
  if (!await box.count()) { await tabTo(await page.isVisible('[popovertarget="find"]:visible') ? '[popovertarget="find"]' : '.top [popovertarget="menu"]'); await page.keyboard.press("Enter") }
  await box.click(); return box
}
const press = async (selector: string, until: string) => { await tabTo(selector); await Promise.all([page.waitForURL(until), page.keyboard.press("Enter")]) }

describe.each(Object.entries(SCREENS))("on a %s", (screen, viewport) => {
  beforeEach(async () => {
    shop.back.state.paid = false
    context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
    // Shorter than the whole test may take, so a failure names the line that waited.
    page.setDefaultTimeout(10_000)
    return () => context.close()
  })

  it("has no fault on the pages before the basket", async () => {
    const found: string[] = []
    for (const path of [`${site}/shop`, "", "/products", "/categories", "/categories/paint", "/categories/paint?brand=Odd", "/collections/best", "/prices", "/prices/brands/row", "/brands", "/search?q=paint", "/search?q=nothing-like-it", "/products/paint", "/products/bucket", "/products/bucket?v=b4", "/articles", "/articles/choose-a-brush", "/articles/paint-sizes", "/articles/topics/painting", "/pages/spring", "/help", "/help?product=paint&error=help_details", "/basket", "/basket/shared?p=1.2-9.1", "/basket/shared?p=0", "/quote", "/quote?p=1.2&error=quote_failed", "/wanted", "/wanted?product=paint&missing=version", "/wanted?product=bucket&error=want_details", "/newsletter", "/newsletter?error=email", `${site}/shop/tg/fr/articles/store-paint`, `${site}/shop/tg/fr/products/paint`, `${site}/shop/offline`]) {
      await open(path); found.push(...await faults(path || "home"))
      // The box for programs that fill in forms: a customer who sees it and fills it in would lose the message.
      if (/^\/(help|wanted)/.test(path)) expect(await page.locator(".trap").evaluateAll((all) => all.length > 0 && all.every((x) => Math.max(x.clientWidth, x.clientHeight) <= 1)), path).toBe(true)
      if (!path && process.env.DESIGN) expect(await page.locator(".promises").innerText()).toContain("How this shop sends goods")
    }
    await open("/products/none", 404); found.push(...await faults("not found"))
    expect(found).toEqual([])
  })

  it("has no fault while somebody sends a basket, buys an order again or asks to return something, by keyboard", async () => {
    const found: string[] = [], line = (id: string, product_id: string, product_title: string, variant_title: string, quantity: number) => ({ id: `l_${id}`, variant_id: id, product_id, product_title, variant_title, product_handle: "x", thumbnail: null, quantity, unit_price: 40, total: 40 * quantity })
    const id = `order_access_${screen}`, link = `${home}/order/${sealOrder({ id: "north" }, id)}`
    shop.back.state.orders.set(id, { id, display_id: 90, created_at: new Date().toISOString(), email: "ama@example.test", currency_code: "ghs", total: 290, shipping_total: 50, payment_status: "captured", items: [line("variant_1", "prod_1", "Paint", "4L", 2), line("b20", "prod_b", "Bucket", "20L", 5), line("b4", "prod_b", "Bucket", "4L", 1)] })
    await open(link); expect(await page.locator(".again li").allInnerTexts()).toEqual(["Bucket, 4L: can't be ordered now", "Bucket, 20L: only 3 (you ordered 5)"]); found.push(...await faults("an order"))
    await press('a[href$="/return"]', "**/return"); found.push(...await faults("the form for a return"))
    await tabTo('[name="r.l_b20"]'); await page.keyboard.type("2"); await tabTo('[name="reason"]'); await page.keyboard.type("It does"); await tabTo('[name="condition"]'); await page.keyboard.type("Opened")
    await tabTo('[name="note"]'); await page.keyboard.type("No handle.")
    await press(".returning button", "**/return?sent=*"); expect(await page.locator('main [role="status"] h1').innerText()).toBe("We have your request"); found.push(...await faults("a sent request"))
    await open(`${link.slice(home.length)}/return?error=return_failed`); found.push(...await faults("a request that was not sent"))
    await open(link); await press(".again form button", "**/basket")
    // A basket with goods named as Medusa names them.
    await context.clearCookies(); await openWithHelper("/products/paint"); await tabTo('form[action$="/basket/add"] button:not([type])'); await page.keyboard.press("Enter"); await page.waitForSelector("dialog.tray li")
    await open("/basket"); await tabTo(".send-on summary"); await page.keyboard.press("Enter")
    expect(await page.locator(".send-on input").inputValue()).toMatch(/\/basket\/shared\?p=/); found.push(...await faults("the link to a basket"))
    // From that basket to a request for a price.
    await press('a[href*="/quote?p="]', "**/quote?p=*"); found.push(...await faults("asking for a price"))
    for (const [box, words] of [["name", "Ama"], ["email", `${screen}@example.test`], ["phone", "+233 20 000 0000"], ["town", "Kumasi"]] as const) { await tabTo(`[name="${box}"]`); await page.keyboard.type(words) }
    await press(".returning button", "**/quote?sent=*"); expect(await page.locator('main [role="status"] h1').innerText()).toBe("We have your request"); found.push(...await faults("a sent request for a price"))
    expect(found).toEqual([])
  })

  it("has no fault while somebody signs up for the newsletter by keyboard", async () => {
    const found: string[] = [], email = `${screen}@example.test`
    await open("/products/paint")
    await tabTo('.news [name="email"]'); await page.keyboard.type(email)
    await press(".news button", "**/newsletter?sent=1"); found.push(...await faults("sent"))
    const mail = shop.mail.state.mails.at(-1) as unknown as { data: { html: string } }
    await open(mail.data.html.match(/href="([^"]+)"/)![1]!.replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))); found.push(...await faults("confirm"))
    await press(".joining button", "**/newsletter?done=1"); found.push(...await faults("done"))
    expect(await page.locator(".news").isVisible()).toBe(false)
    expect(found).toEqual([])
  })

  it("has no fault from the basket to the order, and needs no mouse", async () => {
    const found: string[] = []
    await openWithHelper("/products/paint")
    await tabTo('form[action$="/basket/add"] button:not([type])'); await page.keyboard.press("Enter")
    await page.waitForSelector("dialog.tray li"); found.push(...await faults("the basket at the side"))
    await tabTo('dialog.tray button[aria-label^="One more"]'); await page.keyboard.press("Enter")
    await page.waitForFunction(() => document.querySelector('a[href$="/basket"] .badge')?.textContent?.startsWith("2"))
    await page.keyboard.press("Escape"); await page.waitForSelector("dialog.tray", { state: "detached" })
    // The basket's own link opens it too, and from there it is a page.
    await openWithHelper("")
    await page.locator('header a[href$="/basket"]:visible, .dock a[href$="/basket"]:visible').first().focus(); await page.keyboard.press("Enter")
    await page.waitForSelector("dialog.tray li"); await press('dialog.tray footer a[href$="/basket"]', "**/basket")
    expect(await page.locator("main .pagelinks a").allTextContents()).toEqual(["About delivery", "About returns"])
    found.push(...await faults("basket"))
    await tabTo('main button[aria-label^="One less"]'); await page.keyboard.press("Enter")
    await page.waitForFunction(() => document.querySelector('a[href$="/basket"] .badge')?.textContent?.startsWith("1"))
    // Folio folds the box for a code until somebody needs it.
    if (await page.locator("details:not([open]) > .code").count()) { await tabTo("details:has(> .code) > summary"); await page.keyboard.press("Enter") }
    await tabTo('[name="code"]'); await page.keyboard.type("ten"); await press(".code button", "**/basket")
    await page.waitForSelector(".cut"); found.push(...await faults("basket with a code"))
    await press('a[href$="/checkout"]', "**/checkout")
    found.push(...await faults("checkout"))
    // In the page's own order: past the last thing on a page, Firefox gives the focus to its own buttons and not back to the page.
    for (const [name, value] of Object.entries({ name: "Ama Test", phone: "+233 20 000 0000", email: "ama@example.test", address_1: "1 Test Street", city: "Accra", province: "Greater Accra" })) {
      await tabTo(`[name="${name}"]`); await page.keyboard.type(value)
    }
    // For a business: the part opens with the keyboard, and its boxes come next.
    await tabTo(".for-business summary"); await page.keyboard.press("Enter")
    await tabTo('[name="business"]'); await page.keyboard.type("Ama Ltd"); await tabTo('[name="tin"]'); await page.keyboard.type("C0001234567")
    found.push(...await faults("checkout for a business"))
    await press('form[action$="/checkout/save-address"] button', "**/checkout/delivery")
    found.push(...await faults("delivery"))
    await tabTo('[name="option"]'); await page.keyboard.press("Space")
    await press('form[action$="/checkout/save-delivery"] button', "**/checkout/pay")
    expect(await page.locator("main .pagelinks a").allTextContents()).toEqual(["About returns", "About privacy", "About contact"])
    found.push(...await faults("pay"))
    await press('form[action$="/checkout/start"] button', "http://pay.localhost:9922/**")
    await open(`${site}/shop/payment/return`); expect(page.url()).toBe(`${home}/waiting`)
    found.push(...await faults("waiting"))
    await open(`${home}/waiting?for=gone`); found.push(...await faults("sold out while paying"))
    shop.back.state.paid = true
    await open(`${site}/shop/payment/return`); expect(page.url()).toBe(`${home}/order`)
    found.push(...await faults("order"))
    await press('main a[href*="/order/"]', "**/order/*"); found.push(...await faults("the order by its link"))
    expect(found).toEqual([])
  })

  it("has no fault in the bloom design either, with its menu and search open too", async () => {
    const found: string[] = []
    for (const path of ["", "/products", "/categories/paint", "/products/paint", "/products/bucket"]) { await open(bloom + path); found.push(...await faults(`bloom ${path || "home"}`)) }
    // On a wide screen the few categories stand in the header itself, so there is no menu to open.
    for (const id of viewport.width < 900 ? ["find", "menu"] : ["find"]) {
      await open(bloom); await tabTo(`[popovertarget="${id}"]`); await page.keyboard.press("Enter")
      await page.waitForFunction((x) => document.getElementById(x)!.matches(":popover-open"), id, { timeout: 5000 })
      found.push(...await faults(`bloom ${id}`))
    }
    // Somebody quick opens the search before the page's scripts have come. It stays open when they do.
    let arrive = () => {}; const held = new Promise<void>((done) => { arrive = done })
    await page.route("**/*.js*", async (route) => { await held; await route.continue() })
    await page.goto(bloom, { waitUntil: "commit" }); await tabTo('[popovertarget="find"]'); await page.keyboard.press("Enter")
    await page.waitForSelector("#find:popover-open"); arrive()
    await page.waitForFunction(() => Object.keys(document.getElementById("find")!).some((key) => key.startsWith("__react"))); await page.waitForTimeout(300)
    expect(await page.evaluate(() => document.getElementById("find")!.matches(":popover-open")), "still open once the scripts have come").toBe(true)
    await page.unroute("**/*.js*")
    // With key points under the picture and more to read than the description, the texts wait in panels.
    shop.back.state.facts = { cetech_model: "WP-4", cetech_key_features: { en: ["Dries in an hour", "No smell"] } }
    await open(`${bloom}/products/paint`); await tabTo(".opens button"); await page.keyboard.press("Enter")
    await page.waitForSelector(".drawer:popover-open")
    // Tabbing scrolled the page behind the drawer as far as its words are long. At its top nothing lies half under the header.
    await page.evaluate(() => scrollTo(0, 0)); found.push(...await faults("bloom details"))
    await page.keyboard.press("Escape"); expect(await page.evaluate(() => document.activeElement?.matches(".opens button")), "back where they were").toBe(true)
    shop.back.state.facts = {}
    // With a mouse, nothing may lie over the button for a closer look.
    if (viewport.width >= 900) {
      await open(`${bloom}/products`); const card = page.locator(".card:has(form[data-add])").first()
      await card.hover(); await card.locator(".peek a").click({ timeout: 5000 }); await page.waitForSelector("dialog.quick h2")
    }
    expect(found).toEqual([])
  })

  it("tells what the PIM knows about a product in a page without faults", async () => {
    shop.back.state.facts = { cetech_model: "WP-4", cetech_key_features: { en: ["Dries in an hour", "No smell"] }, cetech_applications: ["Walls"], cetech_questions: [{ question: "One coat?", answer: "Two are better." }] }
    try {
      await open("/products/paint")
      // A design with a page of its own has its own headings, and may fold an answer behind its question, or all of them behind one heading or in a panel.
      const fold = page.locator("details:not([open])", { has: page.locator("dt", { hasText: "One coat?" }) }).locator("> summary")
      if (await fold.count()) await fold.first().press("Enter")
      const panel = page.locator("#questions button")
      if (await panel.count()) await panel.first().press("Enter")
      const question = page.locator("summary", { hasText: "One coat?" }), shared = ["market", undefined].includes(process.env.DESIGN)
      if (await question.count()) await question.first().press("Enter")
      for (const words of [...(shared ? ["Key features", "WP-4", "Walls"] : []), "Dries in an hour", "Two are better."]) expect(await page.getByText(words, { exact: true }).first().isVisible(), words).toBe(true)
      // Opening the answer scrolled the page, and a bar that stays at the top then lies over half a button. That is no fault of the page.
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300)
      expect(await faults("told product")).toEqual([])
      // On a tablet the words follow the picture. They don't wait for the end of everything beside it.
      if (process.env.DESIGN === "market") {
        const size = page.viewportSize()!; await page.setViewportSize({ width: 820, height: 1100 })
        const room = await page.evaluate(() => document.querySelector(".tucked > .told")!.getBoundingClientRect().top - document.querySelector(".tucked > .gallery")!.getBoundingClientRect().bottom)
        await page.setViewportSize(size); expect(room).toBeLessThan(80)
      }
    } finally { shop.back.state.facts = {} }
  })

  it("lets everybody buy from a list, and look at a product without leaving it", async () => {
    await openWithHelper("/categories/paint")
    await tabTo('a.button[data-quick]'); await page.keyboard.press("Enter")
    await page.waitForSelector("dialog.quick h2")
    const found = await faults("quick view")
    await page.keyboard.press("Escape"); await page.waitForSelector("dialog.quick", { state: "detached" })
    expect(await page.evaluate(() => document.activeElement?.matches("[data-quick]")), "back where they were").toBe(true)
    await page.keyboard.press("Enter"); await page.waitForSelector("dialog.quick h2")
    await tabTo('dialog.quick button:not([type], [name])'); await page.keyboard.press("Enter")
    await page.waitForSelector("dialog.tray li"); expect(await page.locator("dialog.quick").count()).toBe(0)
    expect(page.url()).toBe(`${home}/categories/paint`); expect(await page.locator('a[href$="/basket"] .badge').first().textContent()).toContain("1")
    found.push(...await faults("after adding"))
    // One more, from a card this time: a product that comes in one kind.
    await openWithHelper("/products"); await tabTo('form[data-add] button:not([type])'); await page.keyboard.press("Enter")
    await page.waitForSelector("dialog.tray li"); expect(await page.locator('a[href$="/basket"] .badge').first().textContent()).toContain("2")
    // More than there is: the reason is said inside the panel, and the quantity goes back.
    const box = page.locator("dialog.tray input[name=quantity]").first(), before = await box.inputValue()
    await box.fill("5000"); await page.waitForSelector('dialog.tray [role="alert"]'); await page.waitForFunction((v) => document.querySelector<HTMLInputElement>("dialog.tray input[name=quantity]")?.value === v, before)
    found.push(...await faults("a refusal at the side"))
    for (const left of [1, 0]) {
      await tabTo('dialog.tray button[aria-label^="Remove"]'); await page.keyboard.press("Enter")
      await page.waitForFunction((n) => document.querySelectorAll("dialog.tray li").length === n, left)
    }
    expect(await page.isVisible("dialog.tray .nothing")).toBe(true)
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog.tray")), "still in the panel").toBe(true)
    found.push(...await faults("an empty basket at the side"))
    expect(found).toEqual([])
  })

  it("finds a product while typing, without a mouse", async () => {
    await open("/categories"); await searchBox(); await page.keyboard.type("buck")
    await page.waitForSelector('[role="option"].product')
    const found = await faults("search box")
    await page.keyboard.press("Escape"); expect(await page.isVisible('[role="listbox"]:visible')).toBe(false)
    await page.keyboard.type("e"); await page.waitForSelector('[role="option"].product')
    await page.keyboard.press("ArrowDown"); await Promise.all([page.waitForURL("**/products/bucket"), page.keyboard.press("Enter")])
    expect(found).toEqual([])
    // Enter alone still opens the search page.
    await page.waitForFunction(() => !document.querySelector("[popover]:popover-open")); await (await searchBox()).fill("bucket"); await Promise.all([page.waitForURL("**/search?q=bucket"), page.keyboard.press("Enter")])
  })

  it("brings the buttons along on a long page, and remembers what was looked at", async () => {
    await open("/products/bucket"); await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.endsWith("_seen"))); await open("/products/paint"); await page.waitForSelector(".recent a")
    expect(await page.locator(".recent a").evaluateAll((l) => l.map((a) => a.getAttribute("href")))).toEqual(["/shop/gh/en/products/bucket"])
    // Past the last product, so that the bar is judged and not a card that is half under it on the way down.
    await page.evaluate(() => { const main = document.querySelector<HTMLElement>("main")!, end = main.offsetTop + main.offsetHeight; main.style.minHeight = `${end + 3000}px`; scrollTo(0, end + 1000) })
    if (screen === "desktop") await page.waitForSelector(".follow button"); else expect(await page.isVisible(".buy .go")).toBe(true)
    expect(await faults("far down the product page")).toEqual([])
    if (screen === "desktop") { await Promise.all([page.waitForURL("**/checkout"), page.click('.follow button[name="now"]')]) }
  })

  it("saves and compares products on the device, without a mouse", async () => {
    await open("/saved"); await page.waitForSelector(".nothing"); const found = await faults("nothing saved")
    for (const name of ["paint", "bucket"]) {
      await open(`/products/${name}`); await page.waitForSelector(".product .keep button")
      await tabTo(".product .keep button"); await page.keyboard.press("Enter"); await page.keyboard.press("Tab"); await page.keyboard.press("Enter")
      expect(await page.locator('.product .keep [aria-pressed="true"]').count()).toBe(2)
    }
    found.push(...await faults("a saved product"))
    await open("/saved"); await page.waitForURL(/saved\?p=prod_b%2Cprod_1/); await page.waitForSelector(".card"); expect(await page.locator("main .card").count()).toBe(2)
    found.push(...await faults("saved"))
    await open("/compare"); await page.waitForSelector("table"); expect(await page.locator("tbody").textContent()).toContain("FinishMatt")
    found.push(...await faults("compare"))
    await page.click("thead button.plain"); await page.waitForURL(/compare\?p=prod_1$/); expect(await page.locator("thead a").count()).toBe(1)
    expect(found).toEqual([])
  })

  it("orders many products at once", async () => {
    await open("/quick-order"); const found = await faults("quick order")
    await page.fill("textarea", "P4, 2\nbucket\nno-such-thing"); await Promise.all([page.waitForURL(/list=/), page.click(".lines button")])
    found.push(...await faults("the lines found"))
    await Promise.all([page.waitForURL("**/basket"), page.click(".sizes > button")])
    expect(found).toEqual([])
  })

  it("shows mistakes in a form in a way everybody can find", async () => {
    await open("/checkout?error=details"); expect(await faults("checkout with a mistake")).toEqual([])
  })
})

it.each([320, 360, 390])("keeps the shop's name clear of a long country name on a phone %i px wide", async (width) => {
  context = await browser.newContext({ viewport: { width, height: 640 }, serviceWorkers: "block" }); page = await context.newPage()
  await open(`${site}/shop/cf/fr`)
  const over = await page.evaluate(() => {
    const seen = [...document.querySelectorAll("header.top :is(a, button)")].filter((e) => !e.closest("[popover], form") && e.checkVisibility()).map((e) => ({ name: e.textContent!.trim(), box: e.getBoundingClientRect() })).filter((e) => e.box.width > 1)
    return seen.flatMap((a, i) => seen.slice(i + 1).filter((b) => Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1 && Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top) > 1).map((b) => `${a.name} / ${b.name}`))
  })
  expect(over).toEqual([])
  await context.close()
})

it("keeps the bloom design's search open for somebody who opened it before the scripts came", async () => {
  context = await browser.newContext({ viewport: SCREENS.phone, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  let come = () => {}; const wait = new Promise<void>((r) => { come = r })
  await page.route(/\.js(\?|$)/, async (r) => { await wait; await r.continue() })
  await page.goto(bloom, { waitUntil: "commit" })
  await page.locator('[popovertarget="find"]:visible').first().press("Enter")
  await page.waitForSelector("#find:popover-open")
  come()
  await page.waitForFunction(() => Object.keys(document.getElementById("find")!).some((k) => k.startsWith("__reactProps"))); await page.waitForTimeout(500)
  expect(await page.locator("#find:popover-open").count()).toBe(1)
  await context.close()
})

it("shows the bloom design's search and basket in the header without scripts", async () => {
  const plain = await browser.newContext({ viewport: SCREENS.desktop, serviceWorkers: "block", javaScriptEnabled: false }), page = await plain.newPage()
  try {
    await page.goto(bloom)
    for (const x of ['.bar [popovertarget="find"]:visible', '.bar a[href$="/saved"]', '.bar a[href$="/basket"]']) expect(await page.locator(x).first().isVisible(), x).toBe(true)
  } finally { await plain.close() }
})
it("puts a product in the basket by touch on a tablet, with nothing lying over the button", async () => {
  context = await browser.newContext({ viewport: { width: 834, height: 1112 }, hasTouch: true, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  for (const [i, name] of ["bucket", "paint"].entries()) {
    await openWithHelper(`/products/${name}`)
    await page.locator('form.buy .go button:not([name="now"]):visible').first().tap({ timeout: 5000 })
    await page.waitForFunction((n) => document.querySelectorAll("dialog.tray li").length === n, i + 1)
  }
  await context.close()
})

it("fits a very narrow screen, or a page enlarged to four times its size, without scrolling sideways", async () => {
  context = await browser.newContext({ viewport: { width: 320, height: 640 }, serviceWorkers: "block" }); page = await context.newPage()
  const wide: string[] = []
  await open("/products/bucket"); await page.click('form.buy button:not([type])'); await page.waitForSelector("dialog.tray li")
  const order = `/order/${sealOrder({ id: "north" }, "order_access_phone")}`
  for (const path of [`${site}/shop`, "", order, `${order}/return`, `${site}/shop/tg/fr${order}/return`, "/basket/shared?p=1.2", "/quote?p=1.2", "/wanted", "/wanted?product=paint&missing=version", "/categories/paint", "/prices/brands/row", "/search?q=paint", "/products/paint", "/products/bucket", "/articles", "/articles/choose-a-brush", "/articles/paint-sizes", "/pages/spring", "/help?product=paint", "/saved", "/compare?p=prod_1,prod_b", "/quick-order?list=P4,2%0Abucket%0Azz", "/basket", "/checkout", `${site}/shop/tg/fr/products/bucket`, bloom, `${bloom}/categories/paint`, `${bloom}/products/bucket`]) {
    await open(path)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    if (over > 0) wide.push(`${path || "home"}: ${over}px too wide`)
  }
  await context.close()
  expect(wide).toEqual([])
})

it.runIf(process.env.DESIGN === "volt")("changes the tabs and the opening banner by keyboard, and shows both without scripts", async () => {
  context = await browser.newContext({ viewport: SCREENS.desktop, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  await open("")
  // React may hold back a part that came late for up to 300 ms, and this test presses Tab 120 times in less. A key does nothing before React has taken the tab over.
  await page.waitForFunction(() => { const tab = document.querySelector('[role="tab"]'); return tab?.checkVisibility() && Object.keys(tab).some((k) => k.startsWith("__reactProps")) })
  const shown = () => page.locator('[role="tabpanel"]:not([hidden]) h3').allTextContents()
  expect((await shown()).some((x) => x.startsWith("tools"))).toBe(false)
  await tabTo('[role="tab"][aria-selected="true"]'); await page.keyboard.press("ArrowRight")
  expect(await page.locator('[role="tab"]:focus').textContent()).toBe("Tools")
  expect((await shown()).every((x) => x.startsWith("tools"))).toBe(true)
  await page.locator(".names button", { hasText: "Tools" }).press("Enter")
  await page.waitForFunction(() => document.querySelector(".frames")!.scrollLeft > 0)
  await context.close()
  context = await browser.newContext({ javaScriptEnabled: false }); page = await context.newPage()
  await open("")
  expect(await page.locator('[role="tab"]', { hasText: "Tools" }).getAttribute("href")).toBe("/shop/gh/en/categories/tools")
  await context.close()
})

it.runIf(process.env.DESIGN === "market")("opens the categories under a resting mouse, folds them on a phone, and puts rows and banners together", async () => {
  context = await browser.newContext({ viewport: SCREENS.desktop, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  await open("")
  expect(await page.locator('.tabbed [role="tab"]').allTextContents()).toEqual(["New in the shop", "Best"])
  expect(await page.locator(".scene h2").allTextContents()).toEqual(["Walls", "Paint", "Advice"])
  expect(await page.locator(".scene .card").count()).toBeGreaterThan(0)
  const button = page.locator(".finder .all"), menu = page.locator("#menu")
  await page.waitForFunction(() => Object.keys(document.getElementById("menu")!).some((k) => k.startsWith("__reactProps")))
  await button.hover(); await menu.waitFor({ state: "visible" })
  await button.click(); expect(await menu.isVisible(), "a press just after it opened keeps it open").toBe(true)
  await menu.hover(); await page.mouse.move(5, 5); await menu.waitFor({ state: "hidden" })
  await button.focus(); await page.keyboard.press("Enter"); expect(await menu.isVisible()).toBe(true)
  await page.keyboard.press("Escape"); expect(await menu.isVisible()).toBe(false)
  await context.close()
  context = await browser.newContext({ viewport: SCREENS.phone, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  await open("")
  await page.locator('.dock [popovertarget="menu"]').click()
  const inside = page.locator("#menu a", { hasText: "Gloss" })
  expect(await inside.isVisible()).toBe(false)
  await page.locator("#menu .fold").first().click(); expect(await inside.isVisible()).toBe(true)
  await context.close()
})

it("gives the phone's bottom bar to what people need there, and says no number for nothing", async () => {
  const design = process.env.DESIGN ?? "market", found: string[] = []
  context = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  const bar = page.locator(".dock > :visible")
  for (const path of ["", "/categories/paint"]) {
    await open(path); await page.waitForLoadState("networkidle")
    expect(await page.locator(":is(.top, .dock) .badge").count(), "numbers for nothing").toBe(0)
    expect(await page.locator('.dock a[href$="/compare"]').count()).toBe(0)
    expect(await bar.count()).toBeGreaterThanOrEqual(3); expect(await bar.count()).toBeLessThanOrEqual(5)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    found.push(...await faults(`the bar on ${path || "home"}`))
    if (!path && ["market", "volt"].includes(design)) expect(await page.locator(".dock").getByRole("link", { name: "WhatsApp", exact: true }).getAttribute("href")).toBe("https://wa.me/233000000000")
  }
  await page.locator('.dock [popovertarget="menu"], .top [popovertarget="menu"]').filter({ visible: true }).first().tap()
  expect(await page.locator('#menu a[href$="/compare"]').count()).toBe(1)
  await page.evaluate(() => localStorage.setItem("sf_north_saved", '["prod_1"]'))
  await open(""); await page.locator('.dock a[href$="/saved"] .badge').waitFor()
  expect(await page.locator(".dock").getByRole("link", { name: /^Saved\s*1 item$/ }).count()).toBe(1)
  expect(found).toEqual([])
  await context.close()
})

it("keeps the title of a page that isn't there once the scripts run", async () => {
  context = await browser.newContext({ viewport: SCREENS.desktop, serviceWorkers: "block", reducedMotion: "reduce" }); page = await context.newPage()
  for (const gone of ["/nowhere", "/products/nowhere", "/categories/nowhere", "/collections/nowhere", "/brands/nowhere", "/pages/nowhere", "/articles/nowhere"]) {
    await open(gone, 404); await page.waitForLoadState("networkidle")
    expect(await page.title(), gone).toMatch(/^This page does not exist/)
  }
  // In the page's own language only, with ways on that no other page shows.
  const ways = page.locator(".ways-on"), told = async () => (await page.locator("main h1").innerText()).trim()
  expect(await told()).toBe("This page does not exist"); expect(await ways.isVisible()).toBe(true)
  await ways.getByRole("link", { name: "All products" }).click(); await page.waitForURL("**/products"); await page.locator(".ways-on").waitFor({ state: "hidden" })
})

it("shows the checkout's form first on a phone, with the order in one line that opens, also without scripts", async () => {
  for (const javaScriptEnabled of [true, false]) {
    context = await browser.newContext({ viewport: SCREENS.phone, serviceWorkers: "block", reducedMotion: "reduce", javaScriptEnabled }); page = await context.newPage()
    const send = (form: string, to: string) => Promise.all([page.waitForURL(`**${to}`), page.locator(`form[action$="${form}"] button`).last().press("Enter")])
    if (javaScriptEnabled) await openWithHelper("/products/paint"); else await open("/products/paint")
    await page.locator('form.buy .go button:not([name="now"]):visible').first().click()
    if (javaScriptEnabled) await page.waitForSelector("dialog.tray li"); else await page.waitForURL("**/basket")
    const line = page.locator(".inshort > summary"), order = page.locator(".sum")
    const first = async (path: string, box: string) => {
      await open(path); expect(await order.isVisible(), path).toBe(false)
      expect(await line.innerText(), path).toContain("GH₵")
      const at = (await page.locator(box).first().boundingBox())!; expect(at.y + at.height, `${path}: ${box}`).toBeLessThan(SCREENS.phone.height)
      // Nothing leads away but the shop's name, the basket and help.
      for (const gone of [".top", ".dock", ".foot"]) expect(await page.locator(gone).first().isVisible(), `${path}: ${gone}`).toBe(false)
      expect(await page.locator(".calm a:visible").count(), path).toBeGreaterThanOrEqual(2)
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.DESIGN ?? "default"}${path.replaceAll("/", "-")}.png` })
    }
    await first("/checkout", "main [name=name]")
    for (const [name, value] of Object.entries({ email: "ama@example.test", name: "Ama Mensah", phone: "+233 20 000 0000", address_1: "1 Test Street", city: "Tema" })) await page.fill(`main [name=${name}]`, value)
    await page.selectOption("main [name=province]", { label: "Greater Accra" }); await send("/checkout/save-address", "/checkout/delivery")
    await first("/checkout/delivery", "main [name=option]"); expect(await line.innerText()).toContain("Not chosen yet")
    await page.check('[value="so_1"]'); await send("/checkout/save-delivery", "/checkout/pay")
    await first("/checkout/pay", ".phase[data-at=now] h1"); expect(await line.innerText()).toMatch(/Delivery: GH₵50\.00\s+GH₵170\.00/)
    await line.click(); await order.waitFor(); expect(await order.innerText()).toContain("Subtotal")
    if (javaScriptEnabled) expect(await faults("the order, opened")).toEqual([])
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.DESIGN ?? "default"}-open.png` })
    // Beside the form there is room for all of it.
    await page.setViewportSize(SCREENS.desktop); await open("/checkout/pay"); expect(await line.isVisible()).toBe(false); expect(await order.isVisible()).toBe(true)
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.DESIGN ?? "default"}-wide.png` })
    // What is wrong with one box moves nothing in the box beside it.
    await open("/checkout"); await page.fill("main [name=phone]", "12"); await send("/checkout/save-address", "/checkout?error=details"); await page.locator("#wrong-phone").waitFor()
    const [wrong, beside] = [(await page.locator("main [name=phone]").boundingBox())!, (await page.locator("main [name=email]").boundingBox())!]
    if (beside.x !== wrong.x) { expect(Math.abs(beside.y - wrong.y)).toBeLessThan(2); expect(Math.abs(beside.height - wrong.height)).toBeLessThan(2) }
    await page.locator(".calm a").first().click(); await page.waitForURL("**/basket"); expect(await page.locator(".top").isVisible()).toBe(true)
    await context.close()
  }
})
it("makes an older copy of a page more careful by the clock, and never brings back an hour that has passed", async () => {
  shop.back.state.told = true
  const context = await browser.newContext({ viewport: SCREENS.phone, timezoneId: "Asia/Tokyo" }), tab = await context.newPage()
  try {
    const at = async (days: number) => { await tab.clock.setFixedTime(new Date(Date.now() + days * 86_400_000)); await tab.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow"))) }
    const note = tab.locator(".sending .note").filter({ hasText: "it arrives on" }).first()
    /** The day it names. It names no year. */
    const named = async () => { const [, said = ""] = (await note.innerText()).match(/arrives on \w+ (\d+ \w+)\.$/) ?? [], year = new Date().getUTCFullYear(), day = Date.parse(`${said} ${year} UTC`); return day < Date.now() - 86_400_000 ? Date.parse(`${said} ${year + 1} UTC`) : day }
    await tab.goto(`${home}/products/paint`)
    await tab.evaluate(() => fetch("/shop/gh/en/basket/add", { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams({ variant: "variant_1", handle: "paint", quantity: "1" }) }).then((r) => r.json()))
    await tab.goto(`${home}/basket`)
    // A page made on one day and looked at two days later, on a phone that keeps another country's time. Going back to an earlier day changes nothing.
    const said = await named(); expect(said).toBeGreaterThan(Date.now() - 86_400_000)
    await at(3); await expect.poll(named).toBeGreaterThan(said)
    // A phone whose clock is behind the shop's changes nothing. It is behind before the page is made: afterwards, a quick machine would already have read the clock of 17:00.
    await tab.clock.setFixedTime(new Date("2020-01-01T09:00:00Z")); await tab.reload(); const made = await note.innerText(); await tab.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow")))
    await tab.waitForTimeout(200); expect(await note.innerText()).toBe(made)
  } finally { shop.back.state.told = false; await context.close() }
}, 60_000)

it("leads somebody on a phone through Mobile Money sent by hand, with and without scripts", async () => {
  const found: string[] = []
  for (const javaScriptEnabled of [true, false]) {
    context = await browser.newContext({ viewport: SCREENS.phone, serviceWorkers: "block", reducedMotion: "reduce", javaScriptEnabled, permissions: process.env.FIREFOX ? [] : ["clipboard-read", "clipboard-write"] }); page = await context.newPage()
    page.setDefaultTimeout(10_000)
    const id = `order_hand_${javaScriptEnabled}`, here = `${home}/order/${sealOrder({ id: "north" }, id)}/pay`, state = shop.back.state
    state.orders.set(id, { id, display_id: 91, created_at: new Date().toISOString(), email: "ama@example.test", currency_code: "ghs", total: 170, shipping_total: 50, payment_status: "authorized", items: [{ id: "l1", variant_id: "variant_1", product_id: "prod_1", product_title: "Paint", variant_title: "4L", product_handle: "paint", thumbnail: null, quantity: 1, unit_price: 120, total: 120 }] })
    const money = { status: "awaiting_payment", ends: Date.now() + 303_000, extended: false, account: { name: "Test Account", number: "0200000000", network: "Test Network" } } as Record<string, unknown> & { ends: number; proof?: string }
    state.momo.set(id, money)
    const shot = async (name: string) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${process.env.DESIGN ?? "default"}-momo-${name}.png`, fullPage: true }) }, title = page.locator(".momo h1")
    await open(here); expect(await title.innerText()).toBe("Now send the money"); if (javaScriptEnabled) await shot("send")
    expect(await page.evaluate(() => document.documentElement.scrollWidth).catch(() => 0)).toBeLessThanOrEqual(SCREENS.phone.width)
    if (javaScriptEnabled) {
      expect(await page.locator('[role="timer"]').innerText()).toMatch(/^\s*\([45]:\d\d left\)$/); found.push(...await faults("the number to pay"))
      await page.getByRole("button", { name: "Copy the number" }).click(); await page.getByText("Copied").waitFor(); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("0200000000")
      // The last five minutes begin while the page is open. What is typed stays.
      await page.fill('[name="transaction_id"]', "HAND123456"); await page.waitForSelector('form[action$="/longer"]'); expect(await page.inputValue('[name="transaction_id"]')).toBe("HAND123456"); await shot("longer")
    } else { money.ends = Date.now() + 200_000; await page.reload() }
    await Promise.all([page.waitForURL("**/pay"), page.locator('form[action$="/longer"] button').click()]); await page.locator('form[action$="/longer"]').waitFor({ state: "detached" })
    await page.fill('[name="transaction_id"]', `HAND${id}`.replaceAll("_", ""))
    // A screenshot of 5 MB: a browser with scripts makes it smaller, and without them the page says that it is too large.
    const noise = Buffer.alloc(1300 * 1300 * 3); for (let i = 0, x = 1; i < noise.length; i++) { x = (x * 48271) % 2147483647; noise[i] = x }
    const large = await sharp(noise, { raw: { width: 1300, height: 1300, channels: 3 } }).png().toBuffer(); expect(large.length).toBeGreaterThan(4_000_000)
    await page.setInputFiles('[name="screenshot"]', { name: "shot.png", mimeType: "image/png", buffer: large })
    if (javaScriptEnabled) await page.waitForFunction(() => (document.querySelector<HTMLInputElement>('[name="screenshot"]')?.files?.[0]?.size ?? 9e9) < 3_000_000)
    await page.locator('form[action$="/sent"] button').click()
    if (!javaScriptEnabled) {
      await page.waitForURL("**/pay?error=momo_large"); expect(await page.locator('.momo [role="alert"]').innerText()).toContain("larger than 3 MB")
      await page.fill('[name="transaction_id"]', "NOSCRIPT1234"); await page.setInputFiles('[name="screenshot"]', { name: "shot.png", mimeType: "image/png", buffer: await sharp({ create: { width: 90, height: 200, channels: 3, background: "#fff" } }).png().toBuffer() }); await page.locator('form[action$="/sent"] button').click()
    }
    await page.locator('.momo[data-state="checking"]').waitFor(); expect(await title.innerText()).toBe("We are checking your payment")
    expect(Buffer.from(money.proof!, "base64").subarray(0, 3).toString("hex")).toBe(javaScriptEnabled ? "ffd8ff" : "89504e")
    if (javaScriptEnabled) {
      found.push(...await faults("being checked")); await shot("checking")
      for (const [status, payment, words] of [["confirmed", "captured", "Your payment is confirmed"], ["rejected", "canceled", "We could not confirm your payment"], ["expired", "canceled", "This order was cancelled"]] as const) {
        Object.assign(money, { status, reason: status === "rejected" ? "No money came with this ID" : null }); state.orders.get(id).payment_status = payment
        // The page finds out by itself when somebody comes back to it.
        if (status === "confirmed") await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); else await open(here)
        await page.locator(".momo h1", { hasText: words }).waitFor(); found.push(...await faults(status)); await shot(status)
      }
    }
    await context.close()
  }
  expect(found).toEqual([])
}, 90_000)
