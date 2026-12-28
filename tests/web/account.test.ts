// Sign-in and accounts through the built app, with a pretend AccessLobby and a pretend Medusa.
// The shop's address is https here, as in life, so the cookies are the real ones.
import { type ChildProcess, spawn } from "node:child_process"
import { generateKeyPairSync } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import http, { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { accessLobby } from "./accesslobby.mjs"
import { board, KEY } from "./board.mjs"
import { customers } from "./customers.mjs"
import { edge } from "./edge.mjs"
import { mailbox } from "./mail.mjs"
import { medusa } from "./medusa.mjs"

const APP = 3110, FRONT = 4010, BACK = 4901, CUSTOMERS = 4902, LOBBY = 4910, BOARD = 4912, ERP = 4920
const site = "https://company.example.test"
let app: ChildProcess, front: { close(): void }, back: ReturnType<typeof medusa>, buyers: ReturnType<typeof customers>, lobby: Awaited<ReturnType<typeof accessLobby>>, desk: ReturnType<typeof board>

let erp: http.Server
/** The mail service, only for what customers ask staff about an order. */
let mail: ReturnType<typeof mailbox>
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"
function shops() {
  const list = JSON.parse(readFileSync("config/test-accounts.json", "utf8")), file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json")
  Object.assign(list[0], { buyAgain: true, returnRequests: true, keepOrders: true, findOrders: true, support: {}, orderEmails: { host: "localhost", port: 9466, from: FROM, passwordEnv: "MAIL_PASSWORD" } }); list[0].brand.email ??= "help@east.test"
  writeFileSync(file, JSON.stringify(list)); return file
}
/** The pretend ERPNext: what reached it, and what it answers. */
const leads: { path: string; key?: string; body: Record<string, string> }[] = []
const took = { status: 200, answer: { message: { received: true, reference: "CRM-LEAD-0007" } } as unknown }
const trade = { ...took }

function browser() {
  const jar = new Map<string, string>(), set: string[] = [], /** Sent with every request. */ headers: Record<string, string> = {}
  const go = (path: string, form?: Record<string, string>, origin = site) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
    const url = new URL(path, site), data = form && new URLSearchParams(form).toString()
    const r = request({ host: "127.0.0.1", port: FRONT, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { ...headers, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(data !== undefined ? { origin, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      for (const c of res.headers["set-cookie"] ?? []) {
        set.push(c)
        const [pair = ""] = c.split(";"), cut = pair.indexOf("=")
        if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1))
      }
      let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "", body: body.replaceAll("<!-- -->", "") }))
    })
    r.on("error", fail); r.end(data)
  })
  /** A form with a file in it. */
  const upload = async (path: string, form: FormData, origin = site) => {
    const sent = new Response(form), data = Buffer.from(await sent.arrayBuffer())
    return new Promise<{ status: number; to: string }>((done, fail) => {
      const r = request({ host: "127.0.0.1", port: FRONT, path, method: "POST", headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), origin, "content-type": sent.headers.get("content-type")!, "content-length": data.length } }, (res) => { res.resume(); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "" })) })
      r.on("error", fail); r.end(data)
    })
  }
  return { go, upload, jar, set, headers }
}
type Browser = ReturnType<typeof browser>
/** Presses "Sign in", agrees at AccessLobby, and comes back. Returns where the shop then sends the browser. */
async function signIn(b: Browser, returnTo = "/shop/gh/en/account") {
  const away = await b.go(`/shop/account/sign-in?returnTo=${encodeURIComponent(returnTo)}`)
  return b.go(lobby.approve(away.to))
}
const address = { email: "typed@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
const { email: _email, ...addressOnly } = address
async function order(b: Browser) {
  back.state.paid = true
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  await b.go("/shop/gh/en/checkout/save-address", address)
  await b.go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  await b.go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "1150" })
  return b.go("/shop/payment/return")
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

beforeAll(async () => {
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" })
  back = medusa(BACK, "http://pay.localhost:9922")
  buyers = customers(CUSTOMERS, BACK, key.publicKey)
  lobby = await accessLobby(LOBBY, "east-shop"); desk = board(BOARD)
  erp = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    leads.push({ path: req.url!, key: req.headers.authorization, body: JSON.parse(raw) })
    res.writeHead(trade.status, { "content-type": "application/json" }); res.end(JSON.stringify(trade.answer))
  }).listen(ERP)
  mail = mailbox(9466, FROM, PASSWORD)
  front = edge({ port: FRONT, to: APP, host: "east-host.localhost:3110", path: "/shop", key: "test-only-edge-key" })
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: shops(), MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca,
    MEDUSA_URL: `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: "pk_east", SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY, EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", EAST_ERP_URL: `http://127.0.0.1:${ERP}`, EAST_TRADE_KEY: "test-only:trade", EAST_CUSTOMER_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await wait(200) }
  throw new Error("The app did not start")
})
afterAll(() => { app?.kill(); front?.close(); back?.server.close(); buyers?.server.close(); lobby?.server.close(); erp?.close(); desk?.server.close(); mail?.server.close() })
beforeEach(() => { leads.length = 0; Object.assign(trade, took); Object.assign(lobby.state, { down: false, refuse: null, organization: null, person: lobby.person(`P${Math.random().toString(36).slice(2, 8)} Test`) }); buyers.state.foreign = null })

it("signs a person in and brings them back to the page they left", async () => {
  const b = browser()
  expect((await b.go("/shop/gh/en/account")).to).toBe(`${site}/shop/gh/en/account/sign-in?returnTo=%2Fshop%2Fgh%2Fen%2Faccount`)
  const away = await b.go("/shop/account/sign-in?returnTo=/shop/gh/en/products/paint")
  const asked = lobby.asked(away.to)
  expect([asked.get("redirect_uri"), asked.get("code_challenge_method"), asked.get("client_id")]).toEqual([`${site}/shop/account/callback`, "S256", "east-shop"])
  expect((await b.go(lobby.approve(away.to))).to).toBe(`${site}/shop/gh/en/products/paint`)
  const page = (await b.go("/shop/gh/en/account")).body
  expect(page).toContain(lobby.state.person.name); expect(page).toContain(lobby.state.person.email); expect(page).toContain("noindex")
})

it("says that an old password won't work, and where earlier orders are", async () => {
  const b = browser(), old = "https://old.example.test/my-account/", notice = "The password from our earlier shop does not work here"
  const page = (await b.go("/shop/gh/en/account/sign-in")).body
  expect(page).toContain(notice); expect(page).toContain(old); expect(page).toContain("https://old.example.test/track/")
  expect((await b.go("/shop/tg/fr/account/sign-in")).body).toContain("ancienne boutique ne fonctionne pas ici")
  // From checkout too, and back to checkout after signing in.
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  const to = (await b.go("/shop/gh/en/checkout")).body.match(/href="([^"]*account\/sign-in\?returnTo=[^"]*)"/)![1]!
  const asked = (await b.go(to)).body
  expect(asked).toContain(notice); expect(asked).toContain("returnTo=%2Fshop%2Fgh%2Fen%2Fcheckout")
  await signIn(b)
  for (const p of ["/shop/gh/en/account", "/shop/gh/en/account/orders"]) expect((await b.go(p)).body, p).toContain(old)
})

it("links to the account from every page, with nothing about the person", async () => {
  const b = browser(); await signIn(b)
  const { body } = await b.go("/shop/gh/en")
  expect(body.match(/href="\/shop\/gh\/en\/account"/g)).toHaveLength(2)
  expect(body).not.toContain(lobby.state.person.name); expect(body).not.toContain(lobby.state.person.email)
})

it("keeps every cookie inside the shop's path, so the website beside it never gets them", async () => {
  const b = browser()
  await signIn(b); await b.go("/shop/account/sign-out", {})
  expect(b.set.length).toBeGreaterThan(4)
  for (const c of b.set) { expect(c).toMatch(/; Path=\/shop;/); expect(c).toContain("HttpOnly"); expect(c).toContain("Secure"); expect(c).toMatch(/SameSite=Lax/i); expect(c).toMatch(/^(__Secure-)?sf_east_/) }
})

it("never sends a person to another site, or to the website it shares its address with", async () => {
  for (const to of ["https://evil.test/", "//evil.test", "/shop/../gh/", "/gh/", "/shopping/gh/en", "/shop/gh/en/../../../x", "/shop/zz/en", "/shop\\gh\\en"]) expect((await signIn(browser(), to)).to, to).toBe(`${site}/shop/gh/en/account`)
})

it("refuses an answer that this browser did not ask for", async () => {
  const away = await browser().go("/shop/account/sign-in")
  const other = browser()
  expect((await other.go(lobby.approve(away.to))).to).toContain("/shop/gh/en/account/sign-in?problem=expired")
  expect((await other.go("/shop/gh/en/account")).status).toBe(307)
})

it("says each refusal in the shop's own words, in the language of the page", async () => {
  for (const [code, kind, words] of [["application_entry_denied", "denied", "n’a pas accepté"], ["identity_suspended", "suspended", "suspendu"], ["application_signup_closed", "signup_closed", "nouveaux comptes"]] as const) {
    lobby.state.refuse = code
    const b = browser(), end = await signIn(b, "/shop/tg/fr/account")
    expect(end.to).toBe(`${site}/shop/tg/fr/account/sign-in?problem=${kind}`)
    expect((await b.go(end.to)).body).toContain(words)
    expect([...b.jar.keys()].some((k) => k.endsWith("_signin"))).toBe(false)
  }
})

it("signs out here, and everywhere, only by a form of the shop", async () => {
  const b = browser()
  await signIn(b)
  expect((await b.go("/shop/account/sign-out", {}, "https://evil.test")).status).toBe(403)
  expect((await b.go("/shop/account/sign-out")).status).toBe(404)
  expect((await b.go("/shop/gh/en/account")).status).toBe(200)
  expect((await b.go((await b.go("/shop/account/sign-out", {})).to)).to).toBe(`${site}/shop/gh/en/account/sign-in?done=1`)
  expect((await b.go("/shop/gh/en/account")).to).toContain("/account/sign-in?returnTo=")
  await signIn(b)
  const away = await b.go("/shop/account/sign-out", { everywhere: "1" })
  expect(new URL(away.to).pathname).toBe("/realms/one/logout")
  expect(lobby.asked(away.to).get("post_logout_redirect_uri")).toBe(`${site}/shop/account/signed-out`)
  expect(lobby.state.ended.size).toBeGreaterThan(0)
})

it("ends when AccessLobby says so, and an outage is not a sign-out", async () => {
  const b = browser()
  await signIn(b); await wait(1100)
  const late = browser(), away = await late.go("/shop/account/sign-in?returnTo=/shop/gh/en/account"), back = lobby.approve(away.to)
  lobby.state.down = true
  expect((await b.go("/shop/gh/en/account")).status).toBe(200)
  expect((await late.go(back)).to).toContain("problem=unavailable")
  lobby.state.down = false
  await signIn(b); await wait(1100)
  for (const r of lobby.state.receipts.keys()) lobby.state.ended.add(r)
  // Known here, so straight back to AccessLobby and to the same page.
  expect((await b.go("/shop/gh/en/account/orders")).to).toBe(`${site}/shop/account/sign-in?returnTo=%2Fshop%2Fgh%2Fen%2Faccount%2Forders`)
})

it("keeps the customer and the typed email on the copy of a basket that was sent to payment", async () => {
  const b = browser(), form = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
  await signIn(b)
  back.state.paid = false
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  await b.go("/shop/gh/en/checkout/save-address", address)
  await b.go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  await b.go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "1150" })
  const first = [...back.state.carts.keys()].at(-1)
  await b.go("/shop/gh/en/basket/update", { line: form((await b.go("/shop/gh/en/basket")).body, "line"), quantity: "2" })
  const copy = [...back.state.carts.values()].at(-1)
  expect(copy.id).not.toBe(first); expect(copy.email).toBe("typed@example.test")
  await b.go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "290" })
  back.state.paid = true
  expect((await b.go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  expect((await b.go("/shop/gh/en/account/orders")).body).toContain(`/account/orders/order_${copy.id}`)
})

it("fills in a saved address at checkout, and keeps a new one once when asked", async () => {
  const b = browser()
  await signIn(b)
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  const first = (await b.go("/shop/gh/en/checkout")).body
  expect(first).toContain(`value="${lobby.state.person.email}"`); expect(first).toContain("Keep this address in my account"); expect(first).not.toContain("or carry on without one")
  await b.go("/shop/gh/en/checkout/save-address", { ...address, keep: "1" }); await b.go("/shop/gh/en/checkout/save-address", { ...address, keep: "1" })
  expect((await b.go("/shop/gh/en/account/addresses")).body).toContain("1 Test Street")
  expect([...buyers.state.addresses.values()].at(-1)).toHaveLength(1)
  // The same name, kept in two other parts by an earlier form.
  Object.assign([...buyers.state.addresses.values()].at(-1)[0], { first_name: "", last_name: "Ama  Test" })
  await b.go("/shop/gh/en/checkout/save-address", { ...address, keep: "1" }); expect([...buyers.state.addresses.values()].at(-1)).toHaveLength(1)
  await b.go("/shop/gh/en/account/addresses/save", { ...addressOnly, address_1: "9 Other Road" })
  const list = (await b.go("/shop/gh/en/checkout")).body
  // The order's own address stays until another one is picked.
  expect(list).toMatch(/name="address_1"[^>]*value="1 Test Street"/)
  const pick = [...list.matchAll(/href="([^"]*checkout\?address=[^"]+)"[^>]*>([^<]*(?:<!-- -->)?[^<]*)/g)].find((m) => m[2]!.includes("9 Other Road"))![1]!
  expect((await b.go(pick)).body).toMatch(/name="address_1"[^>]*value="9 Other Road"/)
  // Somebody else's address number changes nothing.
  expect((await b.go("/shop/gh/en/checkout?address=addr_other")).body).toMatch(/name="address_1"[^>]*value="1 Test Street"/)
})

it("puts the order in the account of somebody who signs in halfway through checkout", async () => {
  const b = browser()
  back.state.paid = true
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  expect((await b.go("/shop/gh/en/checkout")).body).toContain("or carry on without one")
  await b.go("/shop/gh/en/checkout/save-address", { ...address, keep: "1" })
  await b.go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  expect((await b.go("/shop/gh/en/checkout/pay")).body).toContain("or carry on without one")
  expect((await signIn(b, "/shop/gh/en/checkout/pay")).to).toBe(`${site}/shop/gh/en/checkout/pay`)
  await b.go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "1150" })
  expect((await b.go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  const placed = [...back.state.orders.values()].at(-1)
  expect(placed.email).toBe("typed@example.test")
  expect((await b.go("/shop/gh/en/account/orders")).body).toContain(`/account/orders/${placed.id}`)
})

it("shows a person their own orders, and nobody else's", async () => {
  const ama = browser()
  await signIn(ama)
  expect((await ama.go("/shop/gh/en/account/orders")).body).toContain("No orders yet")
  expect((await order(ama)).to).toBe(`${site}/shop/gh/en/order`)
  const placed = [...back.state.orders.values()].at(-1)
  expect(placed.email).toBe("typed@example.test")
  buyers.state.foreign = { ...placed, id: "order_foreign", display_id: 9977, created_at: "2026-12-24T10:00:00Z", metadata: { storefront: "north" } }
  const list = (await ama.go("/shop/gh/en/account/orders")).body
  expect(list).toContain(`/account/orders/${placed.id}`); expect(list).toContain("GH₵1,150.00"); expect(list).toContain("Paid"); expect(list).not.toMatch(/(?<![\w-])9977(?![\w-])/)
  const one = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body
  // Nobody tells the shop at once when an order leaves, so it says what is known and no more.
  expect(one).toMatch(/aria-current="step"[^>]*>Order placed/); expect(one).not.toContain("Not sent yet")
  // Goods that are picked up are ready, and then collected: never on their way.
  try {
    buyers.state.more = { fulfillment_status: "fulfilled", fulfillments: [{ canceled_at: null, metadata: { cetech_ready_to_collect: "pickup-ready:1" } }], shipping_methods: [{ name: "Pick up at the Seller Ltd store", amount: 0 }] }
    const pick = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body
    expect(pick).toMatch(/aria-current="step"[^>]*>Ready to collect/); expect(pick).toContain("Collected"); expect(pick).not.toContain("On its way")
    // Packed by hand in Medusa: nobody said yet that the customer can come.
    buyers.state.more = { ...buyers.state.more, fulfillments: [{ canceled_at: null, metadata: null }] }
    const packed = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body
    expect(packed).toMatch(/aria-current="step"[^>]*>Order placed/); expect(packed).toContain("Packed")
    buyers.state.more = { status: "pending", total: 1100, credit_line_total: 50, payment_status: "partially_refunded" }
    const back = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body.replace(/<!-- -->/g, "")
    for (const words of ["GH₵1,150.00", "Paid back to you", "−GH₵50.00", "Left after that", "GH₵1,100.00"]) expect(back).toContain(words)
    expect((await ama.go("/shop/gh/en/account/orders")).body).toContain("GH₵1,150.00")
  } finally { buyers.state.more = {} }
  const front = (await ama.go("/shop/gh/en/account")).body
  expect(front).toContain("Your latest order"); expect(front).toContain(`/account/orders/${placed.id}`); expect(front).not.toMatch(/(?<![\w-])9977(?![\w-])/)
  expect((await ama.go("/shop/gh/en/account/orders/order_foreign")).status).toBe(404)
  buyers.state.foreign = null
  lobby.state.person = lobby.person("Kofi Test")
  const kofi = browser()
  await signIn(kofi)
  expect((await kofi.go(`/shop/gh/en/account/orders/${placed.id}`)).status).toBe(404)
  expect((await browser().go(`/shop/gh/en/account/orders/${placed.id}`)).status).toBe(307)
})

it("says of an order that waits for Mobile Money how to pay it, and offers no return yet", async () => {
  const ama = browser(); await signIn(ama); await order(ama)
  const placed = [...back.state.orders.values()].at(-1), was = buyers.state.more
  buyers.state.more = { ...was, email: placed.email, payment_status: "authorized" }
  back.state.momo.set(placed.id, { status: "awaiting_payment", ends: Date.now() + 900_000, extended: false, account: null })
  try {
    const one = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body
    expect(one).toContain("Not confirmed yet"); expect(one).not.toContain(">Paid<"); expect(one).not.toContain("/return")
    expect(one).toMatch(/href="\/shop\/gh\/en\/order\/[\w-]+\/pay"[^>]*>See how to pay/)
    // Once it is cancelled nobody is told how to pay, and the word stands there once.
    buyers.state.more = { ...buyers.state.more, payment_status: "canceled", status: "canceled" }; back.state.momo.get(placed.id)!.status = "expired"
    const ended = (await ama.go(`/shop/gh/en/account/orders/${placed.id}`)).body
    expect(ended).toContain("What happened to the payment"); expect(ended).not.toContain("See how to pay"); expect(ended.match(/>Cancelled</g)).toHaveLength(1)
  } finally { buyers.state.more = was; back.state.momo.delete(placed.id) }
})

it("offers a guest an account, and puts the order in it that this browser has just made", async () => {
  // The account's email is the order's, however it is written.
  const b = browser(); lobby.state.person = lobby.person("Ama Typed", { email: "typed@example.test" }); await order(b)
  const thanks = (await b.go("/shop/gh/en/order")).body, placed = [...back.state.orders.values()].at(-1)
  expect(thanks).toContain("Keep this order in an account"); expect(thanks).toContain("this order is in it")
  const ask = thanks.match(/href="([^"]*sign-in\?returnTo=[^"]*create=1)"/)![1]!.replaceAll("&amp;", "&"), here = new URLSearchParams(ask.split("?")[1]).get("returnTo")!
  expect(ask).not.toContain(placed.id)
  expect((await signIn(b, here)).to).toBe(site + here)
  const page = (await b.go(here)).body, link = page.match(/name="link" value="([^"]+)"/)![1]!
  expect(page).toContain("Put this order in the account of typed@example.test"); expect(page).not.toContain('name="phone"')
  expect((await b.go("/shop/gh/en/order/keep", { link })).to).toBe(`${site}/shop/gh/en/account/orders/${placed.id}`)
  expect((await b.go(`/shop/gh/en/account/orders/${placed.id}`)).status).toBe(200)
  // The shop's word goes without an email here, because the browser is the proof.
  expect(buyers.state.claims.at(-1)).toMatchObject({ order: placed.id, sub: lobby.state.person.id }); expect(buyers.state.claims.at(-1)).not.toHaveProperty("email")
  expect((await b.go(here)).body).toContain("This order is in your account")
})

it("asks for the phone number on a shared device, where somebody else signs in after the guest, and stops the guessing", async () => {
  const shared = browser(); await order(shared)
  const placed = [...back.state.orders.values()].at(-1), here = (await shared.go("/shop/gh/en/order")).body.match(/href="[^"]*(\/shop\/gh\/en\/order\/[\w-]{40,})"/)![1]!, link = here.split("/").at(-1)!, sent = buyers.state.claims.length
  const send = async (b: Browser, phone?: string) => (await b.go("/shop/gh/en/order/keep", { link, ...(phone === undefined ? {} : { phone }) })).to
  lobby.state.person = lobby.person("Kojo Shared"); await signIn(shared, here)
  const page = (await shared.go(here)).body
  expect(page).toContain('name="phone"'); expect(page).toContain(`in the account of ${lobby.state.person.email}`)
  expect(await send(shared)).toBe(`${site}${here}?keep=no`)
  // A stranger with the link alone uses up nobody's tries.
  const stranger = browser(); lobby.state.person = lobby.person("Yaw Stranger"); await signIn(stranger, here)
  for (let i = 0; i < 6; i++) expect(await send(stranger, address.phone)).toBe(`${site}${here}?keep=no`)
  for (let i = 0; i < 3; i++) expect(await send(shared, `020 000 000${i + 1}`)).toBe(`${site}${here}?keep=no`)
  expect(buyers.state.claims).toHaveLength(sent)
  // The fifth try is the last. A buyer who has another email in their account knows the number.
  expect(await send(shared, address.phone)).toBe(`${site}/shop/gh/en/account/orders/${placed.id}`); expect(buyers.state.claims.at(-1)).not.toHaveProperty("email")
  const next = browser(); await order(next); const other = (await next.go("/shop/gh/en/order")).body.match(/href="[^"]*\/shop\/gh\/en\/order\/([\w-]{40,})"/)![1]!
  await signIn(next); for (let i = 0; i < 5; i++) await next.go("/shop/gh/en/order/keep", { link: other, phone: "020 999 9999" })
  expect((await next.go("/shop/gh/en/order/keep", { link: other, phone: address.phone })).to).toContain("?keep=no")
})

it("gives an order to somebody with its link only with its confirmed email and its phone number, and says the same to all others", async () => {
  const guest = browser(); await order(guest)
  const placed = [...back.state.orders.values()].at(-1), here = (await guest.go("/shop/gh/en/order")).body.match(/href="[^"]*(\/shop\/gh\/en\/order\/[\w-]{40,})"/)![1]!, link = here.split("/").at(-1)!, sent = buyers.state.claims.length
  const send = async (b: Browser, phone: string) => (await b.go("/shop/gh/en/order/keep", { link, phone })).to
  // Somebody who was sent the link, with an account of their own.
  const other = browser(); await signIn(other, here)
  expect((await other.go(here)).body).toContain('name="phone"')
  expect(await send(other, address.phone)).toBe(`${site}${here}?keep=no`)
  expect((await other.go(`${here}?keep=no`)).body).toContain("We can’t put this order in your account")
  // The right email, first not confirmed, then with a wrong number.
  const right = lobby.person("Ama Right", { email: "Typed@example.test" })
  lobby.state.person = { ...right, verified: false }
  const early = browser(); await signIn(early, here)
  expect(await send(early, address.phone)).toBe(`${site}${here}?keep=no`)
  lobby.state.person = right
  const ama = browser(); await signIn(ama, here)
  expect(await send(ama, "020 000 0001")).toBe(`${site}${here}?keep=no`); expect(await send(ama, "")).toBe(`${site}${here}?keep=no`)
  expect(buyers.state.claims).toHaveLength(sent)
  expect(await send(ama, "020 000 0000")).toBe(`${site}/shop/gh/en/account/orders/${placed.id}`)
  expect(buyers.state.claims.at(-1).email).toBe("Typed@example.test")
  // Now it is hers. Even the browser that made it can't take it for somebody else, and a link of the shop's own making is needed.
  lobby.state.person = lobby.person("Esi Late Test"); await signIn(guest, here)
  expect(await send(guest, address.phone)).toBe(`${site}${here}?keep=no`)
  expect((await guest.go("/shop/gh/en/order/keep", { link: placed.id })).to).toBe(`${site}/shop/gh/en/account/orders`)
  expect((await browser().go("/shop/gh/en/order/keep", { link })).to).toContain("/account/sign-in?returnTo=")
})

it("lets the owner of an order buy it again and ask to return it, and nobody else", async () => {
  const ama = browser(), form = { reason: "faulty", note: "It stopped." }
  await signIn(ama); await order(ama)
  const placed = [...back.state.orders.values()].at(-1), here = `/shop/gh/en/account/orders/${placed.id}`, ask = { ...form, [`r.${placed.items[0].id}`]: "2" }
  const page = (await ama.go(here)).body
  expect(page).toContain("Put these in the basket again"); expect(page).toContain(`href="${here}/return"`)
  expect((await ama.go(`${here}/return`)).body).toContain("What would you like to return?")
  // The customer's own email about the order comes in its own time.
  const asked = () => mail.state.mails.filter((m) => m.raw.includes("asks to return goods"))
  lobby.state.person = lobby.person("Efua Test"); const efua = browser(); await signIn(efua)
  expect((await efua.go(`${here}/return`)).status).toBe(404); expect((await efua.go(`${here}/return/send`, ask)).to).not.toContain("sent=")
  expect((await browser().go(`${here}/return`)).status).toBe(307); expect((await browser().go(`${here}/return/send`, ask)).to).toContain("/account/sign-in")
  expect(asked()).toHaveLength(0)
  const done = (await ama.go(`${here}/return/send`, ask)).to
  expect(done).toContain("sent="); expect((await ama.go(done)).body).toContain("We have your request")
  expect(asked()).toHaveLength(1); expect(asked()[0]!.raw).toContain("Sent by the signed-in customer"); expect(asked()[0]!.raw).toMatch(/Reply-To: typed@example\.test/i)
})

it("lets a customer open a dispute with a seller and rate it, only for their own order, and shows none of it where nobody else sells", async () => {
  const ama = browser(); await signIn(ama); await order(ama)
  const placed = [...back.state.orders.values()].at(-1), order1 = `/shop/gh/en/account/orders/${placed.id}`, part = "prt_00000000-0000-4000-8000-000000000001", dispute = "dsp_00000000-0000-4000-8000-000000000001", page = `${order1}/seller/${part}`
  expect((await ama.go(order1)).body).not.toContain("Sold by"); expect((await ama.go(page)).status).toBe(404)
  const at = "2026-12-28T10:00:00.000Z", asks: any[] = [], first = { part, seller: { name: "Kofi <Pots>", own: false }, currency: "GHS", mayOpen: true, most: 12050, disputes: [] as object[], mayRate: true, rating: null as object | null }
  desk.state.sellers = (ask) => { asks.push(ask); return ask.do === "order" ? [200, { parts: [first, { ...first, part: part.replace(/1$/, "2"), seller: { name: "East itself", own: true } }] }] : [200, { done: true }] }
  try {
    const seen = (await ama.go(order1)).body; expect(seen).toContain("Sold by Kofi &lt;Pots&gt;"); expect(seen).toContain(`href="${page}"`); expect(seen).not.toContain("East itself")
    // The email is the one on the order, which Medusa gave to this very customer.
    expect(asks.at(-1)).toEqual({ do: "order", shop: "east", email: "typed@example.test", order: placed.id })
    const form = (await ama.go(page)).body; expect(form).toContain('value="120.50"'); expect(form).toContain("noindex")
    for (const wrong of [{ amount: "121" }, { amount: "much" }, { words: " " }, { about: "x" }]) expect((await ama.go(`${page}/send`, { do: "open", about: "damaged", words: "Broken", amount: "20", ...wrong })).to, JSON.stringify(wrong)).toContain("error=to_seller_details")
    expect((await ama.go(`${page}/send`, { do: "open", about: "damaged", words: "One is broken", amount: "20,5", email: "else@example.test", part: "x" })).to).toBe(site + page)
    expect(asks.at(-1)).toEqual({ do: "open", shop: "east", email: "typed@example.test", part, about: "damaged", words: "One is broken", amount: 2050, country: "gh", lang: "en" })
    Object.assign(first, { mayOpen: false, disputes: [{ id: dispute, number: 1, about: "damaged", state: "judging", outcome: null, asked: 2050, offered: 1000, amount: null, paid_back: null, decided_by: null, answer_by: at, due_at: null, customer_content: false, steps: [{ side: "customer", what: "opened", words: "One is <b>broken</b>", amount: 2050, at }, { side: "seller", what: "offered", words: null, amount: 1000, at }] }], rating: { stars: 2, words: "Slow", state: "refused", reason: "private", reply: null } })
    const open = (await ama.go(page)).body; expect(open).toContain("One is &lt;b&gt;broken"); expect(open).toContain('name="minor" value="1000"'); expect(open).toContain("because they hold somebody’s private details."); expect(open).not.toContain('value="open"'); expect((await ama.go(order1)).body).toContain("See your dispute")
    if (process.env.PICTURES) { const { writeFileSync } = await import("node:fs"); writeFileSync(`${process.env.PICTURES}/dispute.html`, open); writeFileSync(`${process.env.PICTURES}/dispute-order.html`, (await ama.go(order1)).body) }
    await ama.go(`${page}/send`, { do: "accept", dispute, minor: "1000" }); expect(asks.at(-1)).toMatchObject({ do: "act", act: "accept", dispute, amount: 1000 })
    await ama.go(`${page}/send`, { do: "rate", stars: "4", words: "" }); expect(asks.at(-1)).toMatchObject({ do: "rate", part, stars: 4, words: null })
    expect((await ama.go(`${page}/send`, { do: "withdraw", dispute: dispute.replace(/1$/, "9") })).status).toBe(404)
    // Pictures of what is wrong: one goes on with the customer's own email, and comes back for them alone.
    const pic = "pic_00000000-0000-4000-8000-000000000001", jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(2_000_000, 1)]), form2 = (bytes: Buffer, about = dispute) => { const f = new FormData(); f.set("dispute", about); f.set("picture", new File([new Uint8Array(bytes)], "x.jpg")); return f }
    expect(open).toContain(`action="${page}/pictures"`); expect(open).toContain("We delete it 90 days after")
    expect((await ama.upload(`${page}/pictures`, form2(jpeg))).to).toBe(site + page); expect(asks.at(-1)).toEqual({ do: "picture-add", shop: "east", email: "typed@example.test", dispute, data: jpeg.toString("base64") })
    for (const wrong of [Buffer.from("<svg/>"), Buffer.alloc(0), Buffer.concat([jpeg, Buffer.alloc(4_000_000)])]) expect((await ama.upload(`${page}/pictures`, form2(wrong))).to).toContain("error=to_seller_picture")
    expect((await ama.upload(`${page}/pictures`, form2(jpeg, dispute.replace(/1$/, "9")))).status).toBe(404); expect((await ama.upload(`${page}/pictures`, form2(jpeg), "https://evil.test")).status).toBe(403); expect((await browser().upload(`${page}/pictures`, form2(jpeg))).to).toContain("/account/sign-in")
    expect((await ama.go(`${page}/pictures/${pic}`)).status).toBe(404)
    Object.assign(first.disputes[0]!, { pictures: [{ id: pic, side: "customer", at }] }); const plain = desk.state.sellers; desk.state.sellers = (ask) => ask.do === "picture" ? (asks.push(ask), [200, { data: Buffer.from("RIFFpicture").toString("base64") }]) : plain(ask)
    const shown = (await ama.go(page)).body; expect(shown).toContain(`src="${page}/pictures/${pic}"`); expect(shown).toContain("Take away"); if (process.env.PICTURES) { const { writeFileSync } = await import("node:fs"); writeFileSync(`${process.env.PICTURES}/dispute-pictures.html`, shown) }
    expect(await ama.go(`${page}/pictures/${pic}`)).toMatchObject({ status: 200, body: "RIFFpicture" }); expect(asks.at(-1)).toEqual({ do: "picture", shop: "east", email: "typed@example.test", dispute, picture: pic })
    await ama.go(`${page}/send`, { do: "picture-drop", dispute, picture: pic }); expect(asks.at(-1)).toEqual({ do: "picture-drop", shop: "east", email: "typed@example.test", dispute, picture: pic }); expect((await browser().go(`${page}/pictures/${pic}`)).status).toBe(404)
    const answer = desk.state.sellers; desk.state.sellers = (ask) => (ask.do === "order" ? answer(ask) : [409, { error: "Moved" }]); const { to } = await ama.go(`${page}/send`, { do: "withdraw", dispute }); expect(to).toContain("error=to_seller_changed"); expect((await ama.go(to)).body).toContain("Something changed meanwhile")
    // Somebody else, and nobody at all.
    lobby.state.person = lobby.person("Adwoa Test"); const adwoa = browser(), before = asks.length; await signIn(adwoa); expect((await adwoa.go(page)).status).toBe(404); expect((await adwoa.go(`${page}/pictures/${pic}`)).status).toBe(404); expect((await adwoa.upload(`${page}/pictures`, form2(jpeg))).status).toBe(404); expect((await adwoa.go(`${page}/send`, { do: "unrate" })).status).toBe(404); expect(asks).toHaveLength(before)
    expect((await browser().go(`${page}/send`, { do: "unrate" })).to).toContain("/account/sign-in"); expect((await ama.go(`${page}/send`, { do: "unrate" }, "https://evil.test")).status).toBe(403)
    // The order stays readable while the dashboard is away.
    desk.state.sellers = () => [503, {}]; expect((await ama.go(order1)).status).toBe(200); expect((await ama.go(page)).body).toContain("show this right now")
    desk.state.sellers = () => [409, {}]; expect((await ama.go(order1)).body).not.toContain("Sold by")
  } finally { desk.state.sellers = null }
})

it("keeps a guest's basket when they sign in, and empties it for the next person", async () => {
  const b = browser()
  await b.go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "3" })
  await signIn(b)
  expect((await b.go("/shop/gh/en/basket")).body).toContain("Paint")
  // The same person comes back after the short session has run out.
  b.jar.delete("__Secure-sf_east_signin"); await signIn(b)
  expect((await b.go("/shop/gh/en/basket")).body).toContain("Paint")
  lobby.state.person = lobby.person("Esi Test")
  b.jar.delete("__Secure-sf_east_signin"); await signIn(b)
  expect((await b.go("/shop/gh/en/basket")).body).toContain("Your basket is empty")
})

it("lets a guest, and a signed-in person, order while AccessLobby is down", async () => {
  const guest = browser(), known = browser()
  await signIn(known); await wait(1100)
  lobby.state.down = true
  expect((await order(guest)).to).toBe(`${site}/shop/gh/en/order`)
  expect((await order(known)).to).toBe(`${site}/shop/gh/en/order`)
})

it("matches people by their ID, never by email", async () => {
  const first = browser(), person = lobby.state.person
  await signIn(first); await first.go("/shop/gh/en/account/orders")
  lobby.state.person = lobby.person("Other Person", { email: person.email })
  const second = browser()
  await signIn(second)
  expect((await second.go("/shop/gh/en/account/orders")).body).toContain("Another customer account already uses your email address")
  lobby.state.person = lobby.person("New Person", { verified: false })
  const third = browser()
  await signIn(third)
  expect((await third.go("/shop/gh/en/account/orders")).body).toContain("Confirm your email address")
})

it("never says that the email is taken when Medusa refused for another reason", async () => {
  const b = browser()
  await signIn(b); buyers.state.refuse = 401
  try {
    const page = await b.go("/shop/gh/en/account/orders")
    expect(page.body).not.toContain("Another customer account already uses your email address")
    expect(page.body).not.toContain("No orders yet")
    // The order itself goes on without the account.
    expect((await order(b)).to).toBe(`${site}/shop/gh/en/order`)
  } finally { buyers.state.refuse = 0 }
  expect((await b.go("/shop/gh/en/account/orders")).body).not.toContain("Another customer account")
})

it("lets a signed-in customer review what they ordered, once, and nobody else", async () => {
  const b = browser(), form = "/shop/gh/en/products/paint/review", said = { stars: "5", words: "Very good", name: "Ama" }
  const asked = (await b.go(form)).body
  expect(asked).toContain("Sign in, and we find your order"); expect(asked).toContain("returnTo=%2Fshop%2Fgh%2Fen%2Fproducts%2Fpaint%2Freview")
  await signIn(b); await order(b)
  buyers.state.more = { fulfillment_status: "delivered" }
  try {
    expect((await b.go("/shop/gh/en/account/orders/" + (await b.go("/shop/gh/en/account/orders")).body.match(/orders\/(order_\w+)/)![1])).body).toContain(`href="${form}"`)
    await b.go(`${form}/save`, said)
    // The same person in another browser, without that browser's own order.
    const again = browser(); await signIn(again)
    expect((await again.go(form)).body).toContain("Very good")
    await again.go(`${form}/save`, { ...said, stars: "3" })
    expect(desk.state.reviews).toMatchObject([{ shop: "east", stars: 3 }])
    expect(JSON.stringify(desk.state.asks)).not.toContain(lobby.state.person.id); expect(JSON.stringify(desk.state.asks)).not.toContain(lobby.state.person.email)
    lobby.state.person = lobby.person("Esi Other")
    const other = browser(); await signIn(other)
    expect((await other.go(form)).body).toContain("We found no order of this product")
    await other.go(`${form}/save`, said); expect(desk.state.reviews).toHaveLength(1)
    // An order of this person in another shop of the platform is no order here.
    buyers.state.foreign = { id: "order_far", items: [{ product_id: "prod_1" }], metadata: { storefront: "west" }, created_at: "2026-01-01T00:00:00Z", payment_status: "captured", fulfillment_status: "delivered" }
    await other.go("/shop/gh/en/account/orders"); expect((await other.go(form)).body).toContain("We found no order of this product")
  } finally { buyers.state.more = {} }
})

it("saves and removes an address, only the person's own", async () => {
  const b = browser(), page = "/shop/gh/en/account/addresses"
  await signIn(b)
  const { email: _, ...a } = address
  expect((await b.go(`${page}/save`, { ...a, phone: "x" })).to).toBe(`${site}${page}?error=details`)
  expect((await b.go(`${page}/save`, a)).to).toBe(`${site}${page}`)
  const id = (await b.go(page)).body.match(/name="id" value="(\w+)"/)![1]!
  lobby.state.person = lobby.person("Yaw Test")
  const other = browser()
  await signIn(other)
  expect((await other.go(page)).body).not.toContain("1 Test Street")
  expect((await other.go(`${page}/remove`, { id })).to).toContain("error=")
  expect((await b.go(page)).body).toContain("1 Test Street")
  await b.go(`${page}/remove`, { id })
  expect((await b.go(page)).body).not.toContain("1 Test Street")
})

it("changes an address in its place, and only one of this shop's own", async () => {
  const b = browser(), page = "/shop/gh/en/account/addresses", { email: _, ...a } = address
  await signIn(b); await b.go(`${page}/save`, a)
  const id = buyers.state.customers.get(lobby.state.person.id)!.id, held = () => buyers.state.addresses.get(id), [mine] = held()
  const form = (await b.go(`${page}?change=${mine.id}`)).body
  expect(form).toContain("Change this address"); expect(form).toMatch(/name="address_1"[^>]*value="1 Test Street"/)
  expect((await b.go(`${page}/save`, { ...a, id: mine.id, phone: "x" })).to).toBe(`${site}${page}?error=details&change=${mine.id}`)
  expect((await b.go(`${page}/save`, { ...a, id: mine.id, address_1: "2 New Street" })).to).toBe(`${site}${page}`)
  expect(held()).toMatchObject([{ id: mine.id, address_1: "2 New Street", metadata: { storefront: "east" } }])
  buyers.state.addresses.set(id, [...held(), { ...a, id: "addr_west", address_1: "5 West Lane", country_code: "gh", metadata: { storefront: "west" } }])
  expect((await b.go(`${page}?change=addr_west`)).body).not.toContain("West Lane")
  expect((await b.go(`${page}/save`, { ...a, id: "addr_west", address_1: "Mine now" })).to).toContain("error=refused"); expect(held()[1].address_1).toBe("5 West Lane")
})

it("tells Medusa a name that was changed at AccessLobby", async () => {
  const b = browser(), { person } = lobby.state, kept = () => { const c = buyers.state.customers.get(person.id)!; return `${c.first_name} ${c.last_name}` }
  await signIn(b); await b.go("/shop/gh/en/account/orders"); expect(kept()).toBe(person.name)
  lobby.state.person = { ...person, name: "Ama Serwaa Mensah" }
  b.jar.delete("__Secure-sf_east_signin"); await signIn(b)
  expect((await b.go("/shop/gh/en/account/orders")).status).toBe(200); expect(kept()).toBe("Ama Serwaa Mensah")
  expect(buyers.state.customers.get(person.id)).toMatchObject({ first_name: "Ama Serwaa", last_name: "Mensah", email: person.email })
})

it("shows and removes only addresses of this shop, however many the person has", async () => {
  const b = browser(), page = "/shop/gh/en/account/addresses", { email: _, ...a } = address
  await signIn(b); await b.go(`${page}/save`, a)
  const id = buyers.state.customers.get(lobby.state.person.id)!.id, [mine] = buyers.state.addresses.get(id)
  expect(mine.metadata).toEqual({ storefront: "east" })
  // The same person at another brand, more than one answer of Medusa holds, and one from before addresses were marked.
  const others = Array.from({ length: 230 }, (_, i) => ({ ...a, id: `addr_w${i}`, address_1: `${i} West Lane`, country_code: "gh", metadata: { storefront: "west" } }))
  buyers.state.addresses.set(id, [...others, mine, { ...a, id: "addr_old", address_1: "5 Old Road", country_code: "gh", metadata: null }])
  const { body } = await b.go(page)
  expect(body).toContain("1 Test Street"); expect(body).toContain("5 Old Road"); expect(body).not.toContain("West Lane")
  expect((await b.go(`${page}/remove`, { id: "addr_w3" })).to).toContain("error=refused"); expect(buyers.state.addresses.get(id)).toHaveLength(232)
  expect((await b.go(`${page}/remove`, { id: "addr_old" })).to).toBe(`${site}${page}`); expect(buyers.state.addresses.get(id)).toHaveLength(231)
})

it("shows the one business a person chose to share", async () => {
  const b = browser()
  await signIn(b)
  expect((await b.go("/shop/gh/en/account")).body).toContain("http://127.0.0.1:4911/apps/connected/east-shop/organization")
  lobby.state.organization = { id: crypto.randomUUID(), name: "Ama <b>Builders", role: "owner", organizationStatus: "suspended", organizationType: "business", typeStatus: "self_described", businessCategory: null }
  await signIn(b)
  const page = (await b.go("/shop/gh/en/account")).body
  expect(page).toContain("Ama &lt;b&gt;Builders"); expect(page).toContain("suspended in AccessLobby")
})

const asks = { business_name: "Test Builders", contact_name: "Ama Test", phone: "+233 20 000 0000", town: "Accra", region: "Greater Accra", tin: "C0000000000", registration_number: "", what_the_business_does: "Builds houses", what_and_how_much: "Paint, 200 tins a month" }
const formId = (page: string) => page.match(/name="request_id"[^>]*value="([^"]+)"/)![1]!
it("passes a business's request for trade prices to the sales team, with the customer the sign-in proves", async () => {
  const b = browser(), page = "/shop/gh/en/account/trade"
  expect((await b.go(page)).to).toContain("/account/sign-in")
  expect((await b.go(`${page}/send`, asks)).to).toContain("/account/sign-in"); expect(leads).toHaveLength(0)
  await signIn(b)
  expect((await b.go("/shop/gh/en/account")).body).toContain(`href="${page}"`)
  const request_id = formId((await b.go(page)).body)
  const done = await b.go(`${page}/send`, { ...asks, request_id, email: "typed@example.test", medusa_customer_id: "cus_of_somebody_else" })
  expect(leads).toEqual([{ path: "/api/method/cetech_commerce_bridge.trade_requests.receive", key: "token test-only:trade", body: { ...asks, request_id, email: lobby.state.person.email, medusa_customer_id: buyers.state.customers.get(lobby.state.person.id)!.id } }])
  expect((await b.go(done.to)).body).toContain("CRM-LEAD-0007")
  // Without `tradeRequests.keep` the dashboard hears nothing of it.
  expect(desk.state.tradeAsks).toEqual([])
  // The link shows nothing to anybody else, and a made-up one shows nothing at all.
  expect((await b.go(`${page}?sent=CRM-LEAD-0001`)).body).not.toContain("We have your request")
  expect(formId((await b.go(page)).body)).not.toBe(request_id)
})
it("never says a request was sent when it was not, and keeps what was typed for another try", async () => {
  const b = browser(), page = "/shop/gh/en/account/trade"
  await signIn(b)
  const request_id = formId((await b.go(page)).body)
  expect((await b.go(`${page}/send`, { ...asks, request_id, tin: "" })).to).toContain("error=details"); expect(leads).toHaveLength(0)
  for (const wrong of [{ status: 500, answer: {} }, { status: 417, answer: { exc_type: "ValidationError" } }, { status: 403, answer: { exc_type: "PermissionError" } }, { status: 200, answer: { message: { received: false } } }, { status: 200, answer: {} }]) {
    Object.assign(trade, wrong)
    const { to } = await b.go(`${page}/send`, { ...asks, request_id })
    expect(to).toContain("error=not_sent")
    const { body } = await b.go(to)
    expect(body).toContain("was not sent"); expect(body).toContain("Paint, 200 tins a month"); expect(formId(body)).toBe(request_id)
  }
  Object.assign(trade, took)
  expect((await b.go(`${page}/send`, { ...asks, request_id })).to).toContain("sent=")
  expect(new Set(leads.map((l) => l.body.request_id))).toEqual(new Set([request_id]))
  // Somebody else on this device does not see it.
  const other = browser(); lobby.state.person = lobby.person("Other Person"); await signIn(other)
  expect((await other.go(page)).body).not.toContain("Test Builders")
})
it("has no form for trade prices where nobody can pay", async () => {
  const b = browser(); await signIn(b)
  expect((await b.go("/shop/tg/fr/account/trade")).status).toBe(404)
  expect((await b.go("/shop/tg/fr/account")).body).not.toContain("prix professionnels")
})
it("asks nothing of the sales team for an email its owner has not confirmed", async () => {
  lobby.state.person = { ...lobby.person("Not Confirmed"), verified: false }
  const b = browser(), page = "/shop/gh/en/account/trade"; await signIn(b)
  expect((await b.go(page)).body).toContain("Confirm your email address")
  expect((await b.go(`${page}/send`, { ...asks, request_id: crypto.randomUUID() })).to).toBe(site + page)
  expect(leads).toHaveLength(0)
})

const lost = (b: Browser, number: string, phone: string) => b.go("/shop/gh/en/order/find/open", { number, phone })
it("finds a guest's order again by its number and phone, and opens the private link that hides where they live", async () => {
  const guest = browser(); await order(guest)
  const placed = [...back.state.orders.values()].at(-1); buyers.state.of = placed.id
  // The way there: from the help page, and from a link that opens nothing any more.
  for (const from of ["/shop/gh/en/help", `/shop/gh/en/order/${"x".repeat(60)}`]) expect((await browser().go(from)).body, from).toContain('href="/shop/gh/en/order/find"')
  const b = browser(), form = (await b.go("/shop/gh/en/order/find")).body
  expect(form).toContain('name="number"'); expect(form).toContain("noindex")
  const { to } = await lost(b, "#7", "020 000 0000")
  expect(to).toMatch(/^https:\/\/company\.example\.test\/shop\/gh\/en\/order\/[\w-]{40,}$/); expect(to).not.toContain(placed.id)
  const page = (await b.go(to)).body; expect(page).toContain("Order number 41"); expect(page).not.toContain("1 Test Street"); expect(page).not.toContain("000 0000")
  expect(buyers.state.lookups.at(-1)).toMatchObject({ display_id: 7, phone: "020 000 0000" })
  expect((await browser().go("/shop/tg/fr/order/find")).body).toContain("Retrouver votre commande")
})
it("says the same for every order it doesn't find, keeps what was typed in the browser, and asks nothing about half a number", async () => {
  const guest = browser(); await order(guest)
  const placed = [...back.state.orders.values()].at(-1), b = browser(), none = `${site}/shop/gh/en/order/find?error=find_none`; buyers.state.of = placed.id
  expect((await lost(b, "8", "020 000 0000")).to).toBe(none); expect((await lost(b, "7", "020 000 0001")).to).toBe(none)
  const page = (await b.go(none)).body
  expect(page).toContain("We found no order with this number"); expect(page).toContain('value="020 000 0001"'); expect(b.set.join()).not.toContain("0001")
  expect((await browser().go(none)).body).not.toContain("0001")
  // Too old for a private link.
  back.state.orders.set(placed.id, { ...placed, created_at: "2026-01-01T10:00:00Z" }); expect((await lost(b, "7", "020 000 0000")).to).toBe(none)
  const asked = buyers.state.lookups.length
  for (const [number, phone] of [["", "020 000 0000"], ["7a", "020 000 0000"], ["0", "020 000 0000"], ["7", "12"], ["7", "call me please"]] as const) expect((await lost(b, number, phone)).to).toContain("error=find_details")
  expect(buyers.state.lookups).toHaveLength(asked)
  // Another shop that shares the sales channel made it.
  back.state.orders.set(placed.id, placed); const cart = back.state.carts.get(placed.cart.id), { metadata } = cart
  cart.metadata = { storefront: "west" }; expect((await lost(b, "7", "020 000 0000")).to).toBe(none); cart.metadata = metadata
  expect((await lost(b, "7", "020 000 0000")).to).not.toContain("error=")
})
it("stops one visitor who guesses, without waiting for Medusa, and says when Medusa stops or fails", async () => {
  const placed = [...back.state.orders.values()].at(-1), b = browser(); buyers.state.of = placed.id
  const from = async (address: string, phone: string) => { b.headers["x-client-ip"] = address; return (await lost(b, "7", phone)).to }
  // Finding it costs no try, as many phones share one address.
  for (let i = 0; i < 12; i++) expect(await from("203.0.113.7", "020 000 0000")).not.toContain("error=")
  for (let i = 0; i < 10; i++) expect(await from("203.0.113.7", "020 999 9999")).toContain("error=find_none")
  const asked = buyers.state.lookups.length
  expect(await from("203.0.113.7", "020 000 0000")).toContain("error=find_enough"); expect(buyers.state.lookups).toHaveLength(asked)
  expect(await from("203.0.113.8", "020 000 0000")).not.toContain("error=")
  try {
    buyers.state.lookup = 429; const since = Date.now(); expect(await from("203.0.113.8", "020 000 0000")).toContain("error=find_enough"); expect(Date.now() - since).toBeLessThan(900)
    for (const status of [401, 503]) { buyers.state.lookup = status; expect(await from("203.0.113.8", "020 000 0000")).toContain("error=find_later") }
  } finally { buyers.state.lookup = 0 }
})
