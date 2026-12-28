// Orders, customers and products of one brand, over HTTP, with a Medusa that holds two brands and doesn't always do as it is asked.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { cell, isMine } from "../src/orders"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>
let owner: Caller, brand: Caller, staff: Caller, editor: Caller, publisher: Caller, southBrand: Caller, stranger: Caller, both: Caller
let north: number, south: number
const NORTH = "sc_north", SOUTH = "sc_south", HOUR = 3_600_000, now = Date.now()
const ago = (hours: number) => new Date(now - hours * HOUR).toISOString()
let count = 0
const order = (channel: string, mark: string | null, more: Record<string, unknown> = {}): FakeOrder => {
  const display_id = ++count, who = (more.who as string) ?? `buyer${display_id}`
  return { id: `order_${display_id}`, display_id, created_at: ago(display_id), sales_channel_id: channel, metadata: mark === null ? null : { storefront: mark }, status: "pending", is_draft_order: false, email: `${who}@example.test`, currency_code: "ghs", payment_status: "captured", fulfillment_status: "not_fulfilled",
    total: 50, item_total: 45.5, shipping_total: 4.5, discount_total: 0, tax_total: 5, shipping_address: { first_name: who, last_name: "Person", phone: "+233200000000", address_1: `${who} street`, city: "Accra", province: "Greater Accra", country_code: "gh" },
    items: [{ product_title: "Hammer", variant_title: "Large", variant_sku: "H-1", quantity: 2, unit_price: 22.75, total: 45.5, detail: { fulfilled_quantity: 1 } }], shipping_methods: [{ name: "Next-day delivery", total: 4.5 }], payment_collections: [{ captured_amount: 50, refunded_amount: 0, payments: [{ provider_id: "pp_system_default" }] }], promotions: [], ...more }
}
const errorOf = (body: any) => body?.errors?.[0]?.message as string
const ids = (body: any) => body.orders.map((o: { id: string }) => o.id)
const page = async (who: Caller, path: string) => { const answer = await who.go(`/admin/${path}`.replace("/?", "")); return { answer, html: (await answer.text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "") } }
const setChannels = async (a: string | null, b: string | null) => { for (const [id, salesChannelId] of [[north, a], [south, b]] as const) expect((await owner.call("PATCH", `/shops/${id}`, { selling: { ratesUrl: null }, connection: { salesChannelId }, _status: "published" })).status).toBe(200) }

let mine: FakeOrder[], theirs: FakeOrder[], wrongMark: FakeOrder, noMark: FakeOrder, wrongChannel: FakeOrder, draft: FakeOrder, evil: FakeOrder
beforeAll(async () => {
  medusa = await medusaAdmin()
  Object.assign(process.env, { MEDUSA_URL: `${medusa.url}/`, MEDUSA_ADMIN_KEY: SECRET })
  mine = [...Array.from({ length: 58 }, () => order(NORTH, "north")), order(NORTH, "north", { who: "ama", status: "canceled" }), order(NORTH, "north", { who: "ama", total: 10.1, email: "Ama@Example.test" })]
  // Same moment, on the seam between the first page and the second.
  mine[25]!.created_at = mine[24]!.created_at
  theirs = [order(SOUTH, "south", { who: "southerner" }), order(SOUTH, "south", { who: "ama" })]
  wrongMark = order(NORTH, "south", { who: "wrongmark" }); noMark = order(NORTH, null, { who: "nomark" }); wrongChannel = order(SOUTH, "north", { who: "wrongchannel" }); draft = order(NORTH, "north", { who: "drafted", is_draft_order: true })
  evil = order(NORTH, "north", { who: "evil", shipping_address: { first_name: "=HYPERLINK(\"http://evil.test\")", phone: "+233200000000", city: "\t@SUM(1)", province: "x;=1+1", country_code: "gh" } })
  const channel = (id: string) => [{ id }], variant = (amount: number) => ({ manage_inventory: true, prices: [{ amount, currency_code: "ghs", min_quantity: null, rules: {} }, { amount: 1, currency_code: "ghs", min_quantity: 10, rules: {} }, { amount: 2, currency_code: "ghs", min_quantity: null, rules: { "customer.groups.id": "vip" } }],
    inventory_items: [{ required_quantity: 2, inventory: { location_levels: [{ location_id: "north-store", stocked_quantity: 11, reserved_quantity: 2 }, { location_id: "south-store", stocked_quantity: 9000, reserved_quantity: 0 }] } }] })
  Object.assign(medusa.state, { orders: [...mine, ...theirs, wrongMark, noMark, wrongChannel, draft, evil], places: [{ id: "north-store", sales_channels: channel(NORTH) }, { id: "south-store", sales_channels: channel(SOUTH) }],
    products: [{ id: "p1", title: "Hammer", status: "published", metadata: { cost: "secret-cost" }, sales_channels: channel(NORTH), variants: [variant(19.5), variant(25)] }, { id: "p2", title: "Southern spade", status: "draft", sales_channels: channel(SOUTH), variants: [{ manage_inventory: false, prices: [] }] }] })

  board = await startDashboard()
  owner = await board.signIn(board.owner)
  const shops = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  const add = async (name: string, shopsOf: object[]) => {
    const person = board.lobby.person(name)
    expect((await owner.call("POST", "/staff", { name, person: person.id, shops: shopsOf })).status).toBe(201)
    return board.signIn(person)
  }
  brand = await add("Abena Brand", [{ shop: north, role: "owner" }]); staff = await add("Kwame Orders", [{ shop: north, role: "orders" }])
  editor = await add("Kojo Editor", [{ shop: north, role: "editor" }]); publisher = await add("Esi Publisher", [{ shop: north, role: "publisher" }, { shop: south, role: "editor" }])
  southBrand = await add("Yaw South", [{ shop: south, role: "owner" }]); both = await add("Afia Both", [{ shop: north, role: "orders" }, { shop: south, role: "editor" }])
  stranger = await board.signIn(board.lobby.person("Nobody"))
  await setChannels(NORTH, SOUTH)
})
afterAll(async () => { await board?.stop(); medusa?.stop(); delete process.env.MEDUSA_URL; delete process.env.MEDUSA_ADMIN_KEY })
afterEach(() => { medusa.state.mode = "good" })

/** Every order this person gets, page after page. */
async function everyOrder(who: Caller, shop: number, query = "") {
  const all: string[] = []; let before = ""
  for (let i = 0; i < 20; i++) {
    const { status, body } = await who.call("GET", `/shops/${shop}/orders?${query}${before && `&before=${before}`}`)
    expect(status).toBe(200); all.push(...ids(body))
    if (!body.older) return all
    before = body.older
  }
  throw new Error("No end")
}
const WAYS = ["orders", "orders/order_1", "orders.csv", "customers", "products", "product-pages.csv", "order-counts"]

describe("who sees orders", () => {
  it("nobody without a sign-in, and nobody who only edits or publishes", async () => {
    for (const way of WAYS) {
      expect((await fetch(`${ORIGIN}/api/shops/${north}/${way}`)).status, way).toBe(401)
      expect((await stranger.call("GET", `/shops/${north}/${way}`)).status, way).toBe(401)
      for (const who of [editor, publisher]) expect((await who.call("GET", `/shops/${north}/${way}`)).status, way).toBe(403)
    }
  })
  it("the brand's owner, its order staff and the platform owner, each only for their own shops", async () => {
    for (const who of [brand, staff, both, owner]) expect((await who.call("GET", `/shops/${north}/orders`)).status).toBe(200)
    for (const who of [brand, staff, both]) for (const way of WAYS) for (const shop of [south, 99999, "x"]) expect((await who.call("GET", `/shops/${shop}/${way}`)).status, way).toBe(403)
    for (const way of WAYS) expect((await southBrand.call("GET", `/shops/${north}/${way}`)).status, way).toBe(403)
    expect((await owner.call("GET", "/shops/99999/orders")).status).toBe(404)
  })
  it("gives order staff nothing else of the shop", async () => {
    expect((await staff.call("GET", `/shops/${north}`)).status).toBeGreaterThanOrEqual(403)
    expect((await staff.call("GET", "/shops")).body.docs ?? []).toEqual([])
  })
  it("keeps answers out of every cache", async () => {
    for (const way of WAYS) expect((await brand.go(`/api/shops/${north}/${way}`)).headers.get("cache-control"), way).toBe("private, no-store")
    expect((await editor.go(`/api/shops/${north}/orders`)).headers.get("cache-control")).toBe("private, no-store")
    expect((await page(brand, "orders?shop=north")).answer.headers.get("cache-control")).toContain("no-store")
  })
})

describe("one brand's orders and another's", () => {
  it("shows a brand all of its own and none of the others, whatever Medusa sends", async () => {
    const own = [...mine, noMark, evil].map((o) => o.id).sort()
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      const seen = await everyOrder(brand, north)
      expect(new Set(seen).size, mode).toBe(seen.length); expect([...seen].sort(), mode).toEqual(own)
      expect((await everyOrder(southBrand, south)).sort(), mode).toEqual(theirs.map((o) => o.id).sort())
    }
  })
  it("answers for another brand's order just as for one that doesn't exist", async () => {
    const none = await brand.call("GET", `/shops/${north}/orders/order_nope`)
    expect(none.status).toBe(404)
    for (const o of [...theirs, wrongMark, wrongChannel, draft]) expect(await brand.call("GET", `/shops/${north}/orders/${o.id}`)).toEqual(none)
    for (const id of ["..%2Fproducts", "order_1%3Ffields=x", "%2e%2e"]) expect((await brand.go(`/api/shops/${north}/orders/${id}`)).status, id).not.toBe(200)
    expect((await brand.call("GET", `/shops/${north}/orders/${mine[0]!.id}`)).body.order).toMatchObject({ number: 1, email: "buyer1@example.test", amounts: { total: 50, items: 45.5, delivery: 4.5, paid: 50 }, choices: [{ name: "Next-day delivery", amount: 4.5 }], items: [{ name: "Hammer", kind: "Large", quantity: 2, packed: 1, each: 22.75 }], address: ["buyer1 street", "Accra", "Greater Accra"], country: "gh" })
    // Medusa takes off its total what was paid back. The page shows what was ordered, what was received and what went back.
    const before = { ...mine[0]! }
    try {
      Object.assign(mine[0]!, { total: 40, credit_line_total: 10, payment_status: "partially_refunded", payment_collections: [{ captured_amount: 50, refunded_amount: 10, payments: [] }] })
      expect((await brand.call("GET", `/shops/${north}/orders/${mine[0]!.id}`)).body.order.amounts).toMatchObject({ total: 50, paid: 50, refunded: 10 })
    } finally { delete mine[0]!.credit_line_total; Object.assign(mine[0]!, before) }
  })
  it("finds an order by its number and not by what else holds these digits", async () => {
    expect(ids((await staff.call("GET", `/shops/${north}/orders?number=%233`)).body)).toEqual(["order_3"])
    for (const o of [theirs[0]!, wrongMark, draft]) { medusa.state.mode = "careless"; expect((await staff.call("GET", `/shops/${north}/orders?number=${o.display_id}`)).body).toEqual({ orders: [], older: null }) }
    expect((await staff.call("GET", `/shops/${north}/orders?number=ama@example.test`)).status).toBe(400)
  })
  it("filters by status", async () => {
    for (const mode of ["good", "careless"] as const) { medusa.state.mode = mode; expect(await everyOrder(staff, north, "status=canceled")).toEqual([mine[58]!.id]) }
  })
  it("with one channel for two shops, goes by the shop written on the order, and shows one without to the platform owner alone", async () => {
    await setChannels(NORTH, NORTH)
    try {
      expect((await everyOrder(brand, north)).sort()).toEqual([...mine, evil].map((o) => o.id).sort())
      expect(await everyOrder(southBrand, south)).toEqual([wrongMark.id])
      expect(await brand.call("GET", `/shops/${north}/orders/${noMark.id}`)).toMatchObject({ status: 404 })
      expect((await owner.call("GET", `/shops/${north}/orders/${noMark.id}`)).body.order).toMatchObject({ marked: false })
      expect(await everyOrder(owner, north)).toContain(noMark.id)
      const people = JSON.stringify((await brand.call("GET", `/shops/${north}/customers`)).body); expect(people).not.toContain("nomark"); expect(people).not.toContain("wrongmark")
    } finally { await setChannels(NORTH, SOUTH) }
    // A draft of another shop with the same channel is enough to be careful.
    await owner.call("PATCH", `/shops/${south}?draft=true`, { connection: { salesChannelId: ` ${NORTH}` }, _status: "draft" })
    expect((await brand.call("GET", `/shops/${north}/orders/${noMark.id}`)).status).toBe(404)
    await setChannels(NORTH, SOUTH)
    expect((await brand.call("GET", `/shops/${north}/orders/${noMark.id}`)).status).toBe(200)
  })
  it("goes by the public channel, which nobody but the platform owner can change", async () => {
    await brand.call("PATCH", `/shops/${north}`, { connection: { salesChannelId: SOUTH }, _status: "published" })
    await brand.call("PATCH", `/shops/${north}?draft=true`, { connection: { salesChannelId: SOUTH }, _status: "draft" })
    await owner.call("PATCH", `/shops/${south}?draft=true`, { connection: { salesChannelId: "sc_later" }, _status: "draft" })
    expect((await brand.call("GET", `/shops/${north}/orders/order_1`)).status).toBe(200)
    expect((await southBrand.call("GET", `/shops/${south}/orders/${theirs[0]!.id}`)).status).toBe(200)
    await setChannels(NORTH, SOUTH)
  })
  it("shows nothing but the reason for a shop without a channel", async () => {
    await setChannels(null, SOUTH)
    try {
      const before = medusa.state.asked.length
      for (const who of [brand, owner]) for (const way of WAYS) { const { status, body } = await who.call("GET", `/shops/${north}/${way}`); expect(status, way).toBe(409); expect(errorOf(body)).toContain("no sales channel") }
      expect((await page(brand, "orders?shop=north")).html).toContain("no sales channel")
      expect(medusa.state.asked).toHaveLength(before)
    } finally { await setChannels(NORTH, SOUTH) }
  })
})

describe("customers, products and counts", () => {
  it("counts a customer's orders in this shop only, and tells no address", async () => {
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      const { body } = await brand.call("GET", `/shops/${north}/customers`)
      expect(body.customers.find((c: { email: string }) => c.email === "ama@example.test")).toEqual({ name: "ama Person", email: "ama@example.test", orders: 2, last: mine[58]!.created_at })
      const all = JSON.stringify(body); for (const not of ["southerner", "wrongmark", "wrongchannel", "drafted", "street", "+233"]) expect(all).not.toContain(not)
    }
  })
  it("shows the channel's products with the price for one, and the stock of its own stores", async () => {
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      expect((await staff.call("GET", `/shops/${north}/products`)).body.products, mode).toMatchObject([{ id: "p1", title: "Hammer", status: "published", kinds: 2, prices: { ghs: { from: 19.5, to: 25 } }, stock: 8 }])
      expect((await southBrand.call("GET", `/shops/${south}/products`)).body.products, mode).toMatchObject([{ id: "p2", title: "Southern spade", status: "draft", kinds: 1, prices: {}, stock: null }])
    }
  })
  it("says what a product's page lacks, and never what the product's own notes hold", async () => {
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      const { body } = await staff.call("GET", `/shops/${north}/products`), { facts } = body.products[0]
      expect(facts.price.state).toBe("there"); expect(facts.name.state).toBe("there"); expect(facts.features.state).toBe("missing"); expect(facts.pictures.state).toBe("missing")
      expect(JSON.stringify(body)).not.toMatch(/secret-cost|metadata|spade/)
    }
  })
  it("adds up orders and money for each day and currency, without cancelled ones", async () => {
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      const { days, all } = (await brand.call("GET", `/shops/${north}/order-counts?days=30`)).body
      const sum = (what: string) => days.reduce((n: number, d: Record<string, number>) => n + d[what]!, 0)
      expect(all).toBe(true); expect(sum("orders")).toBe(61); expect(sum("cancelled")).toBe(1); expect(sum("amount")).toBeCloseTo(60 * 50 + 10.1); expect(new Set(days.map((d: { currency: string }) => d.currency))).toEqual(new Set(["ghs"]))
    }
  })
})

describe("the file", () => {
  it("is for the brand's owner, not for order staff", async () => {
    expect((await staff.call("GET", `/shops/${north}/orders.csv`)).status).toBe(403)
    expect((await brand.go(`/api/shops/${south}/orders.csv`)).status).toBe(403)
  })
  it("holds this shop's orders, and no cell that a spreadsheet would run", async () => {
    medusa.state.mode = "careless"
    const answer = await brand.go(`/api/shops/${north}/orders.csv?days=30`), sheet = Buffer.from(await answer.arrayBuffer()).toString("utf8")
    expect(answer.headers.get("content-type")).toContain("text/csv"); expect(answer.headers.get("content-disposition")).toMatch(/^attachment; filename="north-orders-[\d-]+-to-[\d-]+\.csv"$/)
    expect(sheet.trim().split("\r\n")).toHaveLength(63)
    for (const not of ["southerner", "wrongmark", "drafted"]) expect(sheet).not.toContain(not)
    expect(sheet).toContain(`"'=HYPERLINK(""http://evil.test"")"`); expect(sheet).toContain(`"'@SUM(1)"`); expect(sheet).toContain(`"'+233200000000"`); expect(sheet).toContain(`"x,=1+1"`)
    expect(sheet).toContain(`"2 x Hammer (Large)","Next-day delivery","GHS",45.5,4.5,0,50`)
  })
  it("of what product pages lack names this shop's products and parts, never a value", async () => {
    medusa.state.mode = "good"
    const answer = await brand.go(`/api/shops/${north}/product-pages.csv`), sheet = Buffer.from(await answer.arrayBuffer()).toString("utf8"), lines = sheet.trim().split("\r\n")
    expect(answer.status).toBe(200); expect(answer.headers.get("content-disposition")).toMatch(/^attachment; filename="north-product-pages-[\d-]+\.csv"$/)
    expect(lines[0]).toContain('"Part of its page"'); expect(lines.length).toBeGreaterThan(1); expect(sheet).toContain('"PIM staff"')
    expect(sheet).not.toMatch(/secret-cost|Southern/)
    expect((await brand.go(`/api/shops/${south}/product-pages.csv`)).status).toBe(403)
  })
  it("makes every dangerous beginning harmless", () => {
    for (const bad of ["=1", "+1", "-1", "@a", "\t=1", "\r=1", " =1", "\n@a", "\0=1", "＝1"]) expect(cell(bad), JSON.stringify(bad)).toMatch(/^"'/)
    expect(cell("Ama \"A\" Test")).toBe('"Ama ""A"" Test"'); expect(cell("a;=1")).toBe('"a,=1"'); expect(cell(-3)).toBe("-3"); expect(cell(null)).toBe('""')
  })
})

describe("Medusa away, or its key wrong", () => {
  it("says so in plain words, and tells nobody the key, the address or what Medusa said", async () => {
    medusa.state.mode = "off"
    // What pages lack is looked at once in five minutes, so its file still answers with what it saw.
    const kept = await owner.go(`/api/shops/${north}/product-pages.csv`); expect(kept.status).toBe(200); expect(await kept.text()).toContain("Part of its page")
    for (const way of WAYS.filter((w) => w !== "product-pages.csv")) {
      const { status, body } = await owner.call("GET", `/shops/${north}/${way}`)
      expect(status, way).toBe(503); expect(errorOf(body)).toContain("doesn't answer now"); expect(JSON.stringify(body)).not.toMatch(/sk_|127\.0\.0\.1|ama@/)
    }
    expect((await page(brand, "orders?shop=north")).html).toContain("answer now")
  })
  it("doesn't wait for long", async () => {
    medusa.state.mode = "slow"
    const began = Date.now(); expect((await brand.call("GET", `/shops/${north}/orders`)).status).toBe(503); expect(Date.now() - began).toBeLessThan(12_000)
  })
  it("only ever read, and asked for one channel each time", () => {
    expect(medusa.state.asked.length).toBeGreaterThan(50)
    for (const { method, url } of medusa.state.asked) { expect(method).toBe("GET"); if (!/^\/admin\/(orders|products)\/./.test(url.pathname)) expect(url.searchParams.getAll("sales_channel_id[]")).toHaveLength(1) }
  })
})

describe("the screens", () => {
  it("show a brand's orders, one order, customers, products and days, and nothing of the other brand", async () => {
    const list = (await page(brand, "orders?shop=north")).html
    expect(list).toContain("Orders of North Tools"); expect(list).toContain("#1<"); expect(list).toContain("GH₵50.00"); expect(list).toContain("Older orders"); expect(list).toContain("orders.csv"); expect(list).not.toContain("South")
    const one = (await page(brand, "orders?shop=north&order=order_1")).html
    for (const words of ["Order #1", "Next-day delivery", "buyer1 street", "Ghana", "Paid", "Not packed", "GH₵22.75"]) expect(one).toContain(words)
    expect((await page(brand, "customers?shop=north")).html).toContain("buyer1@example.test")
    const goods = (await page(brand, "shop-products?shop=north")).html; expect(goods).toContain("GH₵19.50 to GH₵25.00"); expect(goods).not.toContain("secret-cost")
    expect((await page(brand, "orders?shop=north&see=days&days=30")).html).toContain("GH₵3,010.10")
    const good = (await page(brand, "shop-products?shop=north&product=p1")).html; expect(good).toContain("What its page needs"); expect(good).toContain("Key features"); expect(good).not.toContain("secret-cost")
    const lack = (await page(brand, "shop-products?shop=north&see=pages")).html; expect(lack).toContain("Needed on every page"); expect(lack).toContain("0 of 1"); expect(lack).toContain("1 of 1"); expect(lack).toContain("product-pages.csv")
    const part = (await page(brand, "shop-products?shop=north&see=pages&part=questions")).html; expect(part).toContain("Questions and answers"); expect(part).toContain("product=p1"); expect(part).toContain("Nobody yet")
    expect((await page(brand, "shop-products?shop=north&see=pages&part=nothing")).html).toContain("Needed on every page")
    for (const mode of ["good", "careless"] as const) {
      medusa.state.mode = mode
      for (const id of ["p2", "p404", "..", "p1?x=1"]) expect((await page(brand, `shop-products?shop=north&product=${encodeURIComponent(id)}`)).html, id).toContain("There is no such product in this shop")
    }
  })
  it("refuse as the web addresses do, and never send the key", async () => {
    // Another shop's name falls back to the person's own.
    for (const path of ["orders?shop=south", `orders?shop=south&order=${theirs[0]!.id}`, `orders?shop=north&order=${wrongMark.id}`, "customers?shop=south", "shop-products?shop=south"]) { const { html } = await page(brand, path); expect(html).not.toMatch(/southerner|South Garden|Southern spade|wrongmark/) }
    for (const who of [editor, publisher]) { const { html } = await page(who, "orders?shop=north"); expect(html).toContain("You don&#x27;t see this for any shop"); expect(html).not.toContain("buyer1") }
    expect((await page(staff, "orders?shop=north")).html).not.toContain("orders.csv")
    expect((await page(staff, "?")).html).toContain("You look after the orders of")
    for (const who of [brand, owner]) expect(await (await who.go("/admin/orders?shop=north")).text()).not.toContain(SECRET)
    for (const who of [stranger]) expect(await (await who.go("/admin/orders?shop=north")).text()).not.toContain("buyer1")
  })
})

it("takes no order whose channel or mark is odd", () => {
  const shop = { key: "north", channel: NORTH, shared: false, unmarked: false }
  expect(isMine(shop, { sales_channel_id: NORTH, metadata: { storefront: "north" } })).toBe(true)
  for (const o of [{}, { metadata: { storefront: "north" } }, { sales_channel_id: null }, { sales_channel_id: NORTH, metadata: { storefront: ["north"] } }, { sales_channel_id: NORTH, metadata: { storefront: "North" } }, { sales_channel_id: NORTH, metadata: { storefront: 0 } }]) expect(isMine(shop, o)).toBe(false)
  expect(isMine({ ...shop, channel: "" }, { sales_channel_id: "", metadata: null })).toBe(false)
})
