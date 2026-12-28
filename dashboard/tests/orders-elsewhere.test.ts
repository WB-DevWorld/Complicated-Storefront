// The orders asked through the back end: byte for byte what staff see when this dashboard asks Medusa itself, and what they read while the back end or Medusa is away. orders.test.ts runs both ways too, with TEST_BACKEND=1.
import { afterAll, beforeAll, expect, it } from "vitest"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "" }, AWAY = "The orders can't be reached right now", OURS = "ver_5f40f03e-10e9-42af-bc2a-09993f1a76cd", there = ["order_1", "order_40", "order_pots"], refused = ["order_south", "order_mark", "order_nope"]
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, platform: Caller, brand: Caller, packer: Caller, north: number
const order = (n: number, more: Record<string, unknown> = {}): FakeOrder => ({ id: `order_${n}`, display_id: n, created_at: new Date(Date.now() - n * 5 * 3_600_000).toISOString(), sales_channel_id: "sc_north", metadata: { storefront: "north", ...(n % 7 ? {} : { referral_code: "KOFI2345" }) }, status: n % 11 ? "pending" : "canceled", is_draft_order: false, email: `buyer${n % 9}@example.test`, currency_code: n % 5 ? "ghs" : "usd",
  payment_status: ["captured", "authorized", "not_paid"][n % 3], fulfillment_status: ["not_fulfilled", "fulfilled", "shipped", "delivered"][n % 4], total: 50 + n / 10, item_total: 45.5, item_tax_total: 5, shipping_total: 4.5, discount_total: n % 2, tax_total: 5, shipping_address: { first_name: `Buyer ${n}`, last_name: "Person", phone: "+233200000000", company: "Works", address_1: `${n} street`, address_2: "", city: "Accra", province: null, postal_code: "GA-1", country_code: "gh" },
  items: [{ product_title: "Hammer", variant_title: "Large", variant_sku: "H-1", quantity: 2, unit_price: "22.75", total: 45.5, detail: { fulfilled_quantity: n % 3 } }], shipping_methods: [{ name: n % 2 ? "Next-day delivery" : "Pick up", total: 4.5 }], payment_collections: [{ captured_amount: 50, refunded_amount: n % 13 ? 0 : 5, payments: [{ provider_id: "pp_system_default" }] }], promotions: [{ code: "PAINT" }], fulfillments: n % 4 ? [{ canceled_at: null, metadata: { cetech_ready_to_collect: true } }] : [], ...more })
const get = async (c: Caller, path: string) => { const a = await c.go(path); return { status: a.status, text: Buffer.from(await a.arrayBuffer()).toString("utf8").replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<link[^>]*>/g, "") } }
const API = () => ["orders", "orders?status=canceled", "orders?number=12", "orders?number=900", "customers", "orders.csv?days=30", "orders.csv?days=7", "order-counts?days=30", ...[...there, ...refused].map((o) => `orders/${o}`)].map((w) => `/api/shops/${north}/${w}`)
const PAGES = ["orders?shop=north", "orders?shop=north&status=canceled", "orders?shop=north&do=pack", "orders?shop=north&do=pack&order=order_12", "orders?shop=north&see=days&days=30", "orders?shop=north&number=900", ...[...there, ...refused].map((o) => `orders?shop=north&order=${o}`), "customers?shop=north", "referrals?shop=north"].map((p) => `/admin/${p}`)
/** All that these people get, and each older page of the list. */
async function all() {
  const seen: Record<string, unknown> = {}
  for (const [who, c] of [["owner", platform], ["brand", brand], ["packer", packer]] as const) {
    for (const path of [...API(), ...PAGES]) seen[`${who} ${path}`] = await get(c, path)
    for (let before = "", i = 0; i < 10; i++) { const { body } = await c.call("GET", `/shops/${north}/orders?${before && `before=${before}`}`); seen[`${who} older ${i}`] = body; before = body.older; if (!before) break }
  }
  return seen
}
/** The orders that Medusa was asked for, without products. */
const asked = () => medusa.state.asked.filter((a) => a.url.pathname.startsWith("/admin/orders"))

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: SECRET })
  medusa.state.orders = [...Array.from({ length: 130 }, (_, i) => order(i + 1)), order(900, { id: "order_south", sales_channel_id: "sc_south", metadata: { storefront: "south" } }), order(902, { id: "order_pots", items: [["Pot", "KP-7"], ["Bowl", null]].map(([product_title, code]) => ({ product_title, variant_sku: OURS, variant: { metadata: { core: { code, counted: "1" }, note: "what it cost" } }, quantity: 1, unit_price: 5, total: 5 })) }), order(901, { id: "order_mark", metadata: { storefront: "south" } })]
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body; north = docs.find((s: { key: string }) => s.key === "north").id
  for (const { id, key } of docs.filter((s: { key: string }) => ["north", "south"].includes(s.key))) expect((await platform.call("PATCH", `/shops/${id}`, { selling: { ratesUrl: null }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
  const add = async (name: string, role: string) => { const person = board.lobby.person(name); expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop: north, role }] })).status).toBe(201); return board.signIn(person) }
  brand = await add("Abena Brand", "owner"); packer = await add("Kwame Orders", "orders")
  expect((await platform.call("POST", "/referrers?depth=0", { shop: north, name: "Kofi Partner", code: "KOFI2345" })).status).toBe(201)
})
afterAll(async () => { await board?.stop(); medusa?.stop(); for (const k of ["MEDUSA_URL", "MEDUSA_ADMIN_KEY"]) delete process.env[k] })

it("shows the same to everybody, byte for byte, while this dashboard has no key to Medusa", async () => {
  const before = await all()
  expect(before[`brand /api/shops/${north}/orders/order_40`]).toMatchObject({ status: 200 }); expect(before[`brand /admin/orders?shop=north&order=order_40`]).toMatchObject({ text: expect.stringContaining("40 street") })
  for (const id of refused) expect(before[`brand /api/shops/${north}/orders/${id}`]).toEqual({ status: 404, text: '{"errors":[{"message":"There is no such order in this shop."}]}' })
  // An outside business's goods stand there with its own code, or with none, and never with our id.
  const pots = JSON.parse((before[`brand /api/shops/${north}/orders/order_pots`] as { text: string }).text); expect(pots.order.items.map((i: { code: string | null }) => i.code)).toEqual(["KP-7", null])
  expect(before[`brand /admin/orders?shop=north&order=order_pots`]).toMatchObject({ text: expect.stringContaining("KP-7") }); expect(JSON.stringify(before)).not.toMatch(/ver_|what it cost/)
  // Without the word the back end is asked for nothing, and one order is one question to Medusa.
  medusa.state.asked.length = 0; await brand.call("GET", `/shops/${north}/orders/order_1`); expect(asked()).toHaveLength(1)

  settings.BACKEND_PARTS = "orders"; process.env.MEDUSA_ADMIN_KEY = ""; await board.nextDay(); process.env.MEDUSA_ADMIN_KEY = SECRET
  medusa.state.asked.length = 0
  const after = await all()
  for (const [what, x] of Object.entries(before)) expect(after[what], what).toEqual(x)
  expect(Object.keys(after)).toEqual(Object.keys(before))
  for (const { method, url } of asked()) { expect(method).toBe("GET"); if (url.pathname === "/admin/orders") expect(url.searchParams.getAll("sales_channel_id[]")).toEqual(["sc_north"]); else expect(there.concat("order_12")).toContain(url.pathname.split("/").at(-1)) }
// Every page twice, and a restart between: 22 seconds on a quiet computer.
}, 90_000)

it("says so while Medusa or the back end is away, and shows no empty list", async () => {
  const says = async (words: string) => {
    for (const path of API()) { const a = await get(brand, path); expect(a.status, path).toBe(503); expect(JSON.parse(a.text).errors[0].message, path).toContain(words) }
    for (const path of PAGES.concat("/admin")) { const { text } = await get(brand, path); expect(text.replaceAll("&#x27;", "'"), path).toContain(words); expect(text, path).not.toMatch(/No orders yet|No order fits|There is no such order|Nothing to pack|No order waits|No orders in this time/) }
  }
  medusa.state.mode = "off"; await says("Medusa, which keeps the orders, doesn't answer now."); medusa.state.mode = "good"
  await board.back!.away(); await says(AWAY)
  // Who may not see them learns nothing else.
  expect((await platform.call("GET", "/shops/99999/orders")).status).toBe(404)
  await board.back!.starts(); expect((await brand.call("GET", `/shops/${north}/orders/order_1`)).status).toBe(200)
}, 60_000)
