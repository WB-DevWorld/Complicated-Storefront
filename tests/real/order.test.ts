// Whole orders through CETECH Medusa's real code. Only Paystack is pretend. Start Medusa with tests/real/medusa.sh first.
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, expect, it, onTestFinished } from "vitest"
import { judge } from "@/auth/bought"
import type { Bought } from "@/lib/medusa"
import { mailbox } from "../web/mail.mjs"
import { site, startShop, visitor } from "../web/start"
import { paystack } from "./paystack.mjs"
import { aPhone, admin, seed } from "./seed.mjs"

const url = process.env.MEDUSA_URL ?? "http://localhost:9000"
let shop: Awaited<ReturnType<typeof startShop>>, call: Awaited<ReturnType<typeof admin>>
/** Medusa's signed notices to this shop (CETECH_ORDER_WEBHOOK_URL, with every topic in CETECH_ORDER_WEBHOOK_TOPICS). */
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", DESK = "help@shop.test", mail = mailbox(9465, FROM, PASSWORD)
const mailsTo = (email: string) => mail.state.mails.filter((m) => m.to.includes(email))
/** The same emails, readable. */
const toldTo = (email: string) => mailsTo(email).map((m) => words(m.raw.replace(/=\r?\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())))
const MOMO = "pp_momo_momo"
const bank = paystack(9922, url, process.env.PAYSTACK_SECRET_KEY ?? "sk_test_ci_never_charges")

let channelId = ""
beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  // The shop's own part, with this Medusa's sales channel.
  const { sales_channels: [channel] } = await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)
  channelId = channel.id
  const [north] = JSON.parse(readFileSync("config/test.json", "utf8"))
  shop = await startShop({
    real: { url, key: process.env.MEDUSA_KEY! },
    record: { payments: [...north.payments, { provider: MOMO, label: { en: "Send it yourself", fr: "Envoyer soi-même" } }], medusa: { ...north.medusa, salesChannelId: channel.id }, discountCodes: true, delivery: { riderRegions: ["Greater Accra"], mixedBy: "cb" }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD", noticeKeyEnv: "NOTICE_KEY", news: true }, shareBasket: true, buyAgain: true, returnRequests: true, campaigns: { days: 30 }, referrals: { days: 30 }, brand: { ...north.brand, email: DESK } },
    env: { MAIL_PASSWORD: PASSWORD, NOTICE_KEY: process.env.CETECH_ORDER_WEBHOOK_SECRET!, NODE_EXTRA_CA_CERTS: mail.ca },
  })
}, 60_000)
afterAll(() => { shop?.stop(); bank.server.close(); mail.server.close() })

type Go = ReturnType<typeof visitor>
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
const page = "/shop/gh/en"
async function add(go: Go, handle: string, quantity: number) {
  const { body } = await go(`${page}/products/${handle}`)
  return go(`${page}/basket/add`, { variant: field(body, "variant"), handle, quantity: String(quantity) })
}
async function toPay(go: Go, email: string, station?: string) {
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  const { body } = await go(`${page}/checkout/delivery`)
  expect(body).not.toContain("Delivered to your address")
  const words = station ? "by bus" : "Pick up"
  const option = body.split('name="option"').slice(1).find((part) => part.includes(words))?.match(/value="([^"]+)"/)?.[1] ?? ""
  await go(`${page}/checkout/save-delivery`, { option, ...(station ? { station } : {}) })
}
async function pay(go: Go) {
  const total = field((await go(`${page}/checkout/pay`)).body, "total")
  const { to } = await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })
  return { total, to: to!, reference: to!.split("/").pop()! }
}
type Order = { id: string; total: number; metadata?: Record<string, unknown>; shipping_address?: { address_1: string; address_2: string }; items: { quantity: number; unit_price: number }[] }
const ordersOf = async (email: string) => (await call(`/admin/orders?q=${encodeURIComponent(email)}&fields=id,total,metadata,*items,*shipping_address`)).orders as Order[]
const someone = () => `ama${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`

it("prices by quantity, and lists by category, brand and search", async () => {
  const { body } = await visitor()(`${page}/products/emulsion-paint`)
  for (const price of ["GH₵120.00", "GH₵110.00", "GH₵100.00"]) expect(body).toContain(price)
  expect((await visitor()(`${page}/search?q=paint`)).body).toContain("Emulsion paint")
  for (const typed of ["test brand", "paints emulsion", "emulsoin"]) expect((await visitor()(`${page}/search?q=${encodeURIComponent(typed)}`)).body, typed).toContain("Emulsion paint")
  expect((await visitor()(`${page}/categories/paint`)).body).toContain("Emulsion paint")
})

it("shows the price that Medusa charges, also between two steps and after the last one", async () => {
  const { body } = await visitor()(`${page}/products/work-gloves`)
  const rows = [...body.matchAll(/<tr[^>]*><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((r) => [r[1]!.replace(/<[^>]+>/g, ""), r[2]!])
  expect(rows).toEqual([["1 – 9", "GH₵30.00"], ["10 – 19", "GH₵27.00"], ["20 – 49", "GH₵30.00"], ["50 – 99", "GH₵24.00"], ["100 or more", "GH₵30.00"]])
  for (const [quantity, each] of [[9, 30], [19, 27], [20, 30], [50, 24], [100, 30]] as const) {
    const go = visitor(); await add(go, "work-gloves", quantity)
    expect((await go(`${page}/basket`)).body, `${quantity} pieces`).toContain(`GH₵${(quantity * each).toLocaleString("en", { minimumFractionDigits: 2 })}`)
  }
})

it("says on the product page and in the basket what delivery costs at the checkout", async () => {
  const plain = (html: string) => html.replaceAll("<!-- -->", "")
  const ahead = (await (async () => {
    // The very first visitor may be too early for the answer.
    for (let i = 0; ; i++) { const { body } = await visitor()(`${page}/products/work-gloves`); if (i > 9 || body.includes('class="panel sending"')) return plain(body) }
  })()).match(/<section class="panel sending".*?<\/section>/s)?.[0] ?? ""
  const choices = (html: string) => [...html.matchAll(/<strong>(.*?)<\/strong><span class="price">(.*?)<\/span>/g)].map((m) => [m[1], m[2]])
  const go = visitor(); await add(go, "work-gloves", 1)
  const basket = plain((await go(`${page}/basket`)).body).match(/<section class="sending".*?<\/section>/s)?.[0] ?? ""
  await toPay(go, someone())
  const checkout = plain((await go(`${page}/checkout/delivery`)).body)
  const asked = [...checkout.matchAll(/<label class="radio">.*?<strong>(.*?)<\/strong>.*?<span class="price">(.*?)<\/span>/gs)].map((m) => [m[1], m[2]])
  expect(asked.length).toBeGreaterThan(1)
  // Since its January release Medusa leaves same-day out by itself while it can't arrive today. Nothing is told that Medusa doesn't have.
  const ask = async (path: string, body?: object) => (await fetch(url + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-publishable-api-key": process.env.MEDUSA_KEY! }, body: body && JSON.stringify(body) })).json()
  const { regions } = await ask("/store/regions"), { cart } = await ask("/store/carts", { region_id: regions.find((x: { currency_code: string }) => x.currency_code === "ghs").id })
  const has = ((await ask(`/store/shipping-options?cart_id=${cart.id}`)).shipping_options as { name: string }[]).some((o) => o.name.startsWith("Same-day"))
  // When Medusa has it and it is past its hour by our clock, it is only told of: with its price and that it is too late, and the checkout leaves it out.
  for (const shown of [ahead, basket]) {
    const gone = /Too late for today|No delivery today/.test(shown), sameDay = ([name]: (string | undefined)[]) => name!.startsWith("Same-day")
    expect(choices(shown).some(sameDay)).toBe(has); expect(asked.some(sameDay)).toBe(has && !gone)
    expect(choices(shown).filter((c) => !gone || !sameDay(c))).toEqual(asked)
  }
})

it("shows packs with their pieces, the price of one, and the stock Medusa counts for them", async () => {
  const go = visitor(), first = (await go(`${page}/products/wall-plug`)).body
  const link = (body: string, words: string) => body.split("<li>").find((x) => x.includes(`>${words}`) && x.includes("?v="))!
  expect(link(first, "Box of 200")).toContain("Out of stock") // 120 pieces are there.
  expect(link(first, "Box of 50")).not.toContain("Out of stock")
  const pack = (await go(link(first, "Box of 50").match(/href="([^"]+)"/)![1]!)).body
  expect(pack).toContain("50<!-- --> <!-- -->pieces in this pack"); expect(pack).toContain("GH₵2.00"); expect(pack).toMatch(/Only<!-- -->|Only 2|max="2"/)
  // A pack's own quantity prices count packs, and say what one piece then costs.
  expect(pack).toContain("Price for each pack"); expect(pack).toMatch(/2 or more[\s\S]*?GH₵95\.00 \(GH₵1\.90 for one\)/)
  // The other size has no pack, so the button says which size it leads to.
  const other = (await go(link(first, "8 mm").match(/href="([^"]+)"/)![1]!)).body
  expect(link(other, "Box of 50").replace(/<[^>]+>/g, "")).toContain("Box of 50 (6 mm)")
})

it("makes one order from a paid basket, and none before it is paid", async () => {
  const go = visitor(), email = someone()
  await go(`${page}?ref=KOFI2345`); await go(`${page}?utm_source=facebook&utm_medium=paid&utm_campaign=paint_week`)
  await add(go, "emulsion-paint", 10); await toPay(go, email, "VIP, Circle")
  const p = await pay(go)
  expect(p.to).toContain("http://pay.localhost:9922/page/")
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/waiting`)
  expect(await ordersOf(email)).toHaveLength(0)
  // The customer comes back to this shop, never to the other one that shares the Paystack account.
  expect(bank.started(p.reference)).toEqual({ back: process.env.PAYSTACK_CETECH_CALLBACK_URL ?? "http://localhost:4000/shop/payment/return", label: "cetech-shop" })
  // Looking too early must not spoil the payment page that is still open.
  expect((await pay(go)).to).toBe(p.to)
  bank.pay(p.reference)
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
  const orders = await ordersOf(email)
  expect(orders).toHaveLength(1)
  expect(orders[0]).toMatchObject({ total: Number(p.total), items: [{ quantity: 10, unit_price: 110 }], shipping_address: { address_1: "1 Test Street", address_2: "Bus station: VIP, Circle" }, metadata: { storefront: "north", locale: "en", referral_code: "KOFI2345", referral_at: expect.any(String), campaign_source: "facebook", campaign_medium: "paid", campaign_name: "paint_week", campaign_at: expect.any(String) } })
  // The private link opens the order in a browser that never saw it, and shows nothing about the person.
  const link = (await go(`${page}/order`)).body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!, seen = (await visitor()(link)).body
  expect(seen).toContain(`GH₵${orders[0]!.total.toLocaleString("en", { minimumFractionDigits: 2 })}`); expect(seen).toContain("Paid")
  for (const kept of [email, "1 Test Street", "20 000 0000", "VIP, Circle", orders[0]!.id]) expect(seen, kept).not.toContain(kept)
  // What a review needs to know, asked the way the shop asks it (src/auth/bought.ts).
  const mine = await fetch(`${url}/store/orders/${orders[0]!.id}?fields=id,created_at,payment_status,fulfillment_status,*items`, { headers: { "x-publishable-api-key": process.env.MEDUSA_KEY! } })
  const { order } = await mine.json() as { order: Bought }
  expect(judge([order], order.items[0]!.product_id)).toMatchObject({ state: "early" }); expect(judge([order], "prod_other")).toBeNull()
  expect(judge([order], order.items[0]!.product_id, Date.now() + 6 * 86_400_000)).toEqual({ state: "may", order: order.id })
})

it("puts a sent basket and an earlier order in another person's basket, and tells staff of a return", async () => {
  const plain = (html: string) => html.replaceAll("<!-- -->", ""), hidden = (html: string) => Object.fromEntries([...html.matchAll(/<input[^>]*name="(q\.[^"]+)"[^>]*value="(\d+)"/g)].map((m) => [m[1]!, m[2]!]))
  const go = visitor(), email = someone(), count = async (who: Go) => JSON.parse((await who(`${page}/basket/count`)).body).count
  await add(go, "emulsion-paint", 10); await add(go, "work-gloves", 3)
  const link = plain((await go(`${page}/basket`)).body).match(/value="([^"]+\/basket\/shared\?p=[\w.-]+)"/)![1]!
  // Somebody else opens it with goods of their own. Looking changes nothing, and nothing of theirs is lost.
  const payer = visitor(); await add(payer, "angle-grinder", 1)
  const list = plain((await payer(link)).body)
  expect(list).toContain("Emulsion paint"); expect(list).toContain("Your basket already has products in it"); expect(await count(payer)).toBe(1)
  expect((await payer(`${page}/basket/add`, hidden(list))).to).toBe(`${site}${page}/basket`); expect(await count(payer)).toBe(14); expect(await count(go)).toBe(13)
  await toPay(go, email); const p = await pay(go); bank.pay(p.reference)
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
  const follow = (await go(`${page}/order`)).body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!, other = visitor()
  const again = plain((await other(follow)).body).match(/<section class="again">.*?<\/section>/s)![0]
  expect(again).not.toContain("<li>"); expect(Object.values(hidden(again)).sort()).toEqual(["10", "3"])
  expect((await other(`${page}/basket/add`, hidden(again))).to).toBe(`${site}${page}/basket`); expect(await count(other)).toBe(13)
  const form = plain((await other(`${follow}/return`)).body), lines = [...form.matchAll(/name="(r\.[^"]+)"/g)].map((m) => m[1]!)
  expect(lines).toHaveLength(2)
  const done = (await other(`${follow}/return/send`, { [lines[0]!]: "2", reason: "wrong", note: "Another colour." })).to!
  expect(plain((await other(done)).body)).toContain("We have your request")
  const told = mailsTo(DESK); expect(told).toHaveLength(1); expect(told[0]!.raw).toContain(`Reply-To: ${email}`); expect(told[0]!.raw).toContain("> Another colour.")
  // Medusa's order is as it was: staff decide.
  const [{ id }] = await ordersOf(email) as [Order]; expect((await call(`/admin/returns?order_id=${id}`)).returns).toEqual([])
}, 60_000)

it("refuses a payment of another amount", async () => {
  const go = visitor(), email = someone()
  await add(go, "angle-grinder", 1); await toPay(go, email)
  const p = await pay(go)
  bank.pay(p.reference, 1)
  expect((await go("/shop/payment/return")).to).toBe(`${site}${page}/waiting`)
  expect(await ordersOf(email)).toHaveLength(0)
})

it("gives an order for a payment made after the basket was changed, even if the customer never comes back", async () => {
  const go = visitor(), email = someone()
  await add(go, "emulsion-paint", 10); await toPay(go, email)
  const p = await pay(go)
  const line = field((await go(`${page}/basket`)).body, "line")
  await go(`${page}/basket/update`, { line, quantity: "2" })
  expect(JSON.parse((await go(`${page}/basket/count`)).body).count).toBe(2)
  bank.pay(p.reference)
  expect(await bank.tell(p.reference)).toBe(200)
  await expect.poll(async () => (await ordersOf(email)).length, { timeout: 30_000, interval: 1000 }).toBe(1)
  expect((await ordersOf(email))[0]).toMatchObject({ total: Number(p.total), items: [{ quantity: 10 }] })
  // They hear of it by email, although no page of the shop ever saw the order.
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(1)
  expect(mailsTo(email)[0]!.raw).toMatch(/Order number: \d+/)
  // The changed basket is still there, with the address and delivery already filled in.
  expect((await go(`${page}/checkout/pay`)).body).toContain("GH₵240.00")
  // It is a copy, and the customer's language came along.
  const second = await pay(go); bank.pay(second.reference)
  expect((await go(`/shop/payment/return?reference=${second.reference}`)).to).toBe(`${site}${page}/order`)
  expect((await go(`${page}/order`)).body).toContain("write down your order number")
  expect((await ordersOf(email)).map((o) => o.metadata)).toEqual([{ storefront: "north", locale: "en" }, { storefront: "north", locale: "en" }])
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(2)
}, 60_000)

it("keeps VAT, NHIL and GETFund apart when more of the same goods are added, up to the order", async () => {
  type Taxed = { items: { quantity: number; tax_lines: { code: string }[] }[] }
  const codes = (t: Taxed) => t.items.map((i) => i.tax_lines.map((x) => x.code).sort())
  const right = ["GETFUND", "NHIL", "VAT"], email = someone(), go = visitor()
  // Which tax Medusa writes over another is chance, so once is not enough.
  for (let n = 0; n < 6; n++) {
    const each = n ? visitor() : go
    await add(each, "emulsion-paint", 2); await add(each, "emulsion-paint", 1); await add(each, "emulsion-paint", 1)
    const id = decodeURIComponent(each.jar.get("sf_north_cart_gh")!).split("~")[0]!
    const { cart } = await (await fetch(`${url}/store/carts/${id}`, { headers: { "x-publishable-api-key": process.env.MEDUSA_KEY! } })).json() as { cart: Taxed }
    expect(codes(cart)).toEqual([right]); expect(cart.items[0]!.quantity).toBe(4)
  }
  await toPay(go, email); bank.pay((await pay(go)).reference)
  const { reference } = await pay(go); await go(`/shop/payment/return?reference=${reference}`)
  const [order] = await ordersOf(email), taxed = (await call(`/admin/orders/${order!.id}?fields=id,*items,*items.tax_lines`)).order as Taxed
  expect(codes(taxed)).toEqual([right])
}, 60_000)

it("writes when a paid order is sent, with its tracking, and when money goes back", async () => {
  const go = visitor(), email = someone()
  await add(go, "work-gloves", 2); await toPay(go, email, "VIP, Circle")
  const p = await pay(go); bank.pay(p.reference); await go(`/shop/payment/return?reference=${p.reference}`)
  const told = () => toldTo(email), count = (n: number) => expect.poll(() => told().length, { timeout: 20_000, interval: 500 }).toBe(n)
  await count(1)
  const [{ id }] = await ordersOf(email) as [Order], whole = async () => (await call(`/admin/orders/${id}?fields=id,*items,*fulfillments,*payment_collections.payments`)).order
  const items = (await whole()).items.map((i: { id: string; quantity: number }) => ({ id: i.id, quantity: i.quantity }))
  await call(`/admin/orders/${id}/fulfillments`, "POST", { items }); const [parcel] = (await whole()).fulfillments
  expect(told()).toHaveLength(1) // Packed is not sent.
  await call(`/admin/orders/${id}/fulfillments/${parcel.id}/shipments`, "POST", { items, labels: [{ tracking_number: "BUS-77", tracking_url: "https://courier.example.test/BUS-77", label_url: "" }] })
  await count(2); expect(told()[1]).toContain("Your order is on its way"); expect(told()[1]).toContain("BUS-77")
  await call(`/admin/payments/${(await whole()).payment_collections[0].payments[0].id}/refund`, "POST", { amount: 5 })
  await count(3); expect(told()[2]).toContain("GH₵5.00")
}, 90_000)

it("does not sell more than there is", async () => {
  const go = visitor()
  expect((await add(go, "angle-grinder", 100_000)).to).toContain("error=stock")
})

it("keeps one line for each variant, so that two can't sell more than there is", async () => {
  // Three in stock, where the grinders are.
  const [grinder] = (await call("/admin/products?handle=angle-grinder&fields=shipping_profile.id,variants.inventory_items.inventory.location_levels.location_id")).products
  const handle = `last-three-${Date.now()}`, { product } = await call("/admin/products", "POST", { title: "Last three", handle, status: "published", options: [{ title: "Size", values: ["One"] }], shipping_profile_id: grinder.shipping_profile.id, sales_channels: [{ id: channelId }], metadata: { company: "cb", company_name: "Consolidated Businesses" },
    variants: [{ title: "One", sku: handle, options: { Size: "One" }, manage_inventory: true, prices: [{ currency_code: "ghs", amount: 80 }] }] })
  const { variants: [v] } = await call(`/admin/products/${product.id}/variants?fields=id,inventory_items.inventory_item_id`)
  await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: grinder.variants[0].inventory_items[0].inventory.location_levels[0].location_id, stocked_quantity: 3 })
  try {
    const store = async (path: string, body?: object) => { const r = await fetch(`${url}/store${path}`, { method: body ? "POST" : "GET", headers: { "x-publishable-api-key": process.env.MEDUSA_KEY!, "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }); expect(r.status).toBe(200); return r.json() }
    const idOf = (go: Go) => decodeURIComponent(go.jar.get("sf_north_cart_gh")!).split("~")[0]!
    const lines = async (go: Go) => (await store(`/carts/${idOf(go)}`)).cart.items.map((i: { quantity: number }) => i.quantity)
    // Pressed twice at the same moment, in a basket that is there already; and named twice by hand.
    const go = visitor(); await add(go, handle, 1)
    await Promise.all([1, 2].map(() => go(`${page}/basket/add`, { variant: v.id, handle, quantity: "1" })))
    expect(await lines(go)).toEqual([3])
    expect((await go(`${page}/basket/add`, { variant: v.id, handle, quantity: "1" })).to).toContain("error=stock")
    const hand = visitor(); expect((await hand(`${page}/basket/add`, [[`q.${v.id}`, "2"], [`q.${v.id}`, "2"], ["handle", handle]])).to).toContain("error=stock")
    // Medusa itself takes a second line with metadata. Our shop has them in one before anything else happens to the basket.
    const odd = visitor(), email = someone(); await add(odd, handle, 1)
    await store(`/carts/${idOf(odd)}/line-items`, { variant_id: v.id, quantity: 1, metadata: { note: "x" } }); expect(await lines(odd)).toEqual([1, 1])
    await toPay(odd, email); expect(await lines(odd)).toEqual([2])
    await store(`/carts/${idOf(odd)}/line-items`, { variant_id: v.id, quantity: 3, metadata: { note: "x" } })
    const total = field((await odd(`${page}/checkout/pay`)).body, "total"), { to } = await odd(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })
    expect(to).toMatch(/^http:\/\/[^/]+\/shop\/gh\/en\/.*error=/); expect(await lines(odd)).toEqual([])
  } finally { await call(`/admin/products/${product.id}`, "POST", { status: "draft" }) }
})

it("takes a long list at once, and leaves out only what there is not enough of", async () => {
  const go = visitor(), handles = ["emulsion-paint", "work-gloves", "angle-grinder", "wall-plug"]
  const found = await Promise.all(handles.map(async (h) => (await call(`/admin/products?handle=${h}&fields=handle,variants.id,variants.title`)).products[0]))
  const ids: string[] = found.flatMap((p) => p.variants.filter((v: { title: string }) => !/Box/.test(v.title)).map((v: { id: string }) => v.id))
  expect(ids.length).toBeGreaterThan(4)
  await add(go, "angle-grinder", 2)
  const grinder = found[2].variants[0].id
  // The grinders join the two that are in already, at the price for five.
  expect((await go(`${page}/basket/add`, Object.fromEntries(ids.map((id) => [`q.${id}`, id === grinder ? "3" : "1"])))).to).toBe(`${site}${page}/basket`)
  expect(JSON.parse((await go(`${page}/basket/count`)).body).count).toBe(ids.length + 4)
  expect((await go(`${page}/basket`)).body).toContain("GH₵2,100.00")
  expect((await go(`${page}/basket/add`, Object.fromEntries(ids.map((id) => [`q.${id}`, id === grinder ? "100000" : "1"])))).to).toContain("error=stock")
  expect(JSON.parse((await go(`${page}/basket/count`)).body).count).toBe(ids.length * 2 + 3)
})

/** A promotion as staff make one in Medusa. */
async function promotion(code: string, more: object = {}, method: object = {}) {
  const { promotion: made } = await call("/admin/promotions", "POST", { code, type: "standard", status: "active", is_automatic: false, rules: [{ attribute: "sales_channel_id", operator: "eq", values: [channelId] }], ...more, application_method: { type: "percentage", target_type: "order", allocation: "across", value: 10, currency_code: "ghs", ...method } })
  return made as { id: string }
}
const words = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")

it("charges what the code leaves, says so everywhere, and keeps the code on a copy", async () => {
  const n = Date.now(), ten = `TEN${n}`, other = `OTHER${n}`, go = visitor(), email = someone()
  await promotion(ten); await promotion(other, { rules: [{ attribute: "sales_channel_id", operator: "eq", values: ["sc_another_shop"] }] })
  await add(go, "angle-grinder", 1)
  const use = async (code: string, at = "basket") => (await go(`${page}/basket/code`, { code, at })).to
  // A promotion for another shop is worth nothing here, and one nobody made isn't known.
  expect(await use(other)).toContain("error=code_fit"); expect(await use(`NO${n}`)).toContain("error=code")
  expect(await use(ten.toLowerCase())).toBe(`${site}${page}/basket`)
  expect(words((await go(`${page}/basket`)).body)).toMatch(/Subtotal GH₵450\.00 .*−GH₵45\.00 Total GH₵405\.00/)
  await toPay(go, email)
  await pay(go)
  // Back from the payment page, one more: the copy has the code too.
  await go(`${page}/basket/update`, { line: field((await go(`${page}/basket`)).body, "line"), quantity: "2" })
  expect(words((await go(`${page}/checkout/pay`)).body)).toMatch(/Subtotal GH₵900\.00 .*−GH₵90\.00 Total GH₵810\.00/)
  const p = await pay(go); expect(p.total).toBe("810"); bank.pay(p.reference)
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
  expect(words((await go(`${page}/order`)).body)).toMatch(new RegExp(`Subtotal GH₵900\\.00 .*Discount \\(${ten}\\) −GH₵90\\.00 Total GH₵810\\.00`))
  expect(await ordersOf(email)).toMatchObject([{ total: 810 }])
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(1)
})

it("shows a code that ended as another total before the payment, not after it", async () => {
  const code = `END${Date.now()}`, made = await promotion(code), go = visitor()
  await add(go, "angle-grinder", 1); await toPay(go, someone()); await go(`${page}/basket/code`, { code, at: "pay" })
  const total = field((await go(`${page}/checkout/pay`)).body, "total"); expect(total).toBe("405")
  await call(`/admin/promotions/${made.id}`, "POST", { status: "inactive" })
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })).to).toContain("error=total")
  expect(words((await go(`${page}/checkout/pay`)).body)).toContain("Total GH₵450.00")
})

it("shows what Medusa charges during a sale, with the bulk prices that are lower still", async () => {
  const { products } = await call("/admin/products?handle=work-gloves&fields=id,variants.id")
  const { price_list: list } = await call("/admin/price-lists", "POST", { title: "Sale", description: "Sale", type: "sale", status: "active", prices: [{ variant_id: products[0].variants[0].id, currency_code: "ghs", amount: 26 }] })
  try {
    const rows = async () => [...(await visitor()(`${page}/products/work-gloves`)).body.matchAll(/<tr[^>]*><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map((r) => [r[1]!.replace(/<[^>]+>/g, ""), r[2]!])
    await expect.poll(rows, { timeout: 60_000, interval: 2_000 }).toEqual([["1 – 49", "GH₵26.00"], ["50 – 99", "GH₵24.00"], ["100 or more", "GH₵26.00"]])
    for (const [quantity, each] of [[1, 26], [15, 26], [30, 26], [50, 24], [100, 26]] as const) {
      const go = visitor(); await add(go, "work-gloves", quantity)
      expect(words((await go(`${page}/basket`)).body), `${quantity} pieces`).toContain(`Total GH₵${(quantity * each).toLocaleString("en", { minimumFractionDigits: 2 })}`)
    }
  } finally { await call(`/admin/price-lists/${list.id}`, "DELETE") }
})

const address = (email: string, province: string) => ({ email, first_name: "Ama", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province, postal_code: "" })
/** The delivery choices on the page: Medusa's id with the words and the price beside it. */
const choices = async (go: Go) => (await go(`${page}/checkout/delivery`)).body.split('name="option"').slice(1).map((part) => ({ id: part.match(/value="([^"]+)"/)![1]!, words: words(`<${part.split("</label>")[0]}`) }))

it("shows one company's delivery choices and both names, when a basket holds goods of two", async () => {
  const [other] = (await call(`/admin/stock-locations?name=${encodeURIComponent("CETECH store")}`)).stock_locations, [profile] = (await call("/admin/shipping-profiles?type=default")).shipping_profiles
  const handle = `own-goods-${Date.now()}`
  const { product } = await call("/admin/products", "POST", { title: "Own goods", handle, status: "published", options: [{ title: "Size", values: ["One"] }], shipping_profile_id: profile.id, sales_channels: [{ id: channelId }], metadata: { company: "cetech", company_name: "CETECH Ghana" },
    variants: [{ title: "One", sku: handle, options: { Size: "One" }, manage_inventory: true, prices: [{ currency_code: "ghs", amount: 80 }] }] })
  const { variants: [v] } = await call(`/admin/products/${product.id}/variants?fields=id,inventory_items.inventory_item_id`)
  await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: other.id, stocked_quantity: 50 })
  await call(`/admin/stock-locations/${other.id}/sales-channels`, "POST", { add: [channelId] })
  try {
    const { shipping_options: all } = await call("/admin/shipping-options?limit=100&fields=id,type.code"), code = (id: string) => (all as { id: string; type: { code: string } }[]).find((o) => o.id === id)!.type.code
    const go = visitor(), email = someone(), starts = async () => [...new Set((await choices(go)).map((o) => code(o.id).split("-")[0]))]
    await add(go, handle, 1); await go(`${page}/checkout/save-address`, address(email, "Greater Accra"))
    expect(await starts()).toEqual(["cetech"])
    await add(go, "angle-grinder", 1)
    expect(await starts()).toEqual(["cb"])
    const pick = (await choices(go)).find((o) => code(o.id) === "cb-pickup")!
    await go(`${page}/checkout/save-delivery`, { option: pick.id })
    const p = await pay(go); expect(p.total).toBe("530"); bank.pay(p.reference)
    expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
    expect(words((await go(`${page}/order`)).body)).toContain("CETECH Ghana")
    expect(await ordersOf(email)).toMatchObject([{ total: 530 }])
  } finally { await call(`/admin/stock-locations/${other.id}/sales-channels`, "POST", { remove: [channelId] }); await call(`/admin/products/${product.id}`, "POST", { status: "draft" }) }
})

it("lets the customer pay the rider in Greater Accra, and asks again when the address moves", async (test) => {
  const go = visitor(), email = someone()
  await add(go, "angle-grinder", 1); await go(`${page}/checkout/save-address`, address(email, "Greater Accra"))
  const rider = (await choices(go)).find((o) => /Paid to the rider/.test(o.words))
  // Medusa has the choice, once it is switched on there (CM-040).
  if (!rider) return test.skip()
  expect(rider.words).not.toMatch(/Free|GH₵/)
  await go(`${page}/checkout/save-delivery`, { option: rider.id })
  expect((await go(`${page}/checkout/save-address`, address(email, "Ashanti"))).to).toContain("/checkout/delivery?error=delivery_again")
  expect((await choices(go)).some((o) => o.id === rider.id)).toBe(false)
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "450" })).to).toContain("delivery_again")
  await go(`${page}/checkout/save-address`, address(email, "Greater Accra")); await go(`${page}/checkout/save-delivery`, { option: rider.id })
  expect(words((await go(`${page}/checkout/pay`)).body)).toContain("Delivery Paid to the rider (not in the total) Total GH₵450.00")
  const p = await pay(go); expect(p.total).toBe("450"); bank.pay(p.reference)
  expect((await go(`/shop/payment/return?reference=${p.reference}`)).to).toBe(`${site}${page}/order`)
  const seen = words((await go(`${page}/order`)).body); expect(seen).toContain("Delivery Paid to the rider (not in the total) Total GH₵450.00"); expect(seen).not.toMatch(/Free|GH₵0/)
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(1)
  expect(mailsTo(email)[0]!.raw.replace(/=\r?\n/g, "")).toContain("Paid to the rider")
})

// Only a throwaway database lets a test move the clock of a payment.
const sql = (words: string) => execFileSync("psql", [process.env.DATABASE_URL ?? "postgres://medusa:test-only-medusa-password-000001@127.0.0.1:5432/matlao_commerce", "-qc", words])
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
function proof(id: string) {
  const form = new FormData(); form.set("transaction_id", id); form.set("screenshot", new File([Buffer.from(PNG, "base64")], "shot.png", { type: "image/png" }))
  return form
}
async function byHand() {
  const go = visitor(), email = someone()
  await add(go, "work-gloves", 2); await toPay(go, email)
  expect((await go(`${page}/checkout/start`, { provider: MOMO, total: "60" })).to).toBe(`${site}${page}/order`)
  const here = (await go(`${page}/order`)).to!, [order] = await ordersOf(email)
  expect(here).toMatch(/\/order\/[\w-]+\/pay$/)
  const says = async () => words((await go(here)).body), status = async () => (await call(`/admin/orders/${order!.id}?fields=id,status,payment_status`)).order as { status: string; payment_status: string }
  return { go, email, here, id: order!.id, says, status }
}
const UNPAID = /Paid|Thank you|is confirmed/

it("tells the customer in our own words why Medusa doesn't take an order by hand", async () => {
  const { go, email } = await byHand()
  /** Puts so many more in the basket and asks to pay by hand. */
  const ask = async (more: number, who: string) => {
    await add(go, "work-gloves", more); await toPay(go, who)
    const { to } = await go(`${page}/checkout/start`, { provider: MOMO, total: field((await go(`${page}/checkout/pay`)).body, "total") })
    return [to!.split("error=")[1], words((await go(to!)).body)]
  }
  const [open, first] = await ask(1, email); expect(open).toBe("momo_open"); expect(first).toContain("You already have a Mobile Money order that is waiting")
  const [many, second] = await ask(10, someone()); expect(many).toBe("momo_many"); expect(second).toContain("at most 10 pieces of one product")
  expect(await ordersOf(email)).toHaveLength(1)
})

it("makes an order that waits for Mobile Money sent by hand, and calls it paid only when staff confirm", async () => {
  const { go, email, here, id, says, status } = await byHand(), ID = `T${Date.now()}`
  const first = await says()
  for (const said of ["Now send the money", "it is not paid yet", "GH₵60.00", "0200000000", "CI Test Shop"]) expect(first).toContain(said)
  expect(first).not.toMatch(UNPAID); expect((await status()).payment_status).toBe("authorized")
  const link = here.replace(/\/pay$/, ""), order = async () => words((await visitor()(link)).body)
  expect(await order()).toContain("Not confirmed yet"); expect(await order()).not.toMatch(UNPAID)
  // One email, and it does not thank for money.
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(1)
  expect(mailsTo(email)[0]!.raw).toContain("It is not paid yet")
  // Too early for more time, then once, then no more.
  await go(`${here}/longer`, {}); expect((await go(here)).body).not.toContain("/pay/longer")
  sql(`update momo_payment set expires_at = now() + interval '4 minutes' where order_id = '${id}'`)
  expect((await go(here)).body).toContain("/pay/longer"); await go(`${here}/longer`, {}); expect((await go(here)).body).not.toMatch(/\/pay\/longer|In the last 5 minutes/)
  expect((await go(`${here}/sent`, proof(ID))).to).toBe(here)
  const checking = await says(); expect(checking).toContain("We are checking your payment"); expect(checking).toContain(ID.slice(-4)); expect(checking).not.toContain(ID); expect(checking).not.toMatch(UNPAID)
  const { momo_payments: payments } = await call("/admin/momo") as { momo_payments: { id: string; order_id: string }[] }
  await call(`/admin/momo/${payments.find((p) => p.order_id === id)!.id}/confirm`, "POST", {})
  expect(await says()).toContain("Your payment is confirmed"); expect(await order()).toContain("Payment: Paid"); expect((await status()).payment_status).toBe("captured")
  expect((await go(`${page}/order`)).body).toContain("Thank you. We have your order.")
  await expect.poll(() => mailsTo(email).length, { timeout: 20_000, interval: 500 }).toBe(2); expect(mailsTo(email)[1]!.raw).toContain("Your payment is confirmed")
  // An order was confirmed with this ID, so it pays no other. (Before that, Medusa's January release takes it and warns the staff.)
  const other = await byHand()
  expect((await other.go(`${other.here}/sent`, proof(ID))).to).toBe(`${other.here}?error=momo_used`)
})

it("says when staff could not confirm the money, and when the time is over, and asks for no more", async () => {
  const no = await byHand(); await no.go(`${no.here}/sent`, proof(`R${Date.now()}`))
  const { momo_payments: payments } = await call("/admin/momo") as { momo_payments: { id: string; order_id: string }[] }
  await call(`/admin/momo/${payments.find((p) => p.order_id === no.id)!.id}/reject`, "POST", { reason: "No money came with this ID" })
  const said = await no.says(); expect(said).toContain("We could not confirm your payment"); expect(said).toContain("No money came with this ID"); expect(said).not.toMatch(UNPAID)
  expect((await no.status()).status).toBe("canceled")
  await expect.poll(() => mailsTo(no.email).length, { timeout: 20_000, interval: 500 }).toBe(2); expect(toldTo(no.email)[1]).toMatch(/Your order is cancelled[\s\S]*If you sent money, please tell us/)
  const late = await byHand()
  sql(`update momo_payment set expires_at = now() - interval '1 second' where order_id = '${late.id}'`)
  // At once, before Medusa's own clock has cancelled it, and after.
  for (const moment of ["before", "after"]) {
    const over = await late.says(); expect(over, moment).toContain("This order was cancelled"); expect(over).not.toContain("0200000000"); expect(over).not.toMatch(UNPAID)
    if (moment === "before") await expect.poll(async () => (await late.status()).status, { timeout: 90_000, interval: 2000 }).toBe("canceled")
  }
}, 120_000)

it("leads the customer to the step that helps when a price or the delivery is gone as they press pay, and lets them pay after it", async () => {
  // Goods of its own, so that no other test meets the change.
  const [old] = (await call("/admin/products?handle=angle-grinder&fields=id,shipping_profile.id")).products
  const { stock_locations: [store] } = await call(`/admin/stock-locations?name=${encodeURIComponent("Consolidated Businesses store")}`)
  const make = async (title: string) => {
    const handle = `${title.toLowerCase()}-${Date.now()}`
    const { product } = await call("/admin/products", "POST", { title, handle, status: "published", options: [{ title: "Size", values: ["One"] }], shipping_profile_id: old.shipping_profile.id, sales_channels: [{ id: channelId }], metadata: { company: "cb" },
      variants: [{ title: "One", sku: handle, options: { Size: "One" }, manage_inventory: true, prices: [{ currency_code: "ghs", amount: 40 }] }] })
    // Nothing without a price stays behind: the check of the whole shop comes after these tests.
    onTestFinished(async () => { await call(`/admin/products/${product.id}`, "DELETE") })
    const { variants: [v] } = await call(`/admin/products/${product.id}/variants?fields=id,inventory_items.inventory_item_id`)
    await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: store.id, stocked_quantity: 100 })
    return { handle, title, cost: (amount?: number) => call(`/admin/products/${product.id}/variants/${v.id}`, "POST", { prices: amount ? [{ currency_code: "ghs", amount }] : [] }) }
  }
  const lamp = await make("Lamp"), rope = await make("Rope"), go = visitor(), email = someone()
  await add(go, lamp.handle, 1); await add(go, rope.handle, 2); await toPay(go, email)
  const press = async () => {
    const total = field((await go(`${page}/checkout/pay`)).body, "total")
    return { total, press: async () => (await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })).to! }
  }
  const first = await press(); expect(first.total).toBe("120")
  await lamp.cost(55)
  expect(await first.press()).toBe(`${site}${page}/checkout/pay?error=total`)
  const second = await press(); expect(second.total).toBe("135")
  await rope.cost()
  expect(await second.press()).toBe(`${site}${page}/basket?error=no_price`)
  // The basket says which one, as soon as the prices kept for a moment are read again.
  let body = ""
  await expect.poll(async () => (body = (await go(`${page}/basket?error=no_price`)).body), { timeout: 90_000, interval: 3000 }).toContain("This one has no price now.")
  expect(body).toContain("A product in your basket has no price any more")
  const told = body.split("<li").filter((part) => part.includes('class="notice">This one has no price now.'))
  expect(told).toHaveLength(1); expect(told[0]).toContain(rope.title)
  // The basket can still be changed, and without the rope it can be paid.
  const line = body.split("<li").find((part) => part.includes(rope.title) && part.includes('name="line"'))?.match(/name="line"[^>]*value="([^"]+)"/)?.[1]
  expect(line).toBeTruthy()
  expect((await go(`${page}/basket/update`, { line: line!, quantity: "0" })).to).toBe(`${site}${page}/basket`)
  const third = await press(); expect(third.total).toBe("55")
  const to = await third.press(); expect(to).toContain("localhost:9922")
}, 120_000)

it("sells no more pieces than there are when a basket holds boxes and single pieces of one thing", async () => {
  const { products: [plug] } = await call("/admin/products?handle=wall-plug&fields=id"), { variants } = await call(`/admin/products/${plug.id}/variants?fields=id,title,*inventory_items`)
  const of = (title: string) => variants.find((v: { title: string }) => v.title === title) as { id: string; inventory_items: { inventory_item_id: string }[] }
  const box = of("6 mm, Box of 50"), one = of("6 mm, Single"), item = one.inventory_items[0]!.inventory_item_id
  const { inventory_item: { location_levels: [level] } } = await call(`/admin/inventory-items/${item}?fields=*location_levels`)
  const have = (pieces: number) => call(`/admin/inventory-items/${item}/location-levels/${level.location_id}`, "POST", { stocked_quantity: pieces })
  onTestFinished(async () => { await have(level.stocked_quantity) })
  await have(level.reserved_quantity + 120)
  const go = visitor(), put = (variant: string, quantity: number) => go(`${page}/basket/add`, { variant, handle: "wall-plug", quantity: String(quantity) })
  expect((await put(box.id, 2)).to).not.toContain("error=")
  // 30 more than the 100 in the boxes is too many, also from a long list. 20 is all there is.
  expect((await put(one.id, 30)).to).toContain("error=stock")
  await go(`${page}/basket/add`, { [`q.${one.id}`]: "30" }); expect((await go(`${page}/basket`)).body).not.toContain("6 mm, Single")
  expect((await put(one.id, 20)).to).not.toContain("error=")
  await toPay(go, someone())
  // Somebody else took ten meanwhile: the customer hears it before paying.
  await have(level.reserved_quantity + 110)
  expect((await pay(go)).to).toBe(`${site}${page}/basket?error=stock`)
  await have(level.reserved_quantity + 120)
  expect((await pay(go)).to).toContain("localhost:9922")
}, 60_000)
