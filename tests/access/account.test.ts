// Sign-in and the account pages, checked against WCAG 2.2 AA as pages.test.ts checks the way to an order, and used with
// the keyboard alone. AccessLobby and Medusa's customers are the pretend ones of tests/web. Build first. CHROME names the browser's file.
import { execFileSync } from "node:child_process"
import { generateKeyPairSync } from "node:crypto"
import { cpSync, mkdtempSync, readFileSync } from "node:fs"
import http from "node:http"
import https from "node:https"
import { tmpdir } from "node:os"
import { join } from "node:path"
import axe from "axe-core"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { designNames } from "@/settings/brand"
import { accessLobby } from "../web/accesslobby.mjs"
import { customers } from "../web/customers.mjs"
import { BACK, FRONT, startShop } from "../web/start"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]
const SCREENS = { phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 } }
const LOBBY = 4910, CUSTOMERS = 4902, SECURE = 4443
/** AccessLobby takes only an https address, so here the shop has one. */
const site = `https://company.localhost:${SECURE}`
const home = `${site}/shop/gh/en`, french = `${site}/shop/tg/fr`
const key = generateKeyPairSync("ec", { namedCurve: "P-256" })
const place = { first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "Second floor", city: "Accra", province: "Greater Accra", postal_code: "", country_code: "gh" }
const line = (id: string, title: string, kind: string, quantity: number, total: number) => ({ id, variant_id: id, product_id: id, product_title: title, variant_title: kind, product_handle: "paint", thumbnail: null, quantity, unit_price: total / quantity, total, original_total: total })
/** An order with everything that the page of one order can show. */
const past = { id: "order_past", display_id: 27, email: "ama@example.test", currency_code: "ghs", total: 140, item_total: 130, shipping_total: 20, discount_total: 10, promotions: [{ code: "TEN" }], created_at: "2026-12-24T10:00:00Z", payment_status: "captured", fulfillment_status: "shipped", metadata: { storefront: "north" }, items: [line("i1", "Paint", "4L", 2, 80), line("i2", "Bucket", "Bucket", 1, 50)], shipping_methods: [{ shipping_option_id: "so_1", name: "Standard", amount: 20 }], shipping_address: place }

let lobby: Awaited<ReturnType<typeof accessLobby>>, buyers: ReturnType<typeof customers>, browser: Browser, page: Page, front: https.Server

beforeAll(async () => {
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true }) // As the Dockerfile does.
  const dir = mkdtempSync(join(tmpdir(), "account-")), [secret, cert] = [join(dir, "key.pem"), join(dir, "cert.pem")]
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-days", "2", "-subj", "/CN=company.localhost", "-keyout", secret, "-out", cert], { stdio: "ignore" })
  front = https.createServer({ key: readFileSync(secret), cert: readFileSync(cert) }, (req, res) => {
    const out = http.request({ port: FRONT, host: "127.0.0.1", method: req.method, path: req.url, headers: req.headers }, (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() }); req.pipe(out)
  }).listen(SECURE)
  lobby = await accessLobby(LOBBY, "north-shop"); buyers = customers(CUSTOMERS, BACK, key.publicKey)
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
})
afterAll(async () => { await browser?.close(); lobby?.server.close(); buyers?.server.close(); front?.close(); front?.closeAllConnections() })

/** The first shop, with accounts and everything that an account can show. */
const withAccounts = (design?: string, more: object = {}, second?: object) => startShop({
  design, second,
  record: {
    publicOrigin: site,
    medusa: { ...JSON.parse(readFileSync("config/test.json", "utf8"))[0].medusa, customerKeyEnv: "NORTH_CUSTOMER_KEY" },
    signIn: { issuer: `http://127.0.0.1:${LOBBY}/realms/one`, api: `http://127.0.0.1:${LOBBY}`, website: "http://127.0.0.1:4911", clientId: "north-shop", organizations: true },
    earlierShop: { account: "https://old.example.test/my-account/", track: "https://old.example.test/track/" },
    tradeRequests: { urlEnv: "NORTH_ERP_URL", keyEnv: "NORTH_TRADE_KEY" }, ...more,
  },
  env: { MEDUSA_URL: `http://127.0.0.1:${CUSTOMERS}`, NORTH_CUSTOMER_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).toString(), NORTH_ERP_URL: "http://127.0.0.1:4920", NORTH_TRADE_KEY: "test-only:trade" },
})

/** The faults on the page as it is now, one of them being a title that doesn't say which page it is. */
async function faults(where: string) {
  expect(await page.evaluate(() => getComputedStyle(document.body).margin), `${where}: the styles`).toBe("0px")
  await page.waitForFunction(() => !document.querySelector('template[id^="B:"], [hidden][id^="S:"]'))
  await page.evaluate(axe.source)
  const { violations } = await page.evaluate((values) => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values } }), RULES)
  return violations.flatMap((v) => v.nodes.map((n) => `${where}: ${v.id}: ${n.target.join(" ")}: ${n.failureSummary?.split("\n").slice(1).join(" ").trim()}`))
}
/** Opens a page of the account, looks at it, and wants its title to begin with these words. */
async function look(path: string, title: string, where = path) {
  const to = path.startsWith("http") ? path : home + path
  expect((await page.goto(to))?.status(), where).toBe(200); expect(page.url(), where).toBe(to)
  const found = await faults(where), says = await page.title(), over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (!says.startsWith(`${title} | `)) found.push(`${where}: the title is "${says}"`)
  if (over > 0) found.push(`${where}: ${over}px too wide`)
  return found
}
async function tabTo(selector: string) {
  for (let i = 0; i < 120; i++) {
    await page.keyboard.press("Tab")
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return
  }
  throw new Error(`The keyboard never reaches ${selector} on ${page.url()}`)
}
const press = async (selector: string, until: string) => { await tabTo(selector); await Promise.all([page.waitForURL(until), page.keyboard.press("Enter")]) }

/** A new browser and a new person, who has not signed in yet. */
async function visitor(viewport: { width: number; height: number }, more = {}): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport, serviceWorkers: "block", reducedMotion: "reduce", ignoreHTTPSErrors: true })
  page = await context.newPage(); page.setDefaultTimeout(10_000)
  Object.assign(lobby.state, { down: false, grace: 90, organization: null, person: lobby.person(`P${Math.random().toString(36).slice(2, 8)} Test`, more) })
  lobby.state.people = { me: lobby.state.person }; buyers.state.foreign = null
  return context
}
/** From the sign-in page to AccessLobby and back, with the keyboard alone. */
async function signIn(from = `${home}/account`) {
  await page.goto(from); await press('main a.button[href*="/account/sign-in"]', "**/realms/one/auth**")
  await tabTo('[name="username"]'); await page.keyboard.type("me"); await Promise.all([page.waitForURL(from), page.keyboard.press("Enter")])
}

describe("in the first design", () => {
  let shop: Awaited<ReturnType<typeof startShop>>
  beforeAll(async () => { shop = await withAccounts() })
  afterAll(() => shop?.stop())

  it.each(Object.entries(SCREENS))("has no fault from signing in to signing out on a %s, and needs no mouse", async (_, viewport) => {
    const context = await visitor(viewport), found: string[] = []
    try {
      found.push(...await look("/account/sign-in", "Sign in"), ...await look("/account/sign-in?problem=expired", "Sign in"))
      await signIn(); found.push(...await look("/account", "Your account"))
      lobby.state.organization = { id: "5b0e1a52-6d0c-4c8e-9d55-0a3b7f3c2d11", name: "Test Builders", role: "owner", status: "active" }
      await press('main a[href$="/account/orders"]', "**/account/orders"); found.push(...await look("/account/orders", "Your orders", "no orders"))
      buyers.state.foreign = past
      found.push(...await look("/account/orders", "Your orders"))
      await press('main a[href$="/orders/order_past"]', "**/order_past"); found.push(...await look("/account/orders/order_past", "Order number 27"))
      await press('main a[href$="/account/orders"]', "**/account/orders"); await press('main a[href$="/account"]', "**/account")
      await press('main a[href$="/account/addresses"]', "**/account/addresses"); found.push(...await look("/account/addresses", "Your addresses", "no addresses"))
      await tabTo("summary"); await page.keyboard.press("Enter"); await page.waitForSelector("details[open]"); found.push(...await faults("the form for an address"))
      for (const [name, value] of Object.entries({ name: "Ama Test", phone: place.phone, address_1: place.address_1, city: place.city, province: place.province })) { await tabTo(`[name="${name}"]`); await page.keyboard.type(value) }
      await press('form[action$="/save"] button', "**/account/addresses"); await page.waitForSelector('form[action$="/remove"]')
      await page.goto(`${home}/account/addresses`); await press('main a[href*="?change="]', "**/addresses?change=**"); await page.waitForSelector('form [name="id"]', { state: "attached" }); found.push(...await faults("changing an address"))
      await press('form[action$="/save"] button', "**/account/addresses"); await page.waitForSelector('form[action$="/remove"]')
      found.push(...await look("/account/addresses", "Your addresses"), ...await look("/account/addresses?error=details", "Your addresses"))
      await press('form[action$="/remove"] button', "**/account/addresses"); expect(await page.locator('form[action$="/remove"]').count()).toBe(0)
      found.push(...await look("/account/trade", "Ask for trade prices"), ...await look("/account/trade?error=not_sent", "Ask for trade prices"))
      await page.goto(`${home}/account`); await press('form[action$="/sign-out"] button', "**/account/sign-in?done=1**")
      found.push(...await faults("signed out")); expect(await page.title()).toMatch(/^Sign in \| /)
    } finally { await context.close() }
    expect(found).toEqual([])
  }, 60_000)

  it("has no fault in French, or on a very narrow screen", async () => {
    const context = await visitor({ width: 320, height: 640 }), found: string[] = []
    try {
      found.push(...await look(`${french}/account/sign-in`, "Se connecter"))
      await signIn(`${french}/account`); buyers.state.foreign = past
      for (const [path, title] of [["", "Votre compte"], ["/orders", "Vos commandes"], ["/orders/order_past", "Numéro de commande 27"], ["/addresses", "Vos adresses"]]) found.push(...await look(`${french}/account${path}`, title!))
      for (const path of ["", "/orders", "/orders/order_past", "/addresses?error=details"]) found.push(...(await look(`${home}/account${path}`, "")).filter((x) => !x.includes("the title is")))
    } finally { await context.close() }
    expect(found).toEqual([])
  }, 60_000)

  it("has no fault where the account can't be shown", async () => {
    const found: string[] = []
    let context = await visitor(SCREENS.phone, { verified: false })
    try {
      lobby.state.grace = 1
      await signIn(); found.push(...await look("/account/orders", "Your orders", "email not confirmed")); expect(await page.textContent("main")).toContain("Confirm your email address first")
      await page.waitForTimeout(1100); lobby.state.down = true // Its last answer no longer counts.
      found.push(...await look("/account", "Your account", "AccessLobby is away")); expect(await page.textContent("main")).toContain("We can’t check your sign-in")
    } finally { await context.close() }
    context = await visitor(SCREENS.phone)
    try {
      buyers.state.customers.set("somebody", { id: "cus_other", email: lobby.state.person.email })
      await signIn(); found.push(...await look("/account/orders", "Your orders", "email taken")); expect(await page.textContent("main")).toContain("Your orders can’t be shown yet")
    } finally { await context.close() }
    expect(found).toEqual([])
  }, 60_000)
})

it.each([["join", {}, "Use my account here"], ["own", { join: false }, "Sign in here"]] as const)("has no fault where somebody comes from another shop: %s", async (_, visitors, words) => {
  const shop = await withAccounts(undefined, { access: { found: true, showsOthers: true, sharedSignIn: true, visitors } }, { access: { found: true } }), found: string[] = []
  try {
    for (const viewport of Object.values(SCREENS)) {
      const context = await visitor(viewport)
      try {
        await signIn(); found.push(...await look("/account", "Your account"), ...await look("/account/orders", "Your orders")); expect(await page.textContent("main")).toContain(words)
        found.push(...await look("/shops", "Other shops"))
        if (words !== "Use my account here") continue
        await page.goto(`${home}/account`); await press('form[action$="/join"] button', "**/account"); await page.waitForSelector('form[action$="/leave"]', { state: "attached" })
        await tabTo("main summary"); await page.keyboard.press("Enter"); found.push(...await faults("leaving the shop"))
        await press('form[action$="/leave"] button', "**/account?left=1"); found.push(...await faults("left"))
      } finally { await context.close() }
    }
  } finally { await shop.stop() }
  expect(found).toEqual([])
}, 90_000)

it.each(designNames.filter((d) => d !== "market"))("has no fault in the %s design either", async (design) => {
  const shop = await withAccounts(design, { buyAgain: true, access: { found: true, showsOthers: true, sharedSignIn: true, visitors: {} } }, { access: { found: true } }), found: string[] = [], context = await visitor(SCREENS.phone)
  try {
    found.push(...await look("/account/sign-in", "Sign in")); await signIn(); found.push(...await look("/account", "Your account", `${design}, the question`))
    await press('form[action$="/join"] button', "**/account"); await page.waitForSelector('form[action$="/leave"]', { state: "attached" }); found.push(...await look("/account", "Your account", `${design}, no orders`))
    buyers.state.foreign = past
    expect(await page.getAttribute("html", "data-design")).toBe(design)
    for (const viewport of Object.values(SCREENS)) {
      await page.setViewportSize(viewport)
      for (const [path, title] of [["", "Your account"], ["/orders", "Your orders"], ["/orders/order_past", "Order number 27"], ["/addresses?error=details", "Your addresses"]]) found.push(...await look(`/account${path}`, title!, `${design}, ${viewport.width}px, account${path}`))
      found.push(...await look("/shops", "Other shops", `${design}, ${viewport.width}px, shops`), ...await look("/account/sign-in", "Sign in", `${design}, ${viewport.width}px, sign-in`))
    }
  } finally { await context.close(); await shop.stop() }
  expect(found).toEqual([])
}, 60_000)

it.each(designNames)("has no fault where a guest looks for a lost order, in the %s design", async (design) => {
  const shop = await withAccounts(design, { findOrders: true }), found: string[] = [], context = await visitor(SCREENS.phone)
  try {
    for (const viewport of Object.values(SCREENS)) { await page.setViewportSize(viewport); found.push(...await look("/order/find", "Find your order", `${design}, ${viewport.width}px, a lost order`)) }
    await page.setViewportSize(SCREENS.phone)
    await tabTo('[name="number"]'); await page.keyboard.type("99"); await tabTo('[name="phone"]'); await page.keyboard.type("020 111 1111"); await page.keyboard.press("Enter")
    await page.waitForURL("**?error=find_none"); found.push(...await faults(`${design}, no such order`))
    expect(await page.inputValue('[name="number"]')).toBe("99")
  } finally { await context.close(); await shop.stop() }
  expect(found).toEqual([])
}, 60_000)

it.each(designNames)("has no fault where a guest keeps an order in an account, in the %s design", async (design) => {
  const shop = await withAccounts(design, { keepOrders: true, buyAgain: true }), found: string[] = [], context = await visitor(SCREENS.phone), { country_code: _, address_2: __, ...typed } = place
  const send = (path: string, form: Record<string, string>) => page.evaluate(async ([to, body]) => void (await fetch(to, { method: "POST", body: new URLSearchParams(body), redirect: "manual" })), [home + path, form] as const)
  const both = async (path: string, title: string, where: string) => { for (const viewport of Object.values(SCREENS)) { await page.setViewportSize(viewport); found.push(...await look(path, title, `${design}, ${viewport.width}px, ${where}`)) } }
  try {
    // Each shop starts with an empty Medusa and counts its baskets from one again.
    shop.back.state.paid = true; buyers.state.carts.clear()
    // Too long ago for the browser alone to be the proof, so the form asks for the phone number.
    shop.back.state.made = new Date(Date.now() - 7_200_000).toISOString()
    await page.goto(home); await send("/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
    await send("/checkout/save-address", { ...typed, address_2: "", email: lobby.state.person.email }); await send("/checkout/save-delivery", { option: "so_1" })
    await send("/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "170" }); await page.goto(`${site}/shop/payment/return`)
    await both("/order", "Order placed", "a guest's thanks")
    const here = (await page.getAttribute('main a[href*="/order/"]', "href"))!.replace(/^https:\/\/[^/]+/, "").replace("/shop/gh/en", "")
    await both(here, "Your order", "a guest's link")
    await page.goto(home + here); await press('main a.button[href*="create=1"]', "**/realms/one/**")
    await tabTo('[name="username"]'); await page.keyboard.type("me"); await Promise.all([page.waitForURL("**/order/**"), page.keyboard.press("Enter")])
    await both(here, "Your order", "asked for the phone")
    await tabTo('[name="phone"]'); await page.keyboard.type("020 111 1111"); await page.keyboard.press("Enter"); await page.waitForURL("**?keep=no"); found.push(...await faults(`${design}, refused`))
    await tabTo('[name="phone"]'); await page.keyboard.type("020 000 0000"); await page.keyboard.press("Enter"); await page.waitForURL("**/account/orders/order_*")
    await both(here, "Your order", "kept")
  } finally { await context.close(); await shop.stop() }
  expect(found).toEqual([])
}, 90_000)
