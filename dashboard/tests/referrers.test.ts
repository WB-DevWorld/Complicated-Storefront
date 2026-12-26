// A shop's referral partners: their codes, who may see and change them, and which orders count for a code. Medusa is a pretend one.
import { afterAll, beforeAll, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, platform: Caller, north: number, south: number, n = 0
const DAY = 86_400_000, soon = () => new Date(Date.now() + 60_000).toISOString()
const order = (code: string | null, more: Record<string, unknown> = {}): FakeOrder => ({ id: `order_${++n}`, display_id: n, created_at: soon(), sales_channel_id: "sc_north", metadata: { storefront: "north", ...(code ? { referral_code: code } : {}) }, status: "pending", is_draft_order: false, email: `buyer${n}@example.test`, currency_code: "ghs", payment_status: "captured", fulfillment_status: "delivered",
  total: 130, item_total: 115, item_tax_total: 15, shipping_total: 15, shipping_address: { first_name: "Hidden", last_name: "Buyer" }, payment_collections: [{ refunded_amount: 0 }], ...more })
const add = async (shop: number, permissions: string[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${n}`, permissions }); expect(role.status, JSON.stringify(role.body)).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const make = (c: Caller, shop: number, more: object = {}) => c.call("POST", "/referrers?depth=0", { shop, name: "Kofi Partner", ...more })
const page = async (c: Caller, query = "") => (await (await c.go(`/admin/referrals?shop=north${query}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "")
/** The cells of the partner's line, without their tags. */
const row = (html: string, code: string) => [...(html.match(/<tr>.*?<\/tr>/gs) ?? []).find((r) => r.includes(`>${code}<`))!.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/gs)].map((m) => m[1]!.replace(/<[^>]*>/g, "").replace(/\u00a0/g, " "))

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: medusa.url, MEDUSA_ADMIN_KEY: SECRET })
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
})
afterAll(async () => { await board?.stop(); medusa?.stop(); delete process.env.MEDUSA_URL; delete process.env.MEDUSA_ADMIN_KEY })

it("makes a code that the shop follows, keeps it for good, and lets each shop have it once", async () => {
  const owner = await add(north, ["referrals.manage"]), made = await make(owner, north), { doc } = made.body
  expect(made.status, JSON.stringify(made.body)).toBe(201); expect(doc.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
  const own = await make(owner, north, { code: " ama2027 " }); expect(own.body.doc.code).toBe("AMA2027")
  expect((await make(owner, north, { code: "AMA2027" })).status).toBe(409); expect((await make(platform, south, { code: "AMA2027" })).status).toBe(201)
  for (const code of ["AMA", "AMA-2027", "AMA20272027"]) expect((await make(owner, north, { code })).status, code).toBe(400)
  await owner.call("PATCH", `/referrers/${doc.id}`, { code: "OTHER234", shop: south, name: "New name" })
  expect((await platform.call("GET", `/referrers/${doc.id}?depth=0`)).body).toMatchObject({ code: doc.code, shop: north, name: "New name" })
  // The history has the code, and never the partner.
  const lines = JSON.stringify((await platform.call("GET", `/history?limit=200&depth=0&where[what][equals]=referrals`)).body.docs)
  expect(lines).toContain(doc.code); expect(lines).not.toMatch(/Kofi Partner|New name/)
})

it("counts paid orders for the right partner, and leaves out their own, cancelled, paid back, earlier and later ones", async () => {
  const seller = await add(north, ["referrals.manage", "money.see"]), code = "KOFI2345"
  const { doc } = (await make(seller, north, { code, email: "Kofi@Example.test" })).body, ended = (await make(seller, north, { code: "ENDED234", name: "Old Partner", until: new Date(Date.now() - 5 * DAY).toISOString() })).body.doc
  medusa.state.orders = [order(code), order(code), order(code, { payment_status: "not_paid" }), order(code, { status: "canceled" }), order(code, { payment_status: "refunded" }), order(code, { payment_collections: [{ refunded_amount: 20 }] }),
    order(code, { email: "kofi@example.test" }), order(code, { created_at: new Date(Date.now() - DAY).toISOString() }), order("ENDED234"), order("MADEUP22"), order(null),
    order(code, { sales_channel_id: "sc_south", metadata: { storefront: "south", referral_code: code } })]
  const html = await page(seller)
  // Partner, code, state, paid, not paid, needs a look, those that don't count (cancelled, paid back, their own), goods without tax and delivery.
  expect(row(html, code)).toEqual(["Kofi Partner", code, "Counts", "2", "1", "1", "3", expect.stringContaining("200.00")])
  expect(row(html, "ENDED234").slice(2, 4)).toEqual(["Ended", "0"])
  // From before the code was made, after its last day, and made up.
  expect(html).toContain("3 more orders have codes")
  expect(html).toContain("doesn't follow referral links yet".replace("'", "&#x27;"))
  const one = await page(seller, `&code=${code}`)
  expect(one).toContain(`/?ref=${code}`); expect(one).toContain("Their own order"); expect(one).not.toContain("Hidden"); expect(one).not.toContain("buyer")
  expect(await page(seller, "&code=NOBODY22")).toContain("no partner with this code")
  await seller.call("PATCH", `/referrers/${ended.id}`, { until: null }); expect(row(await page(seller), "ENDED234").slice(2, 4)).toEqual(["Counts", "1"])
  // An order whose tax nobody knows shows no amount instead of a wrong one.
  medusa.state.orders = [order(code, { item_tax_total: undefined })]; expect(row(await page(seller), code).at(-1)).toContain("1 without an amount")
  expect((await seller.call("DELETE", `/referrers/${doc.id}`)).status).toBe(200)
})

it("shows no amount and no single order to somebody who may not see them, and nothing at all without the permission", async () => {
  medusa.state.orders = [order("LOOK2345")]; await make(platform, north, { code: "LOOK2345" })
  const plain = await add(north, ["referrals.manage"]), html = await page(plain), one = await page(plain, "&code=LOOK2345")
  expect(row(html, "LOOK2345")).toHaveLength(7); expect(html + one).not.toContain("100.00"); expect(one).not.toContain(`#${medusa.state.orders[0]!.display_id}`)
  const orders = await add(north, ["orders.see", "customers.see", "money.see", "search.publish"])
  expect(await page(orders)).not.toContain("LOOK2345"); expect((await orders.call("GET", "/referrers")).status).toBe(403); expect((await make(orders, north)).status).toBe(403)
  // The other shop's name in the address gives nothing either.
  expect(await page(await add(south, ["referrals.manage"]))).not.toContain("LOOK2345")
  const file = await (await platform.go(`/api/shops/${north}/export`)).json(); expect(file.referralPartners.map((p: { code: string }) => p.code)).toContain("LOOK2345")
})

it("only the platform owner switches it on for a shop, and the shop reads the days", async () => {
  const live = async () => (await published()).body.storefronts.find((s: { id: string }) => s.id === "north"), manager = await add(north, ["referrals.manage", "shop.publish"])
  await manager.call("PATCH", `/shops/${north}`, { selling: { referrals: { on: true, days: 60 } }, _status: "published" }); expect(await live()).not.toHaveProperty("referrals")
  expect((await platform.call("PATCH", `/shops/${north}`, { selling: { referrals: { on: true, days: 60 } }, _status: "published" })).status).toBe(200)
  expect(parseStorefronts([await live()])[0]!.referrals).toEqual({ days: 60 }); expect(await page(manager)).not.toContain("follow referral links yet")
  expect((await platform.call("PATCH", `/shops/${north}`, { selling: { referrals: { on: true, days: 91 } }, _status: "published" })).status).toBe(400)
})
