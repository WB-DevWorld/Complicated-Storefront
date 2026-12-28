// A signed-in customer's order, address and order list on CETECH Medusa's real code, with a pretend
// AccessLobby. tests/real/medusa.sh makes the shop's key and gives Medusa the public half.
import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { accessLobby } from "../web/accesslobby.mjs"
import { edge } from "../web/edge.mjs"
import { mailbox } from "../web/mail.mjs"
import { aPhone, admin, seed } from "./seed.mjs"

const APP = 3130, FRONT = 4030, LOBBY = 4930, site = "https://company.localhost:4030", page = "/shop/gh/en"
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", mail = mailbox(9466, FROM, PASSWORD)
const url = process.env.MEDUSA_URL ?? "http://localhost:9000"
const dir = mkdtempSync(join(tmpdir(), "real-account-")), records = join(dir, "shops.json")
let app: ChildProcess, front: ReturnType<typeof edge>, lobby: Awaited<ReturnType<typeof accessLobby>>, call: Awaited<ReturnType<typeof admin>>

beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  lobby = await accessLobby(LOBBY, "east-shop")
  front = edge({ port: FRONT, to: APP, host: `east-host.localhost:${APP}`, path: "/shop", key: "test-only-edge-key" })
  const [shop] = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))
  const east = { ...shop, publicOrigin: site, hosts: [`east-host.localhost:${APP}`], signIn: { ...shop.signIn, issuer: `http://127.0.0.1:${LOBBY}/realms/one`, api: `http://127.0.0.1:${LOBBY}` },
    keepOrders: true, findOrders: true, buyAgain: true, returnRequests: true, quoteRequests: true, buyerDetails: true, brand: { ...shop.brand, email: "help@shop.test" }, orderEmails: { host: "localhost", port: 9466, from: FROM, passwordEnv: "MAIL_PASSWORD" },
    payments: [{ provider: "pp_system_default", label: { en: "Test", fr: "Test" } }, { provider: "pp_momo_momo", label: { en: "Send it yourself", fr: "Envoyer soi-même" } }] }
  // Beside it a second shop, with rules for customers of other shops.
  writeFileSync(records, JSON.stringify([east, { ...east, id: "open", publicPath: "/shop/open", access: { sharedSignIn: true } }]))
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: records, MEDUSA_URL: url,
    EAST_KEY: process.env.MEDUSA_KEY!, EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca, EAST_CUSTOMER_KEY: readFileSync(process.env.SHOP_KEY_FILE ?? "/tmp/shop-key.pem", "utf8") } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
}, 60_000)
afterAll(() => { app?.kill(); front?.close(); lobby?.server.close(); mail.server.close(); rmSync(dir, { recursive: true }) })

function browser() {
  const jar = new Map<string, string>()
  return async (path: string, form?: Record<string, string> | FormData) => {
    const to = new URL(path, site)
    const r = await fetch(`http://127.0.0.1:${FRONT}${to.pathname}${to.search}`, { redirect: "manual", method: form ? "POST" : "GET", body: form instanceof FormData ? form : form && new URLSearchParams(form), headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(form ? { origin: site } : {}) } })
    for (const c of r.headers.getSetCookie()) { const [pair = ""] = c.split(";"), cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
    return { status: r.status, to: r.headers.get("location") ?? "", body: (await r.text()).replaceAll("<!-- -->", "") }
  }
}
type Go = ReturnType<typeof browser>
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
const mark = `${Date.now()}${Math.floor(Math.random() * 1e6)}`
const someone = (name: string) => lobby.person(name, { email: `${name.split(" ")[0]!.toLowerCase()}${mark}@example.test` })
async function signIn(go: Go, person: ReturnType<typeof someone>, returnTo = `${page}/account`) {
  lobby.state.person = person
  return go(lobby.approve((await go(`/shop/account/sign-in?returnTo=${encodeURIComponent(returnTo)}`)).to))
}
const typed = `typed${mark}@example.test`
const address = { first_name: "Ama", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
async function toPay(go: Go, more: Record<string, string> = {}) {
  await go(`${page}/basket/add`, { variant: field((await go(`${page}/products/emulsion-paint`)).body, "variant"), handle: "emulsion-paint", quantity: "1" })
  await go(`${page}/checkout/save-address`, { email: typed, ...address, ...more })
  await go(`${page}/checkout/save-delivery`, { option: field((await go(`${page}/checkout/delivery`)).body, "option") })
}
const pay = async (go: Go) => go(`${page}/checkout/start`, { provider: "pp_system_default", total: field((await go(`${page}/checkout/pay`)).body, "total") })
const orders = async (go: Go) => [...new Set([...(await go(`${page}/account/orders`)).body.matchAll(/account\/orders\/(order_\w+)/g)].map((m) => m[1]!))]

it("puts a signed-in customer's order in their account, and nobody else's", async () => {
  const ama = browser()
  await signIn(ama, someone("Ama Test"))
  expect(await orders(ama)).toEqual([])
  await toPay(ama, { keep: "1" })
  expect((await pay(ama)).to).toBe(`${site}${page}/order`)
  const [id, ...more] = await orders(ama)
  expect(id).toBeTruthy(); expect(more).toEqual([])
  // The email typed at checkout stays on the order, and the address was kept in the account.
  expect((await call(`/admin/orders/${id}?fields=email`)).order.email).toBe(typed)
  expect((await ama(`${page}/account/addresses`)).body).toContain("1 Test Street")
  const kofi = browser()
  await signIn(kofi, someone("Kofi Test"))
  expect(await orders(kofi)).toEqual([])
  expect((await kofi(`${page}/account/orders/${id}`)).status).toBe(404)
  expect((await kofi(`${page}/account/addresses`)).body).not.toContain("1 Test Street")
  // Their own order goes in the basket again, or back to the shop when staff agree.
  const here = `${page}/account/orders/${id}`, mine = (await ama(here)).body, item = (await ama(`${here}/return`)).body.match(/name="(r\.[^"]+)"/)![1]!, ask = { [item]: "1", reason: "mind", note: "" }
  expect(mine).toMatch(/name="q\.variant_\w+"/)
  expect((await kofi(`${here}/return/send`, ask)).to).not.toContain("sent=")
  expect((await ama((await ama(`${here}/return/send`, ask)).to)).body).toContain("We have your request")
  const told = mail.state.mails.filter((m) => m.to.includes("help@shop.test")); expect(told).toHaveLength(1); expect(told[0]!.raw).toContain(`Reply-To: ${typed}`)
}, 60_000)

it("keeps each brand's saved addresses to itself, and reads them all", async () => {
  const go = browser(), person = someone("Adwoa Test"), at = `${page}/account/addresses`
  await signIn(go, person); await go(`${at}/save`, address)
  const [customer] = (await call(`/admin/customers?email=${encodeURIComponent(person.email)}`)).customers
  const add = (address_1: string, metadata?: object) => call(`/admin/customers/${customer.id}/addresses`, "POST", { ...address, address_1, country_code: "gh", ...(metadata ? { metadata } : {}) })
  for (let i = 0; i < 101; i++) await add(`${i} West Lane`, { storefront: "west" })
  await add("5 Old Road")
  const { addresses } = await call(`/admin/customers/${customer.id}/addresses?limit=200&fields=id,address_1,metadata`), named = (street: string) => addresses.find((a: { address_1: string }) => a.address_1 === street)
  expect(named("1 Test Street").metadata).toEqual({ storefront: "east" })
  const { body } = await go(at)
  expect(body).toContain("1 Test Street"); expect(body).toContain("5 Old Road"); expect(body).not.toContain("West Lane")
  expect((await go(`${at}/remove`, { id: named("3 West Lane").id })).to).toContain("error=")
  expect((await call(`/admin/customers/${customer.id}/addresses?limit=200&fields=id`)).addresses).toHaveLength(103)
  // Changed in its place, and still this shop's own.
  const mine = named("1 Test Street").id
  expect((await go(`${at}/save`, { ...address, id: mine, address_1: "2 New Street" })).to).not.toContain("error=")
  expect((await call(`/admin/customers/${customer.id}/addresses?limit=200&fields=id,address_1,metadata`)).addresses.find((a: { id: string }) => a.id === mine)).toMatchObject({ address_1: "2 New Street", metadata: { storefront: "east" } })
  // A name changed at AccessLobby, at the next sign-in.
  await signIn(go, { ...person, name: "Adwoa Serwaa Mensah" }); await go(at)
  expect((await call(`/admin/customers/${customer.id}`)).customer).toMatchObject({ first_name: "Adwoa Serwaa", last_name: "Mensah", email: person.email })
  await go(`${at}/remove`, { id: named("5 Old Road").id }); expect((await go(at)).body).not.toContain("5 Old Road")
}, 120_000)

it("keeps the order of somebody who signs in only before paying", async () => {
  const go = browser()
  await toPay(go)
  await signIn(go, someone("Esi Test"), `${page}/checkout/pay`)
  expect((await pay(go)).to).toBe(`${site}${page}/order`)
  const [id] = await orders(go)
  expect((await call(`/admin/orders/${id}?fields=email`)).order.email).toBe(typed)
}, 60_000)

it("gives an approved business customer their own prices, nobody else, and only while approved", async () => {
  const ama = browser(), kofi = browser(), guest = browser(), shopper = someone("Akua Trade"), at = `${page}/products/angle-grinder`
  await signIn(ama, shopper); await signIn(kofi, someone("Yaw Retail"))
  await ama(`${page}/account/orders`); await kofi(`${page}/account/orders`) // Their customer records are made here.
  const [customer] = (await call(`/admin/customers?email=${encodeURIComponent(shopper.email)}`)).customers
  const variant = field((await guest(at)).body, "variant")
  const { customer_group: group } = await call("/admin/customer-groups", "POST", { name: `Trade ${mark}` })
  const { price_list: list } = await call("/admin/price-lists", "POST", { title: `Trade ${mark}`, description: "Test", type: "override", status: "active", rules: { "customer.groups.id": [group.id] },
    prices: [{ variant_id: variant, currency_code: "ghs", amount: 390 }, { variant_id: variant, currency_code: "ghs", amount: 370, min_quantity: 5 }] })
  try {
    await call(`/admin/customer-groups/${group.id}/customers`, "POST", { add: [customer.id] })
    const hers = (await ama(at)).body
    expect(hers).toContain("GH₵390.00"); expect(hers).toContain("Your business price")
    // Her own price for five is there, the public steps are not hers, and what search engines read stays the public price.
    expect(hers).toContain("GH₵370.00")
    expect(hers).not.toContain("GH₵420.00"); expect(hers).toMatch(/"price":450/); expect(hers).not.toMatch(/"price":390/)
    expect((await ama(`${page}/search?q=grinder`)).body).toContain("GH₵390.00")
    // A request for a price for many: staff see her own price for that many and that the sign-in knows the address, and nobody else gets either.
    const ask = `${page}/quote?p=${variant.replace("variant_", "")}.500`, form = { [`q.${variant}`]: "500", name: "Akua", business: "Akua Ltd", tin: "", phone: "+233 20 000 0000", town: "Tema", note: "" }
    expect((await ama(ask)).body).toContain("GH₵370.00"); expect((await kofi(ask)).body).not.toContain("GH₵370.00")
    expect((await ama((await ama(`${page}/quote/send`, { ...form, email: shopper.email })).to)).body).toContain("We have your request")
    expect((await guest(`${page}/quote/send`, { ...form, email: `guest${mark}@example.test` })).to).toContain("sent=")
    const [hersTold, guestTold] = mail.state.mails.filter((m) => m.raw.includes("asks for a price")).map((m) => m.raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString()))
    expect(hersTold).toContain("has a business price. For this many, each: GH₵370.00"); expect(hersTold).toContain("the email address is confirmed"); expect(hersTold).toContain("500 × ")
    expect(guestTold).toContain("for this many, each: GH₵420.00"); expect(guestTold).toContain("Nobody has checked")
    // Asked right after her, so an answer kept from her visit would show here.
    for (const other of [kofi, guest]) for (const path of [at, `${page}/search?q=grinder`, page]) {
      const { body } = await other(path)
      expect(body, path).not.toMatch(/GH₵3[79]0\.00/); expect(body, path).not.toContain("Your business price")
      if (path !== page) expect(body, path).toContain("GH₵450.00")
    }
    await ama(`${page}/basket/add`, { variant, handle: "angle-grinder", quantity: "5" })
    expect((await ama(`${page}/basket`)).body).toContain("GH₵1,850.00")
    await ama(`${page}/checkout/save-address`, { email: typed, ...address, business: "Akua Ltd", tin: "C0001234567" })
    await ama(`${page}/checkout/save-delivery`, { option: field((await ama(`${page}/checkout/delivery`)).body, "option") })
    const before = Number(field((await ama(`${page}/checkout/pay`)).body, "total"))
    // A long list goes in all at once, at her prices too.
    const again = browser(); await signIn(again, shopper)
    const ids = (await Promise.all(["emulsion-paint", "work-gloves", "wall-plug"].map((h) => call(`/admin/products?handle=${h}&fields=variants.id`)))).flatMap((r) => r.products[0].variants.map((v: { id: string }) => v.id)).slice(0, 5)
    expect((await again(`${page}/basket/add`, { [`q.${variant}`]: "5", ...Object.fromEntries(ids.map((id: string) => [`q.${id}`, "1"])) })).to).toBe(`${site}${page}/basket`)
    expect((await again(`${page}/basket`)).body).toContain("GH₵1,850.00")
    // Not approved any more: the old basket doesn't keep the price, and she sees the new total before paying.
    await call(`/admin/customer-groups/${group.id}/customers`, "POST", { remove: [customer.id] })
    expect((await ama(at)).body).toContain("GH₵450.00")
    expect((await pay(ama)).to).toBe(`${site}${page}/checkout/pay?error=total`)
    expect(Number(field((await ama(`${page}/checkout/pay`)).body, "total"))).toBe(before + 5 * (420 - 370))
    expect((await pay(ama)).to).toBe(`${site}${page}/order`)
    // The business for the invoice is on the order itself, where the Commerce Bridge reads it. Medusa kept the other notes.
    expect((await ama(`${page}/order`)).body.replaceAll("<!-- -->", "")).toContain("Akua Ltd (TIN C0001234567)")
    const [made] = await orders(ama)
    expect((await call(`/admin/orders/${made}?fields=metadata`)).order.metadata).toMatchObject({ storefront: "east", locale: "en", cetech_buyer: { business_name: "Akua Ltd", tin: "C0001234567" } })
  } finally {
    await call(`/admin/price-lists/${list.id}`, "DELETE"); await call(`/admin/customer-groups/${group.id}`, "DELETE")
  }
}, 60_000)

it("keeps a customer's place in each shop on Medusa's own record, and nothing else there changes", async () => {
  const go = browser(), person = someone("Abena Test"), at = "/shop/open/gh/en/account"
  await signIn(go, person); await go(`${page}/account/orders`) // A customer of the first shop, which has no rules.
  const customer = async () => (await call(`/admin/customers?email=${encodeURIComponent(person.email)}&fields=id,metadata`)).customers[0]
  await call(`/admin/customers/${(await customer()).id}`, "POST", { metadata: { of_another_system: "stays" } })
  await go(lobby.approve((await go(`/shop/open/account/sign-in?returnTo=${encodeURIComponent(at)}`)).to))
  expect((await go(`${at}/orders`)).body).toContain("Use my account here")
  expect((await customer()).metadata).toEqual({ of_another_system: "stays" })
  await go(`${at}/join`, {}); expect((await go(`${at}/orders`)).body).toContain("No orders yet")
  expect((await customer()).metadata).toMatchObject({ of_another_system: "stays", shop_open: { how: "shared" } })
  await go(`${at}/leave`, {}); expect((await go(`${at}/orders`)).body).toContain("Use my account here")
  expect((await customer()).metadata.shop_open.left).toBeTruthy()
  expect((await go(`${page}/account/orders`)).body).toContain("No orders yet")
}, 60_000)

it("says in the account that an order paid by hand waits for its money, and leads to where it is paid", async () => {
  const go = browser(), other = browser()
  await signIn(go, someone("Efua Test")); await signIn(other, someone("Kojo Test"))
  await toPay(go)
  expect((await go(`${page}/checkout/start`, { provider: "pp_momo_momo", total: field((await go(`${page}/checkout/pay`)).body, "total") })).to).toBe(`${site}${page}/order`)
  const [id, ...more] = await orders(go), mine = async () => (await go(`${page}/account/orders/${id}`)).body; expect(more).toEqual([])
  const list = (await go(`${page}/account/orders`)).body, first = await mine(), pay = first.match(/href="([^"]+\/order\/[\w-]+\/pay)"/)![1]!
  expect(list).not.toMatch(/>Paid</); expect(first).toContain("Not confirmed yet"); expect(first).not.toContain("/return")
  expect((await go(pay)).body).toContain("Now send the money"); expect((await other(`${page}/account/orders/${id}`)).status).toBe(404)
  // Staff take the money: the account says paid, and doesn't ask for money any more.
  const { momo_payments: all } = await call("/admin/momo"), form = new FormData(); form.set("transaction_id", `A${mark}`); form.set("screenshot", new File([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")], "a.png", { type: "image/png" }))
  await go(`${pay}/sent`, form)
  expect((await go(pay)).body).toContain("We are checking your payment")
  await call(`/admin/momo/${all.find((p: { order_id: string }) => p.order_id === id).id}/confirm`, "POST", {})
  const last = await mine(); expect(last).toContain("Payment: </span>Paid<"); expect(last).not.toContain("Not confirmed yet"); expect(last).not.toContain(pay)
}, 60_000)

it("finds a guest's order by its number and phone, and puts it in the account they make later, once", async () => {
  const guest = browser(), own = aPhone(), about = `later${mark}@example.test`
  await toPay(guest, { phone: own, email: about }); expect((await pay(guest)).to).toBe(`${site}${page}/order`)
  const number = (await guest(`${page}/order`)).body.match(/Order number: <strong>(\d+)</)![1]!, find = (go: Go, no: string, phone: string) => go(`${page}/order/find/open`, { number: no, phone }), none = `${site}${page}/order/find?error=find_none`
  // Another device, with the number written another way.
  const other = browser(), found = (await find(other, number, own.replace(/^\+233 ?/, "0"))).to
  expect(found).toMatch(/\/order\/[\w-]{40,}$/)
  const link = found.split("/").at(-1)!, open = (await other(found)).body; expect(open).toContain(`Order number ${number}`); expect(open).not.toContain("1 Test Street")
  expect((await find(other, number, aPhone())).to).toBe(none); expect((await find(other, "99999999", own)).to).toBe(none)
  // Somebody else with the link gets nothing. The buyer does, with the confirmed email and the phone number.
  const keep = (go: Go, phone: string) => go(`${page}/order/keep`, { link, phone })
  const stranger = browser(); await signIn(stranger, someone("Yaw Stranger")); expect((await keep(stranger, own)).to).toContain("keep=no")
  await signIn(other, lobby.person("Ama Later", { email: about })); expect(await orders(other)).toEqual([])
  const kept = (await keep(other, own)).to, id = kept.split("/").at(-1)!; expect(kept).toMatch(/\/account\/orders\/order_\w+$/)
  expect(await orders(other)).toEqual([id]); expect((await call(`/admin/orders/${id}?fields=email`)).order.email).toBe(about)
  // It is theirs now, also for the browser that made it.
  await signIn(guest, someone("Mawuli Shared")); expect((await keep(guest, own)).to).toContain("keep=no"); expect(await orders(guest)).toEqual([])
  // The fifth wrong try stops the order's number for an hour, for the right phone too.
  for (let i = 0; i < 4; i++) await find(browser(), number, aPhone())
  expect((await find(browser(), number, own)).to).toContain("error=find_enough")
}, 90_000)

it("takes an order the browser has just made with one press, and no more than the shop's own channel allows", async () => {
  const go = browser(), person = someone("Akosua Now")
  await toPay(go, { email: person.email }); await pay(go)
  const link = (await go(`${page}/order`)).body.match(/order\/([\w-]{40,})"/)![1]!
  await signIn(go, person, `${page}/order/${link}`); expect((await go(`${page}/order/${link}`)).body).not.toContain('name="phone"')
  const { to } = await go(`${page}/order/keep`, { link }); expect(to).toMatch(/account\/orders\/order_/)
  expect(await orders(go)).toEqual([to.split("/").at(-1)])
}, 60_000)
