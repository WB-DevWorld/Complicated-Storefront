// The whole platform at once: a business opens a store, sellers join it and offer goods, a customer pays them all in one checkout, and everybody gets
// what is theirs. Every part is the real one, also Medusa. Only Paystack and AccessLobby are pretend ones. How to run it: docs/engineering/TESTING.md.
import { readFileSync } from "node:fs"
import { type Browser, chromium, type Page } from "playwright-core"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { admin } from "../../../tests/real/seed.mjs"
import { LOBBY, ORIGIN, published, startDashboard } from "../start"
import { pretendPaystack } from "./paystack"
import { HOSTS, startShop } from "./shop"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>> & { person: { id: string; name: string } }
const MEDUSA = process.env.MEDUSA_URL ?? "http://localhost:9000", QUOTES = process.env.CORE_QUOTE_KEY ?? "test-only-quotes-test-only-quotes-test-only", SECRET = "sk_test_ci_never_charges", VAULT = "test-only-vault-test-only-vault-1234"
// Medusa knows the customers of a shop by this name: tests/real/medusa.sh gives it the public half of the key.
const MARKET = "east", SINGLE = `clay-${Date.now().toString(36)}`, at = (key: string) => `https://${key}.shops.test`
const run = Date.now().toString(36), PLACE = { street: "1 Test Street", city: "Accra", region: "Greater Accra" }
let board: Awaited<ReturnType<typeof startDashboard>>, bank: Awaited<ReturnType<typeof pretendPaystack>>, medusa: Awaited<ReturnType<typeof admin>>, shop: Awaited<ReturnType<typeof startShop>> | undefined, browser: Browser
let platform: Caller, esi: Caller, ama: Caller, kofi: Caller, kwame: Caller
/** What a person can't do on a page yet, so that this file did it for them. Said at the end. */
const byHand = new Set<string>(), errors: string[] = [], pages = new Map<string, Page>()

const sql = (line: string) => board.back!.sql(line)
const signIn = async (name: string): Promise<Caller> => { const person = board.lobby.person(name, { email: `${name.split(" ")[0]!.toLowerCase()}-${run}@example.test` }); return Object.assign(await board.signIn(person), { person }) }
/** The back end, in the name of a person, for what has no page yet. */
const ask = async (who: Caller, what: string, body: object, why: string) => {
  byHand.add(why)
  const a = await fetch(`${board.back!.settings.BACKEND_URL}/${what}`, { method: "POST", headers: { "x-person": who.person.id, "x-person-proven-at": new Date().toISOString(), authorization: `Bearer ${board.back!.settings.BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text()
  expect(a.ok, `${what}: ${a.status} ${text}`).toBe(true); return text ? JSON.parse(text) : null
}
/** One browser for each person, which stays open. */
const page = async (who: Caller | string, phone = false) => {
  const name = typeof who === "string" ? who : who.person.name, had = pages.get(name)
  if (had) return had
  const c = await browser.newContext({ ignoreHTTPSErrors: true, viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 } })
  if (typeof who !== "string") await c.addCookies([...who.jar].map(([n, value]) => ({ name: n, value, url: ORIGIN })))
  const p = await c.newPage(); p.setDefaultTimeout(15_000); p.on("pageerror", (e) => errors.push(`${name}, ${p.url()}: ${e.message}`)); p.on("dialog", (d) => void d.accept()); pages.set(name, p); return p
}
let shots = 0
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/${String(++shots).padStart(2, "0")}-${name}.png`, fullPage: true }) }
const soon = { timeout: 30_000, interval: 500 }
const said = async (p: Page, words: string | RegExp) => p.getByText(words).filter({ visible: true }).first().waitFor()
const shopNamed = async (key: string) => (await platform.call("GET", `/shops?draft=true&depth=0&where[key][equals]=${key}`)).body.docs[0]

beforeAll(async () => {
  medusa = await admin(MEDUSA); bank = await pretendPaystack()
  // Medusa keeps two secret keys at most, and shows each only when it is made.
  const { api_keys } = await medusa("/admin/api-keys?type=secret&limit=50")
  for (const k of api_keys) if (!k.revoked_at) await medusa(`/admin/api-keys/${k.id}/revoke`, "POST", {})
  const { api_key } = await medusa("/admin/api-keys", "POST", { title: `Everything ${run}`, type: "secret" })
  board = await startDashboard({ BACKEND_PARTS: "registry sellers catalogue parts ledger delivery opening service orders search", PLATFORM_DOMAIN: "shops.test", VAULT_KEY: VAULT, OPENING_LIKE: "north", MEDUSA_URL: MEDUSA, MEDUSA_ADMIN_KEY: api_key.token, QUOTE_KEY: QUOTES,
    RECEIVING_KEY: SECRET, RECEIVING_URL: bank.url, PAYSTACK_SECRET_KEY: SECRET, PAYSTACK_URL: bank.url, LEDGER_COMPARE: "yes", REGISTRY_SECONDS: "1", MEDUSA_SECONDS: "2", PARTS_SECONDS: "1", ENGINE_SECONDS: "1", STOCK_SECONDS: "2", SEARCH_SECONDS: "2" }, true)
  platform = Object.assign(await board.signIn(board.owner), { person: board.owner })
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox", "--no-proxy-server", HOSTS] })
}, 120_000)
afterAll(async () => {
  // Where each person stood when something failed.
  if (process.env.SEEN) for (const [name, p] of pages) console.log(`SEEN ${name} ${p.url()}\n${(await p.locator("body").innerText().catch(() => "")).slice(0, 2500)}`)
  if (process.env.SEEN && board?.back) console.log("WAITS", sql("select handler, attempts, problem, run_after - now() from platform.jobs where done_at is null").join("\n"))
  console.log(`Done without a page of its own:\n${[...byHand].map((x) => `- ${x}`).join("\n")}`)
  await browser?.close(); await shop?.stop(); await board?.stop(); await bank?.stop()
})

/** The platform approves a company, and its owner comes in by the link. */
async function company(name: string, owner: string) {
  const made = await platform.call("POST", "/brands", { name, status: "active", opens: true, country: "gh" }); expect(made.status, JSON.stringify(made.body)).toBe(201)
  const { body } = await platform.call("POST", "/people/invite-opener", { brand: made.body.doc.id, note: owner }), who = await signIn(owner)
  expect((await who.call("POST", "/invitation/accept", { token: body.link.split("#")[1] })).status).toBe(200)
  return { who, brand: made.body.doc.id as number }
}
const plan = async (name: string, marketplace: boolean) => {
  const { id } = await ask(platform, "plans/make", { name, words: "Made up for this test.", terms: { currency: "GHS", price: 0, percent: marketplace ? 100 : 400, fixed: 0, trialDays: 0, introMonths: 0, introPrice: 0, marketplace, limits: { products: null, people: null, domains: null } } }, "A test may write a plan without its page")
  await ask(platform, "plans/change", { plan: id, offered: true }, "A test may write a plan without its page"); return id as string
}
/** From a shop that was just begun to one that customers can open. */
async function opens(who: Caller, key: string, wallet: string, name: string) {
  bank.names.set(wallet, name); const p = await page(who)
  await p.goto(`${ORIGIN}/admin/setup?shop=${key}&step=address`); await p.locator(".setup-tasks li[data-done]", { hasText: "place for products and orders" }).waitFor({ timeout: 40_000 })
  await who.call("PATCH", `/shops/${(await shopNamed(key)).id}?draft=true`, { look: { primary: "#1246ab", accent: "#f2a516", header: "#ffffff" } })
  await p.goto(`${ORIGIN}/admin/money?shop=${key}`); await p.getByLabel("Network").selectOption("MTN"); await p.getByLabel("Phone number of the wallet").fill(wallet); await p.getByRole("button", { name: "Show the name on it" }).click(); await said(p, name); await p.getByRole("button", { name: "Yes, add this account" }).click(); await said(p, "Everything is there.")
  await p.goto(`${ORIGIN}/admin/delivery?shop=${key}`); const form = p.locator("form").last(); await form.getByRole("radio", { name: /the next day/ }).check(); await form.getByLabel("Price in GHS").fill("20"); await form.getByRole("button", { name: "Add it" }).click(); await p.getByRole("heading", { name: "Add another way" }).waitFor()
  await p.goto(`${ORIGIN}/admin/setup?shop=${key}&step=publish`); await p.getByRole("button", { name: "Publish the shop" }).click(); await p.getByRole("heading", { name: "Customers see everything you made" }).waitFor(); await picture(p, `${key}-open`)
}

it("lets a business open a store of its own", async () => {
  const { who } = await company("Kwame Clay Works", "Kwame Clay"); kwame = who; await plan("Small", false); const p = await page(kwame)
  await p.goto(`${ORIGIN}/admin`); await p.getByRole("link", { name: "Open a shop" }).click(); await p.getByLabel("The name customers see").fill("Kwame's Clay"); await p.getByLabel("Its short name").fill(SINGLE)
  await said(p, "Nothing each month, and 4% of each sale"); await p.getByRole("button", { name: "Make the shop" }).click(); await p.waitForURL(/admin\/setup\?shop=/)
  await opens(kwame, SINGLE, "0244000001", "KWAME CLAY WORKS")
}, 120_000)

it("lets a business open a market where others sell too", async () => {
  const { who, brand } = await company("Esi Market Ltd", "Esi Market"); esi = who; const large = await plan("Market", true)
  const business = sql("select id from registry.businesses where name = 'Esi Market Ltd'")[0]!
  await ask(esi, "opening/begin", { business, key: MARKET, name: "East Market", kind: "marketplace", plan: large }, "Opening a market: the page opens stores of one business only")
  const begun = await esi.call("POST", "/opening/start", { brand, name: "East Market", key: MARKET, plan: large }); expect(begun.status, JSON.stringify(begun.body)).toBe(200)
  expect(sql(`select kind from registry.stores where key = '${MARKET}'`)).toEqual(["marketplace"])
  // The platform gives this one a sign-in for its customers. Without it, nobody can open a dispute or rate a seller.
  const { id } = await shopNamed(MARKET); expect((await platform.call("POST", "/keys", { shop: id, kind: "customer", value: readFileSync(process.env.SHOP_KEY_FILE ?? "/tmp/shop-key.pem", "utf8"), ready: true })).status).toBe(201)
  await opens(esi, MARKET, "0244000002", "ESI MARKET LTD")

  // The shop's server hears of both from the dashboard. That several businesses sell in one of them stands only in its own file.
  byHand.add("Telling the shop's server that a store is a market: `marketplace` in its own file"); const { storefronts } = (await published()).body, record = storefronts.find((s: { id: string }) => s.id === MARKET)
  // So does the sign-in here, because the dashboard takes only addresses with https, and the pretend AccessLobby has none. SETTINGS_MAY_SELL leaves this store to the file.
  const lobby = `http://127.0.0.1:${LOBBY}`, signIn = { issuer: `${lobby}/realms/one`, api: lobby, website: lobby, clientId: "east-shop", organizations: false }
  shop = await startShop([{ ...record, marketplace: true, returnRequests: true, signIn }], { MEDUSA_URL: MEDUSA, VAULT_KEY: VAULT, SETTINGS_MAY_SELL: SINGLE })
  const v = await page("Adwoa Buyer"); for (const key of [SINGLE, MARKET]) { const answer = await v.goto(`${at(key)}/gh/en`); expect(answer!.status(), key).toBe(200); await picture(v, `${key}-first`) }
}, 120_000)

it("takes two sellers from the invitation to a place in the market", async () => {
  const p = await page(platform), e = await page(esi); await p.goto(`${ORIGIN}/admin/sellers?shop=${MARKET}&see=terms`)
  for (const box of ["New sellers can be invited", "A trial with sellers we know"]) { await p.getByRole("checkbox", { name: box }).click(); await expect.poll(() => p.getByRole("checkbox", { name: box }).isChecked(), { timeout: 10_000 }).toBe(true) }
  await e.goto(`${ORIGIN}/admin`); await e.getByRole("link", { name: "Sellers", exact: true }).first().click(); await e.getByRole("link", { name: "Terms and settings" }).first().click(); await e.getByLabel("Commission of the store, in percent").fill("10"); await e.getByRole("button", { name: "Save" }).click()
  await expect.poll(() => e.locator("input[name=commission]").getAttribute("value")).toBe("10"); await e.getByRole("button", { name: "Publish" }).click(); await said(e, "No: this is a draft")
  const joins = async (name: string, goods: string) => {
    const who = await signIn(name), s = await page(who, true)
    await e.goto(`${ORIGIN}/admin/sellers?shop=${MARKET}`); await e.getByLabel("For whom").fill(name); await e.getByRole("button", { name: "Make a link" }).click(); await s.goto(await e.getByLabel("Send this link to the seller").inputValue())
    await s.getByRole("button", { name: "Begin" }).click(); await s.getByRole("heading", { name: "1. Who you are" }).waitFor()
    for (const [box, words] of [["Name customers see", name], ["Company, as registered", `${name} Ltd`], ["Address", "1 Clay Road, Accra"], ["Email", who.person.name.split(" ")[0]!.toLowerCase() + "@example.test"], ["Phone", "+233200000001"], ["What you want to sell", goods]] as const) await s.getByLabel(box).fill(words)
    await s.getByLabel("Country").selectOption("GH"); await s.getByRole("button", { name: "Save" }).click(); await said(s, "Saved."); await s.getByLabel("I have read these terms").check(); await s.getByRole("button", { name: "Agree to the terms" }).click(); await said(s, "You have agreed to these terms.")
    await s.getByRole("button", { name: "Send to the store" }).click(); await s.getByRole("heading", { name: "The store is checking" }).waitFor()
    await e.goto(`${ORIGIN}/admin/sellers?shop=${MARKET}`); await e.getByRole("link", { name }).click(); await e.getByRole("button", { name: "Approve" }).click(); await e.getByText("Sells", { exact: true }).waitFor()
    await s.reload(); await s.getByRole("heading", { name: "You can sell here" }).waitFor(); await picture(s, `${name.split(" ")[0]}-joined`); return who
  }
  ama = await joins("Ama Pots", "Clay pots"); kofi = await joins("Kofi Cloth", "Woven cloth"); expect(sql("select name, status from registry.places where not own order by name")).toEqual(["Ama Pots|active", "Kofi Cloth|active"])
}, 120_000)

const placeOf = (name: string) => sql(`select id from registry.places where name = '${name}' and not own`)[0]!
it("gets each seller an account, a way to deliver and goods in the shop", async () => {
  for (const [who, goods, price, fee, wallet, colour] of [[ama, "Clay cooking pot", "49.99", "30", "0244000003", "#b5651d"], [kofi, "Woven table cloth", "12.50", "17", "0244000004", "#1d65b5"]] as const) {
    const name = who.person.name, place = placeOf(name), account = { place, currency: "GHS", bank: "MTN", account: wallet }; bank.names.set(wallet, name.toUpperCase())
    const added = await ask(who, "receiving/add", { ...account, nameThere: name.toUpperCase() }, "A seller in a market says where their money goes: no page"); expect(added.status, JSON.stringify(added)).toBe("usable"); await ask(who, "receiving/choose", { place, account: added.id }, "A seller in a market says where their money goes: no page")

    const s = await page(who, true); await s.goto(`${ORIGIN}/selling`); await s.getByRole("link", { name: "Delivery" }).click(); await s.getByRole("heading", { name: "Add the first way" }).waitFor(); await s.waitForLoadState("networkidle"); await s.getByLabel("What customers read").fill(`Delivery by ${name}`); await s.getByLabel("Price in GHS").fill(fee); await s.getByRole("button", { name: "Add it" }).click(); await s.getByRole("heading", { name: "Add another way" }).waitFor(); await said(s, `Delivery by ${name}`); await picture(s, `${name.split(" ")[0]}-ways`)
    await s.goto(`${ORIGIN}/selling`); await s.getByRole("link", { name: "Offers" }).click(); await s.getByRole("link", { name: "Make a new offer" }).click()
    await s.getByLabel("Name of the product").fill(goods); await s.getByRole("button", { name: "Save" }).click(); await s.getByRole("heading", { name: goods }).waitFor(); await s.getByLabel("Description").fill(`${goods}, made by hand in Ghana.`); await s.getByLabel("Add pictures").setInputFiles([{ name: "a.png", mimeType: "image/png", buffer: await sharp({ create: { width: 900, height: 900, channels: 3, background: colour } }).png().toBuffer() }]); await expect.poll(() => s.locator(".offer-pictures img").count()).toBe(1)
    await s.getByLabel("Price in").fill(price); await s.getByLabel("Pieces").fill("20"); await picture(s, `${name.split(" ")[0]}-offer`); await s.getByRole("button", { name: "Save and ask" }).click(); await s.getByRole("heading", { name: "The store is looking" }).waitFor()
    const e = await page(esi); await e.goto(`${ORIGIN}/admin/offers?shop=${MARKET}`); await e.getByRole("link", { name: goods }).first().click(); await said(e, "made by hand in Ghana"); await picture(e, "offer-asked"); await e.getByRole("button", { name: "Show it in the shop" }).click(); await expect.poll(() => sql(`select count(*) from catalogue.offers where state = 'live' and place = '${place}'`)[0]).toBe("1")
  }
}, 120_000)

/** A job that came too early tries again after half a minute, then after a minute, and so on up to six hours. Nobody waits that long here. */
const hurry = () => sql("update platform.jobs set run_after = now() where done_at is null and gave_up_at is null and attempts > 0 and run_after > now()")
/** Until these goods can be bought in Medusa. Then the shop asks anew. */
const inMedusa = async (key: string, goods: string[]) => { const { connection } = await shopNamed(key); await expect.poll(async () => { hurry(); const { products } = await medusa(`/admin/products?sales_channel_id[]=${connection.salesChannelId}&fields=title,status`); return goods.filter((g) => products.some((x: { title: string; status: string }) => x.title === g && x.status === "published")) }, soon).toEqual(goods); hurry(); await shop!.again() }
async function toBasket(p: Page, key: string, words: string, goods: string, pieces: number) {
  await p.goto(`${at(key)}/gh/en`); const box = p.locator("input[name=q]:visible").first(); await box.fill(words); await box.press("Enter"); await p.waitForURL(/q=/); await p.locator("main").getByRole("link", { name: goods }).first().click(); await p.getByRole("heading", { name: goods, level: 1 }).waitFor()
  await p.locator("#buy input[name=quantity]").fill(String(pieces)); await p.locator("#buy").getByRole("button", { name: "Add to basket" }).click(); await p.waitForTimeout(500)
}
async function toPay(p: Page, key: string, name: string, email: string) {
  await p.goto(`${at(key)}/gh/en/checkout`); await p.locator("input[name=name]").fill(name); await p.locator("input[name=phone]").fill("+233 24 412 3456"); await p.locator("input[name=email]").fill(email); await p.locator("input[name=address_1]").fill(PLACE.street); await p.locator("input[name=city]").fill(PLACE.city); await p.locator("[name=province]").selectOption(PLACE.region)
  await p.getByRole("button", { name: "Continue" }).click(); await p.waitForURL(/checkout\/delivery/)
}
const paid = async (p: Page) => { await p.getByRole("radio", { name: /Card or Mobile Money/ }).check(); await p.getByRole("button", { name: /^Pay GH/ }).click(); await p.waitForURL(/pay\.localhost/); const reference = p.url().split("/").at(-1)!; await p.getByRole("button", { name: "Pay now" }).click(); await p.waitForURL(/\/order$/); return bank.payments.get(reference)! }

it("keeps the sellers' money until a payout, as the platform decides for this market", async () => {
  // As it comes, Paystack gives each seller their share with the payment, and nobody has anything to pay out.
  const p = await page(platform), store = sql(`select id from registry.stores where key = '${MARKET}'`)[0]!; await p.goto(`${ORIGIN}/business/${store}/money`); await p.getByText("How money is handled here").click(); await p.locator("select[name=way]").selectOption({ index: 1 }); await picture(p, "money-rules")
  await p.locator("form", { has: p.locator("select[name=way]") }).getByRole("button", { name: "Save" }).click(); await said(p, "Saved."); expect(sql("select rules ->> 'way' from ledger.rules")).toEqual(["later"])
}, 60_000)

let order = "", number = ""
it("sells goods of both sellers to one customer, with one payment", async () => {
  const v = await page("Adwoa Buyer"), buyer = board.lobby.person("Adwoa Buyer", { email: `adwoa-${run}@example.test` }), url = at(MARKET)
  await inMedusa(MARKET, ["Clay cooking pot", "Woven table cloth"]); await v.goto(`${url}/gh/en/products`); await said(v, "Woven table cloth"); await said(v, "Clay cooking pot"); await picture(v, "products")
  await v.goto(`${url}/account/sign-in?returnTo=${encodeURIComponent("/gh/en/account")}`); board.lobby.state.person = buyer; await v.goto(board.lobby.approve(v.url())); await v.waitForURL(/\/gh\/en\/account/); await picture(v, "account")
  await toBasket(v, MARKET, "clay pot", "Clay cooking pot", 2); await picture(v, "product"); await toBasket(v, MARKET, "cloth", "Woven table cloth", 3)
  await v.goto(`${url}/gh/en/basket`); await said(v, /Ama Pots/); await said(v, /Kofi Cloth/); await picture(v, "basket")
  await toPay(v, MARKET, "Adwoa Buyer", buyer.email); await said(v, "Delivery by Ama Pots"); await said(v, "Delivery by Kofi Cloth"); await picture(v, "delivery"); for (const name of ["Ama Pots", "Kofi Cloth"]) await v.getByRole("radio", { name: new RegExp(`Delivery by ${name}`) }).check()
  await v.getByRole("button", { name: "Continue" }).click(); await v.waitForURL(/checkout\/pay/); await said(v, "184.48"); await picture(v, "pay")
  const payment = await paid(v); await picture(v, "thanks")
  number = (await v.locator("main").innerText()).match(/Order (?:no|number)\S*\s*:?\s*(\d+)/i)?.[1] ?? ""; expect(number).not.toBe("")
  expect(payment.amount).toBe(18448); expect(payment.split, "CETECH Medusa has to divide payments (M15): this one doesn't").toBeTruthy(); expect(payment.split!.subaccounts.map((s) => s.share)).toEqual([961])
  await expect.poll(() => sql(`select count(*) from parts.parts where number = ${number} and state = 'ready'`)[0], soon).toBe("2"); order = sql(`select order_id from parts.parts where number = ${number} limit 1`)[0]!
}, 200_000)

const partOf = (name: string) => sql(`select id from parts.parts where order_id = '${order}' and place = '${placeOf(name)}'`)[0]!
const stateOf = (name: string) => sql(`select state from parts.parts where id = '${partOf(name)}'`)[0]
it("lets each seller send their own part, and the customer follow both", async () => {
  for (const [who, theirs, others] of [[ama, "Clay cooking pot", "Woven table cloth"], [kofi, "Woven table cloth", "Clay cooking pot"]] as const) {
    const s = await page(who, true), name = who.person.name; await s.goto(`${ORIGIN}/selling`); await s.getByRole("link", { name: "Orders" }).first().click(); await s.getByRole("link", { name: `Order ${number}` }).click(); await said(s, "Pack these goods"); await said(s, theirs); expect(await s.locator("main").innerText()).not.toContain(others); await picture(s, `${name.split(" ")[0]}-order`)
    await s.getByLabel("Who takes it").fill("Rider Joe"); await s.getByRole("button", { name: "I have sent this" }).click(); await said(s, "Everything has gone out"); await expect.poll(() => stateOf(name), soon).toBe("sent")
  }
  const v = await page("Adwoa Buyer"); await v.goto(`${at(MARKET)}/gh/en/account/orders/${order}`); await said(v, "Ama Pots"); await said(v, /Rider Joe/); await picture(v, "order-sent")
  for (const who of [ama, kofi]) { const s = await page(who, true); await s.getByRole("button", { name: "It arrived" }).click(); await said(s, "The customer has it"); await expect.poll(() => stateOf(who.person.name), soon).toBe("delivered") }
}, 120_000)

it("takes goods back that a customer doesn't want, and pays for them", async () => {
  const v = await page("Adwoa Buyer"), s = await page(ama, true), before = bank.refunds.length; await v.goto(`${at(MARKET)}/gh/en/account/orders/${order}`); await v.goto(`${at(MARKET)}/gh/en/account/orders/${order}/return?part=${partOf("Ama Pots")}`)
  await v.locator("input[name^='r.']").first().fill("1"); await v.locator("select[name=reason]").selectOption("mind"); await v.locator("select[name=condition]").selectOption({ index: 1 }); await v.locator("textarea[name=note]").fill("One is enough"); await picture(v, "return"); await v.locator("form", { has: v.locator("select[name=reason]") }).locator("button").click(); await v.waitForURL(/sent=/)
  await s.reload(); await said(s, "One is enough"); await s.getByRole("button", { name: "Agree" }).click(); await said(s, "Something is coming back"); await s.getByRole("button", { name: "They are here, pay back" }).click(); await said(s, "For goods that came back"); await picture(s, "return-seller")
  await expect.poll(() => bank.refunds.slice(before).map((r) => r.amount), soon).toEqual([4999]); await v.goto(`${at(MARKET)}/gh/en/account/orders/${order}`); for (const sum of ["184.48", "134.49"]) await said(v, sum); await picture(v, "return-paid")
}, 90_000)

it("settles a dispute between a customer and a seller, and shows a rating", async () => {
  const v = await page("Adwoa Buyer"), s = await page(kofi, true), e = await page(esi), before = bank.refunds.length, own = `${at(MARKET)}/gh/en/account/orders/${order}`
  await v.goto(own); await v.locator("section", { hasText: "Sold by Kofi Cloth" }).getByRole("link", { name: "Something is wrong" }).first().click(); await v.locator("select[name=about]").selectOption("damaged"); await v.locator("textarea[name=words]").first().fill("One has a hole"); await v.locator("input[name=amount]").fill("12.50"); await v.locator("form", { has: v.locator("input[name=amount]") }).locator("button").click(); await said(v, "One has a hole"); await picture(v, "dispute")
  await s.goto(`${ORIGIN}/selling`); await s.getByRole("link", { name: "Disputes" }).click(); await s.getByRole("link", { name: /It is broken or faulty/ }).click(); await said(s, "One has a hole"); await s.getByLabel("Offer to pay back, in GHS").fill("10"); await s.getByRole("button", { name: "Make this offer" }).click(); await said(s, "Waits for a decision"); await picture(s, "dispute-seller")
  await v.reload(); await v.getByRole("button", { name: /^Accept GH/ }).click(); await expect.poll(() => bank.refunds.slice(before).map((r) => r.amount), soon).toEqual([1000]); await v.reload(); await picture(v, "dispute-over")
  await v.locator("input[name=stars][value='4']").check(); await v.locator("form", { has: v.locator("input[name=stars]") }).locator("textarea").fill("Lovely colours"); await v.locator("form", { has: v.locator("input[name=stars]") }).locator("button").click(); await said(v, "Your stars count already")
  await e.goto(`${ORIGIN}/admin/sellers?shop=${MARKET}&see=ratings`); await said(e, "Lovely colours"); await e.getByRole("button", { name: "Show it" }).click(); await said(e, "Everybody can read this."); await s.goto(`${ORIGIN}/selling`); await s.getByRole("link", { name: "Ratings" }).click(); await said(s, "Lovely colours"); await picture(s, "rating-seller")
}, 90_000)

it("pays each seller what is theirs after the days to return, by the hands of two people", async () => {
  const store = sql(`select id from registry.stores where key = '${MARKET}'`)[0]!, balances = () => sql("select coalesce(p.name, l.account), sum(l.amount) from ledger.lines l left join registry.places p on p.id = l.place group by 1 order by 1")
  // What the customer paid: 99.98 and 37.50 for goods, 30.00 and 17.00 for delivery. The market keeps a tenth of the goods without their tax, and the platform a hundredth of it all.
  const all = { ama: 12998 - 833, kofi: 5450 - 313 }, back = { ama: 4999 - 416, kofi: 1000 - 84 }
  const yaa = await signIn("Yaa Second"), made = await esi.call("POST", "/business/invite", { id: store, note: "Second pair of eyes", holds: { rights: ["money.see", "payouts.approve"] } }); expect(made.status, JSON.stringify(made.body)).toBe(200); expect((await yaa.call("POST", "/business/accept", { token: made.body.link.split("#")[1] })).status).toBe(200)
  // The days in which goods may come back, and the days of the seller's terms, go by.
  sql(`update parts.parts set delivered_at = now() - interval '30 days' where order_id = '${order}'`); sql("delete from platform.rounds"); await expect.poll(() => `${stateOf("Ama Pots")} ${stateOf("Kofi Cloth")}`, { timeout: 90_000, interval: 1000 }).toBe("closed closed"); await expect.poll(() => sql("select count(*) from ledger.parts where free_at is not null")[0], soon).toBe("2"); sql("update ledger.parts set free_at = now()")
  const e = await page(esi), y = await page(yaa); expect(balances()).toEqual([`Ama Pots|${all.ama - back.ama}`, `Kofi Cloth|${all.kofi - back.kofi}`, `main|${18448 - 961 - 5999}`, "platform|125", "store|-440"])
  for (const [name, reference] of [["Ama Pots", "BANK-1"], ["Kofi Cloth", "BANK-2"]] as const) {
    await e.goto(`${ORIGIN}/business/${store}/money`); await picture(e, "money"); await e.getByRole("link", { name }).first().click(); await picture(e, "money-one"); await e.getByRole("button", { name: /Prepare a payout of/ }).click(); await e.getByRole("heading", { name: "Payouts to finish" }).waitFor()
    await y.goto(`${ORIGIN}/business/${store}/money`); await y.getByRole("button", { name: "Approve" }).click(); await said(y, "This page sends no money."); await y.locator("summary", { hasText: "It is paid" }).click(); await y.getByLabel("The reference").fill(reference); await y.getByRole("button", { name: "It is paid" }).click(); await said(y, `reference ${reference}`)
  }
  const s = await page(ama, true); await s.goto(`${ORIGIN}/business/${placeOf("Ama Pots")}/money`); await said(s, "reference BANK-1"); await picture(s, "money-seller"); expect(balances().slice(0, 2)).toEqual(["Ama Pots|0", "Kofi Cloth|0"])
  // Our books and Paystack's agree. The comparison is made at night, and never before two o'clock.
  if (new Date().getUTCHours() >= 2) { sql("delete from ledger.looks"); sql("delete from platform.rounds"); await expect.poll(() => sql("select compared || ' ' || differ from ledger.looks where ended_at is not null"), { timeout: 90_000, interval: 1000 }).toEqual(["1 0"]) } else console.log("NOT COMPARED with Paystack: it is before two o'clock UTC")
}, 200_000)

it("sells in the store of one business too", async () => {
  const [place, store] = sql(`select p.id || ' ' || s.id from registry.places p join registry.stores s on s.id = p.store where s.key = '${SINGLE}'`)[0]!.split(" ") as [string, string], why = "A store of one business gets its products: the back end can keep them, and no page asks for them", person = { id: kwame.person.id, name: kwame.person.name }
  // Any picture that the dashboard has.
  const clay = sql("select value ->> 0 from catalogue.said where code = 'pictures' limit 1")[0]!
  const { offer } = await ask(kwame, "catalogue/make", { place, person, currency: "GHS", language: "en", what: { name: "Clay bowl", description: "Holds soup for four.", pictures: [clay], versions: [{ price: "80", stock: "10" }] } }, why)
  const revision = () => Number(sql(`select revision from catalogue.offers where id = '${offer}'`)[0]); await ask(kwame, "catalogue/move", { place, person, offer, revision: revision(), to: "ask" }, why); await ask(kwame, "catalogue/decide", { shop: SINGLE, person: { id: 1, name: person.name }, offer, revision: revision(), release: true, words: null }, why)
  await inMedusa(SINGLE, ["Clay bowl"]); await expect.poll(() => { hurry(); return sql(`select state from delivery.options where place = '${place}'`)[0] }, soon).toBe("there")

  const v = await page("Guest"); await toBasket(v, SINGLE, "bowl", "Clay bowl", 2); await toPay(v, SINGLE, "Yaw Guest", "yaw@example.test"); await picture(v, "one-delivery"); await v.getByRole("radio", { name: /Next-day/ }).check(); await v.getByRole("button", { name: "Continue" }).click(); await v.waitForURL(/checkout\/pay/); await said(v, "180.00")
  const payment = await paid(v); await picture(v, "one-thanks"); expect(payment.amount).toBe(18000)
  // The plan takes four in a hundred. The rest goes to the business with the payment.
  expect(payment.split!.subaccounts.map((s) => s.share)).toEqual([17280])
  await expect.poll(() => sql(`select count(*) from parts.parts where store = '${store}' and state = 'ready'`)[0], soon).toBe("1")

  const k = await page(kwame); await k.goto(`${ORIGIN}/business/${store}/orders`); await k.getByRole("link", { name: /^Order \d+/ }).first().click(); await said(k, "Pack these goods"); await k.getByLabel("Who takes it").fill("Rider Joe"); await k.getByRole("button", { name: "I have sent this" }).click(); await said(k, "Everything has gone out"); await k.getByRole("button", { name: "It arrived" }).click(); await said(k, "The customer has it"); await picture(k, "one-sent")
  const before = bank.refunds.length; await k.locator("summary", { hasText: "Pay back part of the price" }).click(); await k.getByLabel(/Of the price/).fill("5.50"); await k.getByRole("button", { name: "Pay it back" }).click(); await expect.poll(() => bank.refunds.slice(before).map((r) => r.amount), soon).toEqual([550])
}, 200_000)
