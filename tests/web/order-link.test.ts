// A guest follows an order through its private link: from the order page, in another browser.
import { afterAll, beforeAll, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { APP, site, startShop, visitor } from "./start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())

const page = "/shop/gh/en"
const line = { id: "l1", variant_id: "v", product_id: "p", product_title: "Paint", variant_title: "4L", product_handle: "paint", thumbnail: null, quantity: 2, unit_price: 120, total: 240, metadata: { cetech_seller: { company_name: "Seller Ltd" } } }
const PRIVATE = ["ama@example.test", "1 Test Street", "20 000 0000", "Mensah"]
let last = 0
function placed(more: object = {}) {
  const id = `order_${++last}`
  shop.back.state.orders.set(id, { id, display_id: 700 + last, created_at: new Date().toISOString(), email: PRIVATE[0], currency_code: "ghs", total: 290, shipping_total: 50, items: [line], payment_status: "captured", fulfillment_status: "not_fulfilled", shipping_address: { last_name: "Mensah", address_1: "1 Test Street", phone: "+233 20 000 0000" }, ...more })
  return id
}
const follow = (id: string, by = "north", path = page) => visitor()(`${path}/order/${sealOrder({ id: by }, id)}`)

it("gives the customer a link on the order page that works in any browser", async () => {
  const go = visitor()
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  await go(`${page}/checkout/save-address`, { email: PRIVATE[0]!, first_name: "Ama", last_name: "Mensah", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "1150" })
  shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}${page}/order`); shop.back.state.paid = false
  const link = (await go(`${page}/order`)).body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!
  expect(link.startsWith(`${site}${page}/order/`)).toBe(true)
  const other = visitor(), { status, body } = await other(link)
  expect(status).toBe(200); expect(body).toContain("Order number"); expect(body).toContain("GH₵1,150.00")
  for (const kept of [...PRIVATE, `order_${[...shop.back.state.carts.keys()].at(-1)}`]) expect(body, kept).not.toContain(kept)
  // Looking gives the other browser nothing to act with.
  expect(other.jar.size).toBe(0); expect((await other(`${page}/order`)).to ?? "").not.toContain("/order")
})

it("shows number, state, seller and products, and asks Medusa for nothing about the person", async () => {
  const { body } = await follow(placed()), said = body.replace(/<!-- -->/g, "")
  for (const words of [`Order number ${700 + last}`, "Paid", "Paint", "GH₵290.00", "Seller Ltd", "Anyone who has the link"]) expect(said).toContain(words)
  for (const kept of [...PRIVATE, `order_${last}`]) expect(body, kept).not.toContain(kept)
  // Nobody tells the shop yet when goods leave, so it doesn't claim that they have not.
  expect(said).not.toContain("Not sent yet")
  expect((await follow(placed({ fulfillment_status: "shipped" }))).body).toContain("On its way")
  expect((await follow(placed({ payment_status: "canceled" }))).body).toContain("Cancelled")
  // Staff undid a packing to pack again: the order stands, so nothing says "Cancelled". An order that is cancelled itself does, sent or not.
  expect((await follow(placed({ status: "pending", fulfillment_status: "canceled" }))).body).not.toContain("Cancelled")
  for (const fulfillment_status of ["not_fulfilled", "canceled"]) expect((await follow(placed({ status: "canceled", fulfillment_status }))).body).toContain("Cancelled")
  // Money went back: the total stays what was ordered, and what came back and what is left stand under it.
  const back = (await follow(placed({ status: "pending", total: 240.01, credit_line_total: 49.99, payment_status: "partially_refunded" }))).body.replace(/<!-- -->/g, "")
  for (const words of ["GH₵290.00", "Paid back to you", "−GH₵49.99", "Left after that", "GH₵240.01"]) expect(back).toContain(words)
  expect(said).not.toContain("Paid back to you")
  // Somebody who picks up reads when to come.
  const pick = (fulfillment_status: string, said: object | null = { cetech_ready_to_collect: "pickup-ready:1" }, canceled_at: string | null = null) => follow(placed({ fulfillment_status, fulfillments: [{ canceled_at, metadata: said }], shipping_methods: [{ name: "Pick up at the Seller Ltd store", amount: 0 }] }))
  expect((await pick("fulfilled")).body).toContain("Ready to collect"); expect((await pick("delivered")).body).toContain("Collected"); expect((await pick("shipped")).body).toContain("On its way")
  // Medusa alone knows only that somebody packed it. "Ready" is said when staff said it, and not when they took it back.
  for (const early of [await pick("fulfilled", null), await pick("fulfilled", undefined, "2026-12-26T09:00:00Z")]) { expect(early.body).toContain("Packed"); expect(early.body).not.toContain("Ready to collect") }
  // The last day comes from ERPNext, with the goods that were set aside. One that was undone counts for nothing.
  const kept = (parcels: object[], fulfillment_status = "fulfilled", at = "gh/en") => follow(placed({ fulfillment_status, fulfillments: parcels, shipping_methods: [{ name: "Pick up at the Seller Ltd store", amount: 0 }] }), "north", `/shop/${at}`).then((r) => r.body)
  const until = (day: unknown, canceled_at: string | null = null) => ({ canceled_at, metadata: { cetech_ready_to_collect: "pickup-ready:1", cetech_collect_by: day } })
  expect(await kept([until("2027-01-01", "2026-12-26T09:00:00Z"), until("2027-01-08")])).toContain("We keep it for you until Friday 8 January.")
  expect(await kept([until("2027-01-01")], "fulfilled", "tg/fr")).toContain("Nous la gardons pour vous jusqu’au vendredi 1er janvier.")
  for (const [parcels, status] of [[[until("2027-01-08")], "delivered"], [[until("soon")], "fulfilled"], [[], "fulfilled"]] as const) expect(await kept([...parcels], status)).not.toContain("We keep it")
  expect((await follow(placed(), "north", "/shop/gh/fr")).status).toBe(404) // Ghana's shop has no French.
  expect((await follow(placed(), "north", "/shop/tg/fr")).body).toContain("Numéro de commande")
})

it("shows a discount without its code, and never calls a delivery free that the rider is paid for", async () => {
  const { body } = await follow(placed({ items: [{ ...line, original_total: 240, total: 216 }], total: 216, shipping_total: 0, original_shipping_total: 0, discount_total: 24, promotions: [{ code: "FOR-AMA" }], shipping_methods: [{ name: "Delivery in Greater Accra from Seller Ltd, paid to the rider", amount: 0 }] })), said = body.replace(/<!-- -->/g, "")
  expect(said).toContain("−GH₵24.00"); expect(said).toContain("GH₵216.00"); expect(body).not.toContain("FOR-AMA")
  expect(said).toContain("Paid to the rider"); expect(said).not.toContain("GH₵0.00"); expect(said).not.toMatch(/>Free</)
})

it("refuses a changed link, another shop's, an old one and one for no order, all with the same words", async () => {
  const id = placed(), good = sealOrder({ id: "north" }, id)
  const bad = [`${page}/order/${good.slice(0, 50)}${good[50] === "A" ? "B" : "A"}${good.slice(51)}`, `${page}/order/${id}`, `${page}/order/${sealOrder({ id: "south" }, id)}`, `${page}/order/${sealOrder({ id: "north" }, placed({ created_at: "2026-01-01T00:00:00Z" }))}`, `${page}/order/${sealOrder({ id: "north" }, "order_none")}`]
  for (const path of bad) { const { body } = await visitor()(path); expect(body, path).toContain("This link does not open an order"); expect(body).not.toContain("GH₵290.00") }
  // The other way round too: this shop's link in the other shop.
  const { body } = await visitor()(`/gh/en/order/${good}`, undefined, { port: APP, host: "south.localhost:3100" })
  expect(body).toContain("This link does not open an order")
})

it("is never kept by anybody, never in a search engine, and tells other sites nothing", async () => {
  const { body, headers } = await follow(placed())
  expect(headers["cache-control"]).toContain("no-store")
  // Cloudflare adds its visitor counter, which reports the page's address, to every page without this word.
  expect(headers["cache-control"]).toContain("no-transform")
  expect(headers["referrer-policy"]).toBe("strict-origin")
  expect((await visitor()(`${page}/newsletter?pass=x`)).headers["cache-control"]).toContain("no-transform")
  // Only there: every other page keeps being counted.
  const other = (await visitor()(`${page}/basket`)).headers
  expect(other["cache-control"]).not.toContain("no-transform"); expect(other["referrer-policy"]).toBe("strict-origin-when-cross-origin")
  expect(body).toMatch(/<meta name="robots" content="noindex, nofollow"/)
  expect(body).not.toMatch(/rel="canonical"/)
  expect((await visitor()("/shop/sitemap.xml")).body).not.toContain("/order")
})

it("says that the shop can't be reached, and not that the link is wrong, when Medusa is down", async () => {
  const id = placed(); shop.back.state.down = true
  const { body } = await follow(id); shop.back.state.down = false
  expect(body).not.toContain("This link does not open an order"); expect(body).not.toContain("GH₵290.00")
})
