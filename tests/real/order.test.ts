// Whole orders through CETECH Medusa's real code. Only Paystack is pretend. Start Medusa with tests/real/medusa.sh first.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, expect, it } from "vitest"
import { judge } from "@/auth/bought"
import type { Bought } from "@/lib/medusa"
import { mailbox } from "../web/mail.mjs"
import { site, startShop, visitor } from "../web/start"
import { paystack } from "./paystack.mjs"
import { admin, seed } from "./seed.mjs"

const url = process.env.MEDUSA_URL ?? "http://localhost:9000"
let shop: Awaited<ReturnType<typeof startShop>>, call: Awaited<ReturnType<typeof admin>>
/** Medusa's signed notices, which it sends to the Bridge for now, come to the shop here (BRIDGE_WEBHOOK_URL). */
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", mail = mailbox(9465, FROM, PASSWORD)
const mailsTo = (email: string) => mail.state.mails.filter((m) => m.to.includes(email))
const bank = paystack(9922, url, process.env.PAYSTACK_SECRET_KEY ?? "sk_test_ci_never_charges")

beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  // The shop's own part, with this Medusa's sales channel.
  const { sales_channels: [channel] } = await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)
  const [north] = JSON.parse(readFileSync("config/test.json", "utf8"))
  shop = await startShop({
    real: { url, key: process.env.MEDUSA_KEY! },
    record: { medusa: { ...north.medusa, salesChannelId: channel.id }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD", noticeKeyEnv: "NOTICE_KEY" } },
    env: { MAIL_PASSWORD: PASSWORD, NOTICE_KEY: process.env.BRIDGE_WEBHOOK_SECRET!, NODE_EXTRA_CA_CERTS: mail.ca },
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
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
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

it("says on the product page what delivery costs at the checkout", async () => {
  const plain = (html: string) => html.replaceAll("<!-- -->", "")
  const ahead = (await (async () => {
    // The very first visitor may be too early for the answer.
    for (let i = 0; ; i++) { const { body } = await visitor()(`${page}/products/work-gloves`); if (i > 9 || body.includes('class="panel sending"')) return plain(body) }
  })()).match(/<section class="panel sending".*?<\/section>/s)?.[0] ?? ""
  const shown = [...ahead.matchAll(/<strong>(.*?)<\/strong><span class="price">(.*?)<\/span>/g)].map((m) => [m[1], m[2]])
  const go = visitor(); await add(go, "work-gloves", 1); await toPay(go, someone())
  const checkout = plain((await go(`${page}/checkout/delivery`)).body)
  const asked = [...checkout.matchAll(/<label class="radio">.*?<strong>(.*?)<\/strong>.*?<span class="price">(.*?)<\/span>/gs)].map((m) => [m[1], m[2]])
  expect(asked.length).toBeGreaterThan(1); expect(shown).toEqual(asked)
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
  expect(orders[0]).toMatchObject({ total: Number(p.total), items: [{ quantity: 10, unit_price: 110 }], shipping_address: { address_1: "1 Test Street", address_2: "Bus station: VIP, Circle" }, metadata: { storefront: "north", locale: "en" } })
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
  expect((await go(`${page}/basket/count`)).body).toBe(`{"count":2}`)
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

it("does not sell more than there is", async () => {
  const go = visitor()
  expect((await add(go, "angle-grinder", 100_000)).to).toContain("error=stock")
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
  expect((await go(`${page}/basket/count`)).body).toBe(`{"count":${ids.length + 4}}`)
  expect((await go(`${page}/basket`)).body).toContain("GH₵2,100.00")
  expect((await go(`${page}/basket/add`, Object.fromEntries(ids.map((id) => [`q.${id}`, id === grinder ? "100000" : "1"])))).to).toContain("error=stock")
  expect((await go(`${page}/basket/count`)).body).toBe(`{"count":${ids.length * 2 + 3}}`)
})
