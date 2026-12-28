// The email about an order, with a pretend Medusa and a pretend mail service.
import { mkdtempSync, readdirSync, readFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { sign } from "@/order-email/notice"
import { board, KEY as DESK } from "./board.mjs"
import { mailbox } from "./mail.mjs"
import { APP, FRONT, site, startShop, visitor } from "./start"

const KEY = "test-only-notice-key-32-characters", FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>
const marks = mkdtempSync(join(tmpdir(), "order-emails-"))
const start = (env: Record<string, string> = {}, more: object = { news: true }) => startShop({ record: { signals: { place: { address: "1 Store Road, Accra", map: "https://maps.example.test/store", hours: [{ days: ["mon", "tue", "wed", "thu", "fri", "sat"], from: "07:00", to: "17:30" }] } }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD", noticeKeyEnv: "NOTICE_KEY", ...more } }, env: { MAIL_PASSWORD: PASSWORD, NOTICE_KEY: KEY, NODE_EXTRA_CA_CERTS: mail.ca, ORDER_EMAIL_MARKS: marks, ...env } })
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
  expect(await tell(notice(id, "order.completed"))).toBe(200); expect(await tell(notice(id, "order.placed", "sc_other"))).toBe(200); expect(await tell(notice(id, "order.canceled", "sc_other"))).toBe(200)
  expect(await tell(notice(placed({ storefront: "south" })))).toBe(200)
  // A shop that sends none has no such address, and nothing else takes a message without the shop's own page.
  expect(await tell(notice(id), { port: APP, path: "/order-placed", host: "south.localhost:3100" })).toBe(404)
  expect(await tell(notice(id), { path: "/shop/gh/en/basket/add" })).toBe(403)
  expect(mail.state.mails).toHaveLength(0)
})

/** Goods that staff set aside for somebody who comes for them, as Medusa keeps them, and its notice. */
const PICKUP = { shipping_methods: [{ name: "Pick up at the Seller Ltd store", amount: 0 }] }
const aside = (parcel: object = {}) => ({ id: "ful_1", canceled_at: null, delivered_at: null, metadata: { cetech_ready_to_collect: "pickup-ready:1", cetech_collect_by: "2027-01-08" }, ...parcel })
const ready = (id: string, parcel = "ful_1", channel = "sc_north") => JSON.stringify({ ...JSON.parse(notice(id, "order.ready_to_collect", channel)), ...(parcel ? { fulfillment_id: parcel } : {}) })
/** `packed` of the two pieces, `gone` of them collected. */
const collected = (parcels: object[], metadata?: object, packed = 2, gone = 0) => { const id = placed(metadata); Object.assign(shop.back.state.orders.get(id), PICKUP, { fulfillments: parcels, items: [{ ...line, detail: { fulfilled_quantity: packed, delivered_quantity: gone } }] }); return id }

it("tells a customer once that the order is ready to collect, and until when", async () => {
  const id = collected([aside()])
  expect(await tell(notice(id))).toBe(200)
  expect(await Promise.all([1, 2].map(() => tell(ready(id))))).toContain(200); expect(await tell(ready(id))).toBe(200)
  expect(mail.state.mails).toHaveLength(2)
  const [first, second] = mail.state.mails.map((m) => m.raw) as [string, string], all = words(second), number = (raw: string) => raw.match(/Message-ID: (\S+)/)![1]
  for (const said of ["Your order is ready to collect", `Order number: ${100 + last}`, "Pick up at the Seller Ltd store.", "Come to: 1 Store Road, Accra", "Monday – Saturday: 7:00", "Sunday: ", "Get directions: https://maps.example.test/store", '<a href="https://maps.example.test/store"', "We keep it for you until Friday 8 January.", "2 × Paint <b>, 4L", "Paint &#60;b&#62;, 4L"]) expect(all).toContain(said)
  expect(all).toMatch(/Follow your order: \S+\/shop\/gh\/en\/order\//); expect(number(second)).not.toBe(number(first))
  for (const kept of [id, "ful_1", "GH₵", "1 Test Street", "+233 20 000 0000"]) expect(all).not.toContain(kept)
})
it("tells of each part of an order that is ready in two parts, in the order's language", async () => {
  const id = collected([aside()], { storefront: "north", locale: "fr" }, 1), order = shop.back.state.orders.get(id)
  expect(await tell(ready(id))).toBe(200)
  Object.assign(order, { fulfillments: [aside({ delivered_at: "2026-12-27T09:00:00Z" }), aside({ id: "ful_2", metadata: { cetech_ready_to_collect: "pickup-ready:2" } })], items: [{ ...line, detail: { fulfilled_quantity: 2, delivered_quantity: 1 } }] })
  expect(await tell(ready(id, "ful_2"))).toBe(200); expect(mail.state.mails).toHaveLength(2)
  const [one, two] = mail.state.mails.map((m) => words(m.raw)) as [string, string]
  expect(one).toContain("Une partie de votre commande est prête"); expect(one).toContain("1 × Paint"); expect(one).toContain("jusqu’au vendredi 8 janvier"); expect(one).toContain("Venez ici: 1 Store Road, Accra"); expect(one).toContain("Itinéraire: https://maps.example.test/store"); expect(one).not.toContain("Pick up")
  expect(two).toContain("Votre commande est prête"); expect(two).toContain("1 × Paint"); expect(two).not.toContain("Nous la gardons")
})
it("names no goods when some were packed and nobody called them ready", async () => {
  expect(await tell(ready(collected([aside(), aside({ id: "ful_2", metadata: null })])))).toBe(200)
  const all = words(mail.state.mails[0]!.raw); expect(all).toContain("Part of your order is ready to collect"); expect(all).not.toContain("× Paint")
})
it("doesn't call anybody for goods that were taken back, are gone already, or that nobody said are ready", async () => {
  for (const parcel of [{ canceled_at: "2026-12-26T09:00:00Z" }, { delivered_at: "2026-12-26T09:00:00Z" }, { metadata: null }]) expect(await tell(ready(collected([aside(parcel)])))).toBe(200)
  // Sent to an address, so there is nothing to come for.
  const sent = placed(); Object.assign(shop.back.state.orders.get(sent), { fulfillments: [aside()], shipping_methods: [{ name: "Delivery", amount: 10 }] }); expect(await tell(ready(sent))).toBe(200)
  const id = collected([aside()]); expect(await tell(ready(id, "ful_1", "sc_other"))).toBe(200); expect(await tell(ready(id, ""))).toBe(400); expect(await tell(ready(id), { key: "somebody else's key, also 32 long" })).toBe(401)
  // Medusa's notice may be faster than its own data, so it may ask again.
  expect(await tell(ready(id, "ful_9"))).toBe(503); expect(mail.state.mails).toHaveLength(0)
  expect(await tell(ready(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
})

/** Something that happened to an order after it was placed, as Medusa keeps it and tells of it. */
const later = (more: object, metadata?: object) => { const id = placed(metadata); Object.assign(shop.back.state.orders.get(id), { status: "pending", payment_collections: [{ captured_amount: 290, refunded_amount: 0 }] }, more); return id }
const news = (id: string, topic: string, more: object = {}) => JSON.stringify({ ...JSON.parse(notice(id, topic)), ...more })
const onItsWay = (shipped = 2, parcel: object = {}) => ({ fulfillments: [{ id: "ful_1", canceled_at: null, delivered_at: null, ...parcel }], items: [{ ...line, detail: { fulfilled_quantity: 2, shipped_quantity: shipped, delivered_quantity: 0 } }] })
const lastMail = () => words(mail.state.mails.at(-1)!.raw)

it("tells once when a parcel leaves, with its tracking, and never makes a link of something else", async () => {
  const id = later(onItsWay()), sent = (more: object = {}) => news(id, "order.sent", { fulfillment_id: "ful_1", tracking: [{ number: "A1 <b>", url: "https://courier.example.test/A1?a=1&b=2" }, { number: "B2", url: "javascript:alert(1)" }], ...more })
  expect(await tell(sent({ no_notification: true }))).toBe(200); expect(mail.state.mails).toHaveLength(0)
  expect(await tell(sent())).toBe(200); expect(await tell(sent())).toBe(200); expect(mail.state.mails).toHaveLength(1)
  for (const said of ["Your order is on its way", `Order number: ${100 + last}`, "2 × Paint <b>, 4L", "Tracking: A1 <b> https://courier.example.test/A1?a=1&b=2", "Tracking: B2", 'href="https://courier.example.test/A1?a=1&#38;b=2"', "A1 &#60;b&#62;"]) expect(lastMail()).toContain(said)
  for (const kept of ["javascript", id, "ful_1", "1 Test Street", "+233 20 000 0000", "GH₵"]) expect(lastMail()).not.toContain(kept)
  expect(await tell(news(later(onItsWay(1), { storefront: "north", locale: "fr" }), "order.sent", { fulfillment_id: "ful_1" }))).toBe(200)
  expect(lastMail()).toContain("Une partie de votre commande est en route"); expect(lastMail()).toContain("1 × Paint"); expect(lastMail()).not.toContain("Suivi")
  // Nothing is on its way: it has arrived, was taken back, is picked up, or the order is over. And Medusa may be faster than its own data.
  for (const o of [onItsWay(2, { delivered_at: "2026-12-28T09:00:00Z" }), onItsWay(2, { canceled_at: "2026-12-28T09:00:00Z" }), { ...onItsWay(), ...PICKUP }, { ...onItsWay(), status: "canceled" }]) expect(await tell(news(later(o), "order.sent", { fulfillment_id: "ful_1" }))).toBe(200)
  expect(await tell(news(id, "order.sent", { fulfillment_id: "ful_9" }))).toBe(503); expect(await tell(news(id, "order.sent"))).toBe(200); expect(mail.state.mails).toHaveLength(2)
})
it("says that Mobile Money is confirmed, and nothing for an order that was paid as it was made", async () => {
  const byHand = later({}), paid = (id: string) => news(id, "order.paid", { payment_id: `pay_${id}` })
  shop.back.state.momo.set(byHand, { status: "confirmed", ends: 0, extended: true, account: null })
  expect(await tell(paid(byHand))).toBe(200); expect(await tell(paid(byHand))).toBe(200); expect(await tell(paid(later({})))).toBe(200)
  expect(mail.state.mails).toHaveLength(1); expect(lastMail()).toContain("Your payment is confirmed")
  expect(await tell(paid(later({ payment_collections: [{ captured_amount: 0 }] })))).toBe(503); expect(await tell(paid(later({ status: "canceled" })))).toBe(200); expect(mail.state.mails).toHaveLength(1)
})
it("says that an order is cancelled, and truly what became of the money", async () => {
  const over = (captured: number, refunded: number) => later({ status: "canceled", payment_collections: [{ captured_amount: captured, refunded_amount: refunded }] }), cancelled = async (id: string) => { expect(await tell(news(id, "order.canceled"))).toBe(200); expect(lastMail()).toContain("Your order is cancelled"); return lastMail() }
  expect(await cancelled(over(290, 290))).toContain("Paid back for this order so far: GH₵290.00.")
  expect(await cancelled(over(0, 0))).toContain("You have paid nothing for it.")
  const half = await cancelled(over(290, 90)); expect(half).toContain("so far: GH₵90.00."); expect(half).toContain("not all of it has been paid back yet")
  // Somebody may have sent money that staff couldn't find.
  const byHand = over(0, 0); shop.back.state.momo.set(byHand, { status: "rejected", ends: 0, extended: true, account: null })
  const hand = await cancelled(byHand); expect(hand).toContain("If you sent money, please tell us."); expect(hand).not.toContain("You have paid nothing")
  expect(await tell(news(later({}), "order.canceled"))).toBe(503); expect(mail.state.mails).toHaveLength(4)
})
it("says what was paid back, once for each time", async () => {
  const id = later({ payment_collections: [{ captured_amount: 290, refunded_amount: 40 }] }), back = (refund: string) => news(id, "order.refunded", { refund_id: refund })
  expect(await tell(back("ref_1"))).toBe(200); expect(await tell(back("ref_1"))).toBe(200); expect(mail.state.mails).toHaveLength(1); expect(lastMail()).toContain("GH₵40.00")
  Object.assign(shop.back.state.orders.get(id), { payment_collections: [{ captured_amount: 290, refunded_amount: 90 }] })
  expect(await tell(back("ref_2"))).toBe(200); expect(mail.state.mails).toHaveLength(2); expect(lastMail()).toContain("GH₵90.00")
  expect(await tell(news(later({}), "order.refunded", { refund_id: "ref_3" }))).toBe(503); expect(mail.state.mails).toHaveLength(2)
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

it("tells nothing of what happened later in a shop that didn't ask for it", async () => {
  const { orders, carts } = shop.back.state, id = later(onItsWay()); await shop.stop(); shop = await start({}, {}); Object.assign(shop.back.state, { orders, carts })
  for (const topic of ["order.sent", "order.paid", "order.canceled", "order.refunded"]) expect(await tell(news(id, topic, { fulfillment_id: "ful_1", payment_id: "pay_1", refund_id: "ref_1" }))).toBe(200)
  expect(mail.state.mails).toHaveLength(0); expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
  await shop.stop(); shop = await start(); Object.assign(shop.back.state, { orders, carts })
}, 60_000)

it("sends no second one after a restart", async () => {
  const id = placed(), { orders, carts } = shop.back.state
  expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
  await shop.stop(); shop = await start(); Object.assign(shop.back.state, { orders, carts })
  expect(await tell(notice(id))).toBe(200); expect(mail.state.mails).toHaveLength(1)
}, 60_000)

it("hands the emails to the back end when its own setting says so, the same as it sent them, and never sends one itself", async () => {
  const desk = board(4970), again = async (env: Record<string, string>) => { const { orders, carts } = shop.back.state; await shop.stop(); shop = await start(env); Object.assign(shop.back.state, { orders, carts }) }
  const there = { SETTINGS_URL: "http://127.0.0.1:4970", SETTINGS_KEY: DESK }, on = { ...there, ORDER_EMAILS_BY_BACKEND: "south, north" }, given = () => [...desk.state.mails.values()], lock = (x: string) => x.replace(/\/order\/[\w-]+/g, "/order/LINK")
  try {
    // Without the setting, or with another shop's name in it, nothing goes there.
    await again({ ...there, ORDER_EMAILS_BY_BACKEND: "south" }); const id = placed(), parcel = collected([aside()]); expect(await tell(notice(id))).toBe(200); expect(await tell(ready(parcel))).toBe(200)
    expect(mail.state.mails).toHaveLength(2); expect(given()).toEqual([])
    // A line that begins with a point travels with two.
    const sent = mail.state.mails.map((m) => lock(words(m.raw.replace(/^\.\./gm, "."))).replace(/\r\n/g, "\n"))

    // The same two orders, for a shop that remembers nothing.
    const clean = mkdtempSync(join(tmpdir(), "order-emails-")); await again({ ...on, ORDER_EMAIL_MARKS: clean }); mail.state.mails = []
    expect(await tell(notice(id))).toBe(200); expect(await tell(notice(id))).toBe(200); expect(await tell(ready(parcel))).toBe(200)
    expect(given().map(({ key, shop, address }) => ({ key, shop, address }))).toEqual([{ key: id, shop: "north", address: "ama@example.test" }, { key: `${parcel}|ready|ful_1`, shop: "north", address: "ama@example.test" }])
    given().forEach((m, i) => { expect(Object.keys(m).sort()).toEqual(["address", "html", "key", "shop", "since", "subject", "text"]); expect(sent[i]).toContain(lock(m.text)); expect(sent[i]).toContain(lock(m.html)) })

    // Refused, away, or without an answer: Medusa is told to ask again, and the shop's own mail service hears nothing.
    const other = placed(); desk.state.noMails = 409; expect(await tell(notice(other))).toBe(503); expect(shop.log()).toContain("Not handed over: 409, No sender")
    desk.state.noMails = 0; desk.state.down = true; expect(await tell(notice(other))).toBe(503)
    desk.state.down = false; desk.state.deaf = true; expect(await tell(notice(other))).toBe(503); expect(desk.state.mails.size).toBe(3)
    desk.state.deaf = false; expect(await tell(notice(other))).toBe(200); expect(desk.state.mails.size).toBe(3)
    // Given over without an answer, and then the setting goes back: the back end may have it, so the shop doesn't send it. One that was refused it does.
    const lost = placed(), refused = placed(); desk.state.deaf = true; expect(await tell(notice(lost))).toBe(503); desk.state.deaf = false; desk.state.noMails = 409; expect(await tell(notice(refused))).toBe(503); desk.state.noMails = 0
    // Coming back from paying takes the same way.
    await buy(); await expect.poll(() => desk.state.mails.size).toBe(5); expect(mail.state.tries).toBe(2)
    expect(shop.log()).not.toMatch(/ama@|1 Test Street|gh\/en\/order\//)
    await again({ ...there, ORDER_EMAIL_MARKS: clean }); for (const x of [id, other, lost]) expect(await tell(notice(x))).toBe(200); expect(mail.state.mails).toEqual([]); expect(await tell(notice(refused))).toBe(200); expect(mail.state.mails).toHaveLength(1)
    // On, but nobody said where the dashboard is.
    await again({ ORDER_EMAILS_BY_BACKEND: "north", ORDER_EMAIL_MARKS: clean }); expect(await tell(notice(placed()))).toBe(503); expect(mail.state.mails).toHaveLength(1)
  } finally { desk.server.close() }
}, 90_000)

it("asks again by itself for an email that it couldn't hand over, also after a restart, and hands it over once", async () => {
  const desk = board(4970), folder = mkdtempSync(join(tmpdir(), "order-emails-")), env = { SETTINGS_URL: "http://127.0.0.1:4970", SETTINGS_KEY: DESK, ORDER_EMAILS_BY_BACKEND: "north", ORDER_EMAIL_MARKS: folder, ORDER_EMAILS_AGAIN_SECONDS: "1" }
  const again = async () => { const { orders, carts } = shop.back.state; await shop.stop(); shop = await start(env); Object.assign(shop.back.state, { orders, carts }) }, owed = () => readdirSync(folder).filter((x) => x.endsWith(".owed")), keys = () => [...desk.state.mails.values()].map((m) => m.key).sort()
  try {
    await again(); desk.state.down = true
    const id = placed(), parcel = collected([aside()]), gone = later(onItsWay()), before = new Date().toISOString(); expect(await tell(notice(id))).toBe(503); expect(await tell(ready(parcel))).toBe(503); expect(await tell(news(gone, "order.sent", { fulfillment_id: "ful_1", tracking: [{ number: "A1", url: null }] }))).toBe(503); await buy(); await expect.poll(() => owed().length).toBe(4)
    // Nothing of the customer stands there.
    for (const x of owed()) expect(Object.keys(JSON.parse(readFileSync(join(folder, x), "utf8"))).filter((k) => !["shop", "id", "parcel", "news", "from", "at"].includes(k))).toEqual([])
    // Nobody tells the shop again from here on. It goes down, comes back, and the back end after it.
    await again(); await expect.poll(() => shop.log().match(/Not handed over: 500/g)?.length ?? 0, { timeout: 10_000 }).toBeGreaterThan(1); expect(owed()).toHaveLength(4); expect(keys()).toEqual([])
    desk.state.down = false; await expect.poll(owed, { timeout: 10_000 }).toEqual([]); expect(keys()).toHaveLength(4); expect(keys()).toEqual(expect.arrayContaining([id, `${parcel}|ready|ful_1`, `${gone}|sent|ful_1`])); expect([...desk.state.mails.values()].find((m) => m.key.endsWith("|sent|ful_1")).text).toContain("Tracking: A1")
    // When it was due, not when it went: the back end's twelve hours begin there.
    const one = [...desk.state.mails.values()].find((m) => m.key === id); expect(Math.abs(Date.parse(one.since) - Date.parse(before))).toBeLessThan(2000)
    await settled(); await new Promise((r) => setTimeout(r, 2500)); expect(keys()).toHaveLength(4); expect(mail.state.tries).toBe(0); expect(shop.log()).not.toMatch(/ama@|1 Test Street/)
  } finally { desk.server.close() }
}, 90_000)
