// The email about an order, with a pretend Medusa and a pretend mail service.
import { mkdtempSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { sign } from "@/order-email/notice"
import { mailbox } from "./mail.mjs"
import { APP, FRONT, site, startShop, visitor } from "./start"

const KEY = "test-only-notice-key-32-characters", FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>
const marks = mkdtempSync(join(tmpdir(), "order-emails-"))
const start = () => startShop({ record: { orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD", noticeKeyEnv: "NOTICE_KEY" } }, env: { MAIL_PASSWORD: PASSWORD, NOTICE_KEY: KEY, NODE_EXTRA_CA_CERTS: mail.ca, ORDER_EMAIL_MARKS: marks } })
beforeAll(async () => { mail = mailbox(9465, FROM, PASSWORD); shop = await start() })
afterAll(async () => { await shop?.stop(); mail.server.close() })
beforeEach(() => { Object.assign(mail.state, { how: "take", tries: 0, mails: [] }) })

const line = { id: "l1", variant_id: "v", product_id: "p", product_title: "Paint <b>", variant_title: "4L", product_handle: "paint", thumbnail: null, quantity: 2, unit_price: 120, total: 240 }
let last = 0
/** An order as Medusa keeps it. */
function placed(metadata: object = { storefront: "north", locale: "en" }) {
  const id = `order_${++last}`
  shop.back.state.carts.set(`made_${last}`, { id: `made_${last}`, metadata, lines: [], sessions: [] })
  shop.back.state.orders.set(id, { id, display_id: 100 + last, email: "ama@example.test", currency_code: "ghs", total: 290, shipping_total: 50, items: [line], cart: { id: `made_${last}` }, shipping_address: { address_1: "1 Test Street", phone: "+233 20 000 0000", country_code: "gh" }, created_at: new Date().toISOString() })
  return id
}
const notice = (id: string, topic = "order.placed", channel = "sc_north") => JSON.stringify({ id: "event", topic, occurred_at: "now", order: { id, display_id: 1, sales_channel_id: channel } })
function tell(body: string, { key = KEY, time = Math.floor(Date.now() / 1000), port = FRONT, path = "/shop/order-placed", host = "" } = {}) {
  return new Promise<number>((done, fail) => {
    const r = request({ host: "127.0.0.1", port, path, method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body), "x-medusa-timestamp": String(time), "x-medusa-signature": sign(key, String(time), body), ...(host ? { host } : {}) } }, (res) => { res.resume(); done(res.statusCode!) })
    r.on("error", fail); r.end(body)
  })
}
const words = (raw: string) => raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())

it("sends one email for an order, however often Medusa tells", async () => {
  const id = placed()
  expect(await tell(notice(id))).toBe(200); expect(await tell(notice(id))).toBe(200)
  expect(await Promise.all([1, 2, 3].map(() => tell(notice(id))))).toEqual([200, 200, 200])
  expect(mail.state.mails).toHaveLength(1)
  const [{ to, from, raw }] = mail.state.mails as [{ to: string[]; from: string; raw: string }], all = words(raw)
  expect(to).toEqual(["ama@example.test"]); expect(from).toBe(FROM)
  expect(raw).toMatch(/Message-ID: <[0-9a-f]{32}@shop\.test>/); expect(raw).not.toContain(id); expect(raw).toContain("From: North Tools <orders@shop.test>")
  for (const said of [`Order number: ${100 + last}`, "Paint <b>, 4L", "Paint &#60;b&#62;, 4L", "GH₵290.00", "Please keep this email"]) expect(all).toContain(said)
  // The way back to the order, for somebody without an account. The country is the order's own.
  const link = all.match(/Follow your order: (\S+)/)![1]!
  expect(link.startsWith(`${site}/shop/gh/en/order/`)).toBe(true); expect(all).toContain(`href="${link}"`)
  expect((await visitor()(link)).body.replace(/<!-- -->/g, "")).toContain(`Order number ${100 + last}`)
  // What an email need not carry.
  for (const kept of ["1 Test Street", "+233 20 000 0000"]) expect(all).not.toContain(kept)
})

it("asks for two at the same moment and sends one", async () => {
  const id = placed(), answers = await Promise.all([tell(notice(id)), tell(notice(id))])
  expect(answers).toContain(200); expect(mail.state.mails).toHaveLength(1)
})

it("writes in the language of the order", async () => {
  await tell(notice(placed({ storefront: "north", locale: "fr" })))
  expect(words(mail.state.mails[0]!.raw)).toContain("Conservez cet e-mail")
})

it("lets Medusa try again when the email surely did not go out", async () => {
  const id = placed()
  mail.state.how = "busy"; expect(await tell(notice(id))).toBe(503)
  mail.state.how = "take"; expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
  shop.back.state.down = true; const other = placed(); expect(await tell(notice(other))).toBe(503)
  shop.back.state.down = false; expect(await tell(notice(other))).toBe(200); expect(mail.state.mails).toHaveLength(2)
})

it.each(["cut", "silent"])("never sends a second one when it can't know: %s", async (how) => {
  const id = placed(); mail.state.how = how
  expect(await tell(notice(id))).toBe(200)
  mail.state.how = "take"; expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
}, 15_000)

it("gives up on an address that doesn't exist", async () => {
  const id = placed(); mail.state.how = "refuse"
  expect(await tell(notice(id))).toBe(200); mail.state.how = "take"; await tell(notice(id)); expect(mail.state.mails).toHaveLength(0)
})

it("believes only Medusa, and only about this shop's new orders", async () => {
  const id = placed(), now = Math.floor(Date.now() / 1000)
  expect(await tell(notice(id), { key: "somebody else's key, also 32 long" })).toBe(401)
  expect(await tell(notice(id), { time: now - 400 })).toBe(401)
  expect(await tell("{}")).toBe(400); expect(await tell("x".repeat(20_000))).toBe(413)
  expect(await tell(notice(id, "order.canceled"))).toBe(200); expect(await tell(notice(id, "order.placed", "sc_other"))).toBe(200)
  expect(await tell(notice(placed({ storefront: "south" })))).toBe(200)
  // A shop that sends none has no such address, and nothing else takes a message without the shop's own page.
  expect(await tell(notice(id), { port: APP, path: "/order-placed", host: "south.localhost:3100" })).toBe(404)
  expect(await tell(notice(id), { path: "/shop/gh/en/basket/add" })).toBe(403)
  expect(mail.state.mails).toHaveLength(0)
})

/** A whole order, up to the page after paying. */
async function buy() {
  const go = visitor()
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  await go("/shop/gh/en/checkout/save-address", { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  await go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "170" })
  shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  shop.back.state.paid = false
  const [id, order] = [...shop.back.state.orders].at(-1)!
  return { go, id, order }
}
const settled = () => new Promise((r) => setTimeout(r, 700))

it("sends it when the customer comes back from paying, and no second one for a page opened again or for Medusa's notice", async () => {
  const { go, id, order } = await buy()
  await expect.poll(() => mail.state.mails.length).toBe(1)
  expect(shop.back.state.carts.get(order.cart.id).metadata).toEqual({ storefront: "north", locale: "en" })
  const { body } = await go("/shop/gh/en/order")
  expect(body).toContain("We also send your order to"); expect(body).toContain("write down your order number"); expect(body).not.toContain("We do not send an order email yet")
  shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`); shop.back.state.paid = false
  expect(await tell(notice(id))).toBe(200)
  await settled(); expect(mail.state.mails).toHaveLength(1)
})

it("keeps the order when the email can't be sent, and lets Medusa's notice send it", async () => {
  mail.state.how = "busy"; const { go, id } = await buy()
  await expect.poll(() => mail.state.tries).toBe(1); await settled()
  expect((await go("/shop/gh/en/order")).status).toBe(200); expect(mail.state.mails).toHaveLength(0)
  mail.state.how = "take"; expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
})

it("sends none for an old order whose page is opened again", async () => {
  shop.back.state.made = "2026-01-01T00:00:00Z"; await buy(); shop.back.state.made = null
  await settled(); expect(mail.state.tries).toBe(0)
})

it("sends no second one after a restart", async () => {
  const id = placed(), { orders, carts } = shop.back.state
  expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
  await shop.stop(); shop = await start(); Object.assign(shop.back.state, { orders, carts })
  expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
}, 60_000)
