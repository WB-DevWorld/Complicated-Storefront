// Roles and permissions with three shops side by side: every ready-made role, roles a shop made itself, people switched off, and attempts to get more than was given.
import { createHash } from "node:crypto"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ALL, type Permission, READY, type Role, ROLES, whole } from "../src/permissions"
import { type FakeOrder, medusaAdmin, SECRET } from "./medusa"
import { KEY, LOBBY, ORIGIN, published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
type Answer = { status: number; body?: any }
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof medusaAdmin>>, platform: Caller, n = 0
let north: number, south: number, east: number
const who = {} as Record<Role, Caller>, id = {} as Record<string, number>, page = {} as Record<number, number>, review = {} as Record<number, number>, ask = {} as Record<number, string>, want = {} as Record<number, number>
let southOwner: Caller
const ok = (a: Answer) => a.status < 300, say = (a: Answer) => (a.body?.errors?.[0]?.message ?? "") as string
const text = (t: string) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, format: 0, detail: 0, mode: "normal", style: "", version: 1 }] }] } })
const order = (channel: string, shop: string, n: number): FakeOrder => ({ id: `order_${shop}`, display_id: n, created_at: new Date(Date.now() - 3_600_000).toISOString(), sales_channel_id: channel, metadata: { storefront: shop }, status: "pending", is_draft_order: false, email: `buyer@${shop}.test`, currency_code: "ghs", payment_status: "captured", fulfillment_status: "not_fulfilled",
  total: 77.25, item_total: 70, shipping_total: 7.25, discount_total: 5, tax_total: 0, shipping_address: { first_name: `Buyer${shop}`, last_name: "Person", phone: "+233200000000", address_1: "1 Street", city: "Accra", country_code: "gh" },
  items: [{ product_title: "Hammer", quantity: 1, unit_price: 70, total: 70, detail: { fulfilled_quantity: 0 } }], shipping_methods: [{ name: "Next day", total: 7.25 }], payment_collections: [{ captured_amount: 77.25, refunded_amount: 0, payments: [{ provider_id: "pp_system_default" }] }], promotions: [{ code: "SAVE5" }] })

type Row = { shop: number; role: string; custom?: number; off?: boolean; until?: string }
async function add(name: string, shops: Row[]) {
  const person = board.lobby.person(name), made = await platform.call("POST", "/staff", { name, person: person.id, shops })
  expect(made.status, JSON.stringify(made.body)).toBe(201); id[name] = made.body.doc.id
  return { id: made.body.doc.id as number, person, caller: await board.signIn(person) }
}
const post = (c: Caller, path: string, body: object, headers?: Record<string, string>) => c.call("POST", path, body, headers)
/** A role of the shop's own, made by whoever is asked. */
const role = async (c: Caller, shop: number, name: string, permissions: string[]) => { const made = await post(c, "/roles/save", { shop, name, permissions }); expect(made.status, say(made)).toBe(200); return made.body.id as number }
const worker = async (name: string, shop: number, permissions: Permission[]) => add(name, [{ shop, role: "custom", custom: await role(platform, shop, `Role of ${name}`, permissions) }])
const draftOf = async (shop: number) => (await platform.call("GET", `/shops/${shop}?draft=true&depth=0`)).body
const live = async (key: string) => (await published()).body.storefronts.find((s: { id: string }) => s.id === key)
const lines = async (shop: number) => (await platform.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${shop}`)).body.docs.map((l: { who: string; words: string }) => `${l.who}: ${l.words}`) as string[]
const html = async (c: Caller, path: string) => (await (await c.go(`/admin${path}`)).text()).replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "")
const settled = async (shop: number) => { const all = await platform.call("PATCH", `/shops/${shop}`, { _status: "published" }); expect(all.status, say(all)).toBe(200) }

beforeAll(async () => {
  medusa = await medusaAdmin(); Object.assign(process.env, { MEDUSA_URL: `${medusa.url}/`, MEDUSA_ADMIN_KEY: SECRET })
  Object.assign(medusa.state, { orders: [order("sc_north", "north", 1), order("sc_south", "south", 2)], places: [], products: [{ id: "p1", title: "Hammer", status: "published", sales_channels: [{ id: "sc_north" }], variants: [] }, { id: "p2", title: "Southern spade", status: "published", sales_channels: [{ id: "sc_south" }], variants: [] }] })
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const shops = (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs
  north = shops.find((s: { key: string }) => s.key === "north").id; south = shops.find((s: { key: string }) => s.key === "south").id
  east = (await platform.call("POST", `/shops/${north}/duplicate?draft=true`, { name: "East", key: "east" })).body.doc.id
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) {
    const open = await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null, reviews: true }, connection: { salesChannelId: `sc_${key}` }, _status: "published" }); expect(open.status, say(open)).toBe(200)
    page[shop] = (await platform.call("POST", "/pages?draft=true", { shop, name: "about", title: "About", body: text("Words") })).body.doc.id
    const hash = (x: string) => createHash("sha256").update(x + key).digest("base64url")
    await fetch(`${ORIGIN}/reviews`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "save", shop: key, product: "prod_1", by: hash("by"), proof: hash("proof"), title: "Hammer", stars: 4, words: "It works well for me.", name: "Ama", lang: "en" }) })
    await platform.call("PATCH", `/shops/${shop}`, { support: { on: true, list: true, wanted: true }, _status: "published" })
    const wish = await platform.call("POST", `/shops/${shop}/wants`, { title: "A saw", quantity: 1, channel: "store", name: "Efua", phone: "0200000001" }); expect(wish.status, say(wish)).toBe(200)
    want[shop] = (await platform.call("GET", `/shops/${shop}/wants`)).body.list[0].id
    ask[shop] = (await (await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "new", shop: key, same: hash("ask"), kind: "question", topic: "other", name: "Ama", email: "ama@example.test", words: "Are you open?", lang: "en", country: "gh" }) })).json()).talk.ref
    review[shop] = (await platform.call("GET", `/reviews?where[shop][equals]=${shop}`)).body.docs[0].id
  }
  for (const r of ROLES) who[r] = (await add(`North ${r}`, [{ shop: north, role: r }])).caller
  southOwner = (await add("South owner", [{ shop: south, role: "owner" }])).caller
})
afterAll(async () => { await board?.stop(); medusa?.stop(); delete process.env.MEDUSA_URL; delete process.env.MEDUSA_ADMIN_KEY })

/** One real thing for each permission. It answers whether it happened, and not only what the server said. */
const DOES: Record<Permission, (c: Caller, shop: number) => Promise<boolean>> = {
  "shop.edit": async (c, s) => { const words = `Draft ${++n}`; await c.call("PATCH", `/shops/${s}?draft=true`, { look: { tagline: words }, _status: "draft" }); return (await draftOf(s)).look.tagline === words },
  "shop.publish": async (c, s) => { await settled(s); const words = `Public ${++n}`; await c.call("PATCH", `/shops/${s}`, { look: { tagline: words }, _status: "published" }); const now = await live(s === north ? "north" : "south"); return JSON.stringify(now.brand.tagline ?? "").includes(words) },
  "shop.close": async (c, s) => { const a = await post(c, `/shops/${s}/closing`, { closed: true }); await post(platform, `/shops/${s}/closing`, { closed: false }); return ok(a) },
  "content.edit": async (c, s) => ok(await c.call("POST", "/pages?draft=true", { shop: s, name: `x${++n}`, title: "New", body: text("Words") })),
  "content.publish": async (c, s) => { await c.call("PATCH", `/pages/${page[s]}`, { _status: "published" }); const open = (await platform.call("GET", `/pages/${page[s]}`)).body._status === "published"; await platform.call("PATCH", `/pages/${page[s]}`, { _status: "draft" }); return open },
  "menus.edit": async (c, s) => { const words = `Menu ${++n}`; await c.call("PATCH", `/shops/${s}?draft=true`, { content: { menu: [{ label: words, to: "/search" }] }, _status: "draft" }); return JSON.stringify((await draftOf(s)).content.menu ?? "").includes(words) },
  "menus.publish": async (c, s) => { await settled(s); const words = `Menu ${++n}`; await c.call("PATCH", `/shops/${s}`, { content: { menu: [{ label: words, to: "/search" }] }, _status: "published" }); return JSON.stringify((await live(s === north ? "north" : "south")).content.menu ?? "").includes(words) },
  "search.edit": async (c, s) => { const words = `About ${++n}`; await c.call("PATCH", `/shops/${s}?draft=true`, { search: { about: words }, _status: "draft" }); return (await draftOf(s)).search.about === words },
  "search.publish": async (c, s) => { await settled(s); const words = `About ${++n}`; await c.call("PATCH", `/shops/${s}`, { search: { about: words }, _status: "published" }); return (await live(s === north ? "north" : "south")).seo.about === words },
  "reviews.decide": async (c, s) => ok(await c.call("PATCH", `/reviews/${review[s]}`, { state: "shown" })),
  "support.answer": async (c, s) => ok(await post(c, `/shops/${s}/requests/${ask[s]}`, { do: "note", words: `Note ${++n}` })),
  "referrals.manage": async (c, s) => { const made = await c.call("POST", "/referrers?depth=0", { shop: s, name: "Kofi" }); if (ok(made)) await platform.call("DELETE", `/referrers/${made.body.doc.id}`); return ok(made) },
  // Past the check: here the dashboard keeps the partners itself, and nothing is earned.
  "referrals.approve": async (c, s) => (await post(c, `/shops/${s}/partners`, { do: "decide", code: "KOFI2345", items: [] })).status === 409,
  "wants.manage": async (c, s) => { const material = `MAT-MR-${++n}`; await post(c, `/shops/${s}/wants/${want[s]}`, { do: "set", step: "buying", material }); return (await platform.call("GET", `/shops/${s}/wants/${want[s]}`)).body.material === material },
  "offers.decide": async (c, s) => (await post(c, `/shops/${s}/offers`, { do: "release", offer: "off_1", revision: 1 })).status === 409, // past the check, and nothing is switched on here
  "sellers.manage": async (c, s) => (await post(c, `/shops/${s}/sellers/invite`, {})).status === 409, // past the check, and no store takes sellers here
  "sellers.judge": async (c, s) => (await post(c, `/shops/${s}/sellers/judge`, {})).status === 409, // the same
  "products.see": async (c, s) => ok(await c.call("GET", `/shops/${s}/products`)),
  "orders.see": async (c, s) => ok(await c.call("GET", `/shops/${s}/orders`)),
  "orders.download": async (c, s) => (await c.go(`/api/shops/${s}/orders.csv?days=7`)).status === 200,
  "customers.see": async (c, s) => ok(await c.call("GET", `/shops/${s}/customers`)),
  "money.see": async (c, s) => (await c.call("GET", `/shops/${s}/orders`)).body?.orders?.[0]?.total === 77.25,
  "reports.see": async (c, s) => (await html(c, `/totals?shop=${s === north ? "north" : "south"}`)).includes(`From visits to orders for ${s === north ? "North Tools" : "South Garden"}`),
  "domains.manage": async (c, s) => say(await c.call("POST", "/domains", { shop: s, host: "https://not a domain" })).startsWith("Only the domain itself"),
  "access.manage": async (c, s) => { const made = await c.call("POST", "/shop-access?depth=0", { shop: s, found: true }); if (ok(made)) await platform.call("DELETE", `/shop-access/${made.body.doc.id}`); return ok(made) },
  "staff.manage": async (c, s) => (await post(c, "/people/remove", { staff: 999_999, shop: s })).status === 404, // past the check, and nobody has that number
  "roles.manage": async (c, s) => ok(await post(c, "/roles/save", { shop: s, name: `Made ${++n}`, permissions: ["staff.manage"] })),
  "history.see": async (c, s) => { const { body } = await c.call("GET", `/history?where[shop][equals]=${s}`); return (body?.docs ?? []).length > 0 },
  "data.download": async (c, s) => (await c.go(`/api/shops/${s}/export`)).status === 200,
}

describe("the ready-made roles", () => {
  for (const r of ROLES) {
    it(`${r}: exactly its own permissions in its shop, and nothing in another`, async () => {
      const can: Permission[] = [], elsewhere: Permission[] = []
      for (const p of ALL) { if (await DOES[p](who[r], north)) can.push(p); if (await DOES[p](who[r], south)) elsewhere.push(p) }
      expect(can).toEqual([...READY[r].may]); expect(elsewhere).toEqual([])
    })
  }
  // One test for each, so that the time it may take doesn't run out as permissions are added.
  it.each(ALL)("the permission %s by itself gives that, what it brings along, and nothing else", async (p) => {
    const { caller } = await worker(`Only ${p}`, north, [p]), can: Permission[] = []
    for (const other of ALL) if (await DOES[other](caller, north)) can.push(other)
    expect(can).toEqual(whole([p]))
    expect((await caller.go("/admin")).status).toBe(200); expect(await html(caller, "")).toContain("North Tools")
  })
  it("the first page and the menu open for every role, and name no other shop", async () => {
    for (const r of ROLES) for (const path of ["", "/access", "/people?shop=south", "/people?shop=south&see=roles", "/people?shop=south&see=activity", `/people?shop=south&person=${id["South owner"]}`, "/totals?shop=south", "/orders?shop=south", "/customers?shop=south", "/shop-products?shop=south", "/collections/history", "/collections/shops", "/collections/pages"]) {
      const answer = await who[r].go(`/admin${path}`), page = await answer.text()
      expect(answer.status, `${r} ${path}`).toBeLessThan(500); expect(page, `${r} ${path}`).not.toMatch(/South Garden|Southern spade|Buyersouth/)
    }
  }, 90_000)
})

describe("amounts and customers", () => {
  it("fulfilment staff get what they need to send an order, and no amount anywhere", async () => {
    const c = who.fulfilment, { order: o } = (await c.call("GET", `/shops/${north}/orders/order_north`)).body
    expect(o).toMatchObject({ name: "Buyernorth Person", phone: "+233200000000", address: ["1 Street", "Accra"], total: null, amounts: null, codes: [] }); expect(o.items[0]).toMatchObject({ name: "Hammer", quantity: 1, each: null, total: null })
    const all = JSON.stringify([o, (await c.call("GET", `/shops/${north}/orders`)).body, (await c.call("GET", `/shops/${north}/order-counts`)).body]) + await html(c, "/orders?shop=north") + await html(c, "/orders?shop=north&order=order_north") + await html(c, "/orders?shop=north&see=days") + await html(c, "?")
    expect(all).toContain("Buyernorth"); expect(all).not.toMatch(/77\.25|7\.25|SAVE5|GHS|GH₵/)
    expect((await c.call("GET", `/shops/${north}/customers`)).status).toBe(403); expect(await html(c, "/customers?shop=north")).not.toContain("buyer@north.test")
    expect(await html(who.support, "/orders?shop=north&order=order_north")).toContain("77.25")
  })
})

describe("a draft that several people work on", () => {
  it("nobody makes somebody else's part public, nor takes the shop back", async () => {
    await settled(north)
    await who.owner.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Not ready yet" }, _status: "draft" })
    const early = await who.marketing.call("PATCH", `/shops/${north}`, { search: { about: "Tools for everybody" }, _status: "published" })
    expect(early.status).toBe(403); expect(say(early)).toContain("the shop's look and words"); expect(JSON.stringify(await live("north"))).not.toContain("Not ready yet")
    expect(ok(await who.owner.call("PATCH", `/shops/${north}`, { _status: "published" }))).toBe(true)
    expect(ok(await who.marketing.call("PATCH", `/shops/${north}`, { search: { about: "Tools for everybody" }, _status: "published" }))).toBe(true)
    expect((await who.marketing.call("PATCH", `/shops/${north}`, { _status: "draft" })).status).toBe(403); expect(await live("north")).toBeDefined()
  })
  it("what somebody sends for a part that isn't theirs is left as it was", async () => {
    await settled(north)
    const before = await draftOf(north), sent = await who.marketing.call("PATCH", `/shops/${north}?draft=true`, { name: "Mine now", look: { tagline: "Mine", primary: "#000000" }, content: { notice: "Mine", home: [], footer: [{ label: "Theirs to change", to: "/search" }] }, signals: { viewing: { on: true } }, search: { about: "Also theirs" }, address: { publicPath: "/mine" }, _status: "draft" })
    expect(sent.status).toBe(200)
    const now = await draftOf(north)
    expect([now.name, now.look.tagline, now.look.primary, now.content.notice, now.address.publicPath, now.signals]).toEqual([before.name, before.look.tagline, before.look.primary, before.content.notice, before.address.publicPath, before.signals])
    expect(now.content.footer[0].label).toBe("Theirs to change"); expect(now.search.about).toBe("Also theirs")
  })
  it("an old version comes back only by somebody who may change all of it", async () => {
    const [old] = (await platform.call("GET", `/shops/versions?where[parent][equals]=${north}&where[version._status][equals]=published&limit=1&sort=-createdAt&depth=0`)).body.docs
    expect((await who.marketing.call("POST", `/shops/versions/${old.id}?draft=true`)).status).toBe(403)
    const back = await who.publisher.call("POST", `/shops/versions/${old.id}`); expect(back.status, say(back)).toBe(200); await settled(north)
  })
  it("a content publisher can publish a page while the look is unfinished", async () => {
    await who.owner.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Still not ready" }, _status: "draft" })
    expect(await DOES["content.publish"](who.marketing, north)).toBe(true); expect(JSON.stringify(await live("north"))).not.toContain("Still not ready")
    await settled(north)
  })
})

describe("roles that a shop made itself", () => {
  it("belong to that shop alone, in every way to use one", async () => {
    const mine = await role(who.owner, north, "Weekend team", ["orders.see", "content.publish"]), theirs = await role(southOwner, south, "Weekend team", ["shop.publish"])
    for (const [c, shop] of [[who.owner, south], [southOwner, north], [who.manager, north], [who.publisher, north]] as const) expect((await post(c, "/roles/save", { shop, name: `Not mine ${++n}`, permissions: ["orders.see"] })).status).toBe(403)
    expect((await post(who.owner, "/roles/save", { shop: north, id: theirs, name: "Taken over", permissions: ["orders.see"] })).status).toBe(404)
    expect((await post(who.owner, "/roles/save", { shop: south, id: theirs, name: "Taken over", permissions: ["orders.see"] })).status).toBe(403)
    expect((await post(who.owner, "/roles/delete", { shop: north, id: theirs })).status).toBe(404)
    expect((await post(who.owner, "/people/invite", { role: "custom", custom: theirs, shops: [north] })).status).toBe(400)
    expect((await post(who.owner, "/people/role", { staff: id["North content"], shop: north, roles: [{ role: "custom", custom: theirs }] })).status).toBe(400)
    expect((await post(platform, "/people/invite", { role: "custom", custom: mine, shops: [north, south] })).status).toBe(400)
    const wrong = await platform.call("POST", "/staff", { name: "Wrong", person: board.lobby.person("W").id, shops: [{ shop: north, role: "custom", custom: theirs }] }); expect(wrong.status).toBe(400)
    // Also when the database itself holds such a line.
    const { caller, id: staff } = await add("Mixed Up", [{ shop: north, role: "content" }]); board.sql(`update staff_shops set role = 'custom', custom_id = ${theirs} where _parent_id = ${staff}`)
    for (const s of [north, south]) expect((await caller.call("GET", `/shops/${s}?draft=true`)).status).toBeGreaterThanOrEqual(403)
    for (const c of [who.owner, who.administrator, southOwner]) { expect((await c.call("GET", "/roles")).status).toBe(403); expect((await c.call("POST", "/roles", { shop: north, name: "By hand", permissions: ALL })).status).toBe(403); expect((await c.call("PATCH", `/roles/${mine}`, { permissions: ALL })).status).toBe(403); expect((await c.call("DELETE", `/roles/${mine}`)).status).toBe(403) }
    expect(await html(who.owner, "/people?shop=north&see=roles")).toContain("Weekend team"); expect(await lines(south)).not.toContainEqual(expect.stringContaining("North owner"))
  })
  it("change what their people may do at the very next click, and can be deleted once nobody has them", async () => {
    const made = await role(who.owner, north, "Helper", ["orders.see"]), helper = await add("Helping Hand", [{ shop: north, role: "custom", custom: made }])
    expect(await DOES["orders.see"](helper.caller, north)).toBe(true); expect(await DOES["products.see"](helper.caller, north)).toBe(false)
    expect(ok(await post(who.owner, "/roles/save", { shop: north, id: made, name: "Stock helper", permissions: ["products.see"] }))).toBe(true)
    expect(await DOES["orders.see"](helper.caller, north)).toBe(false); expect(await DOES["products.see"](helper.caller, north)).toBe(true)
    const kept = await post(who.owner, "/roles/delete", { shop: north, id: made }); expect(kept.status).toBe(409)
    expect(ok(await post(who.owner, "/people/role", { staff: helper.id, shop: north, roles: [{ role: "support" }, { role: "content" }] }))).toBe(true)
    expect(await DOES["money.see"](helper.caller, north)).toBe(true); expect(await DOES["content.edit"](helper.caller, north)).toBe(true); expect(await DOES["products.see"](helper.caller, south)).toBe(false)
    expect(ok(await post(who.owner, "/roles/delete", { shop: north, id: made }))).toBe(true)
    const said = await lines(north)
    for (const line of ["North owner: Made the role “Helper”. It may: see orders, with the name, phone and address to send them to", "North owner: Changed the role “Helper” to “Stock helper”. It may now also: see products, prices and stock. No longer: see orders, with the name, phone and address to send them to", "North owner: Helping Hand now works here as content editor and customer support, before as “Stock helper”", "North owner: Deleted the role “Stock helper”"]) expect(said).toContain(line)
  })
  it("a shop's own version of a ready-made role changes nothing in other shops", async () => {
    const other = await add("East support", [{ shop: south, role: "support" }])
    expect(ok(await post(who.owner, "/roles/save", { shop: north, base: "support", name: "Help desk", permissions: ["orders.see"] }))).toBe(true)
    expect(await DOES["customers.see"](who.support, north)).toBe(false); expect(await DOES["orders.see"](who.support, north)).toBe(true); expect(await DOES["customers.see"](other.caller, south)).toBe(true)
    const [back] = board.sql(`select id from roles where shop_id = ${north} and base = 'support'`).map(Number)
    expect(ok(await post(who.owner, "/roles/delete", { shop: north, id: back }))).toBe(true); expect(await DOES["customers.see"](who.support, north)).toBe(true)
  })
  it("refuses what makes no role", async () => {
    for (const body of [{ name: "", permissions: ["orders.see"] }, { name: "x".repeat(41), permissions: ["orders.see"] }, { name: "None", permissions: [] }, { name: "Made up", permissions: ["everything"] }, { name: "Proto", permissions: ["constructor"] }, { name: "Owner", base: "owner", permissions: ["orders.see"] }, { name: "No base", base: "boss", permissions: ["orders.see"] }, { name: "store OWNER", permissions: ["orders.see"] }])
      expect((await post(who.owner, "/roles/save", { shop: north, ...body })).status, JSON.stringify(body)).toBe(400)
    expect((await post(who.owner, "/roles/save", { shop: north, name: "From afar", permissions: ["orders.see"] }, { origin: "https://evil.localhost" })).status).toBe(403)
  })
})

describe("nobody gets more than they were given", () => {
  let hr: Awaited<ReturnType<typeof add>>
  beforeAll(async () => { hr = await worker("Staff Desk", north, ["roles.manage", "orders.see", "content.edit"]) })
  it("not by a role, by an invitation, or by changing somebody", async () => {
    const c = hr.caller
    expect((await post(c, "/roles/save", { shop: north, name: "Power", permissions: ["orders.see", "shop.publish"] })).status).toBe(403)
    expect((await post(c, "/roles/save", { shop: north, base: "content", name: "Content editor", permissions: ["content.edit", "customers.see"] })).status).toBe(403)
    expect((await post(c, "/roles/save", { shop: north, base: "manager", name: "Store manager", permissions: ["orders.see"] })).status).toBe(403) // takes away what they don't have
    for (const r of ["owner", "administrator", "manager", "support"]) expect((await post(c, "/people/invite", { role: r, shops: [north] })).status, r).toBe(403)
    expect(ok(await post(c, "/people/invite", { role: "content", shops: [north] }))).toBe(true)
    expect((await post(c, "/people/role", { staff: id["North content"], shop: north, roles: [{ role: "manager" }] })).status).toBe(403)
    expect((await post(c, "/people/role", { staff: hr.id, shop: north, roles: [{ role: "content" }] })).status).toBe(403) // their own
    for (const [path, more] of [["role", { roles: [{ role: "content" }] }], ["switch", { off: true }], ["remove", {}]] as const) for (const above of ["North owner", "North manager"]) expect((await post(c, `/people/${path}`, { staff: id[above], shop: north, ...more })).status, `${path} ${above}`).toBe(403)
    expect(ok(await post(c, "/people/role", { staff: id["North content"], shop: north, roles: [{ role: "content" }] }))).toBe(true)
  })
  it("an administrator runs the shop, but not its owners", async () => {
    const c = who.administrator
    expect((await post(c, "/people/invite", { role: "owner", shops: [north] })).status).toBe(403)
    expect((await post(c, "/people/role", { staff: id["North content"], shop: north, roles: [{ role: "owner" }] })).status).toBe(403)
    for (const path of ["switch", "remove", "role"]) expect((await post(c, `/people/${path}`, { staff: id["North owner"], shop: north, off: true, roles: [{ role: "content" }] })).status, path).toBe(403)
    expect(ok(await post(c, "/people/invite", { role: "administrator", shops: [north] }))).toBe(true)
    for (const [path, body] of [["/staff", { name: "X", person: board.lobby.person("X").id, platform: true }], ["/shops?draft=true", { name: "X", key: "xx" }], ["/brands", { name: "X" }], ["/keys", { shop: north, kind: "medusa" }]] as const) expect((await c.call("POST", path, body)).status, path).toBe(403)
    expect((await c.call("PATCH", `/staff/${id["North administrator"]}`, { platform: true })).status).toBe(403)
    expect((await c.call("GET", "/staff/me?depth=0")).body.user.platform).toBe(false)
  })
  it("an administrator of one shop is nobody in the next one, by every address that names a shop", async () => {
    const c = who.administrator, about = id["South owner"]
    for (const [path, body] of [["/people/invite", { role: "content", shops: [south] }], ["/people/invite", { role: "content", shops: [north, south] }], ["/people/remove", { staff: about, shop: south }], ["/people/switch", { staff: about, shop: south, off: true }], ["/people/role", { staff: about, shop: south, roles: [{ role: "content" }] }], ["/roles/save", { shop: south, name: "In", permissions: ["orders.see"] }], ["/roles/delete", { shop: south, id: 1 }], [`/shops/${south}/closing`, { closed: true }], ["/pages?draft=true", { shop: south, name: "in", title: "In", body: text("In") }], ["/articles?draft=true", { shop: south, name: "in", title: "In", body: text("In"), date: "2026-01-01" }], ["/domains", { shop: south, host: "www.in-between.com" }]] as const)
      expect((await post(c, path, body)).status, path).toBe(403)
    // Somebody of the other shop doesn't work here, so their number says nothing.
    for (const path of ["remove", "switch", "role"]) expect((await post(c, `/people/${path}`, { staff: about, shop: north, off: true, roles: [{ role: "content" }] })).status, path).toBe(404)
    for (const [list, one] of [["pages", page[south]], ["reviews", review[south]], ["shops", south]] as const) { expect((await c.call("PATCH", `/${list}/${one}?draft=true`, { shop: north, title: "Mine" })).status, list).toBeGreaterThanOrEqual(403); expect((await c.call("GET", `/${list}/${one}?draft=true`)).status, list).toBeGreaterThanOrEqual(403) }
    for (const path of ["orders", "orders/order_south", "orders.csv", "customers", "products", "product-pages.csv", "order-counts", "export", "ready", "places"]) for (const s of [south, east]) expect((await c.go(`/api/shops/${s}/${path}`)).status, path).toBeGreaterThanOrEqual(403)
    expect((await c.call("GET", `/shops/${north}/orders/order_south`)).status).toBe(404)
    for (const list of ["shops", "pages", "articles", "pictures", "reviews", "domains", "history"]) for (const d of (await c.call("GET", `/${list}?limit=500&depth=2&draft=true`)).body.docs ?? []) expect(JSON.stringify(d), list).not.toMatch(/South Garden|"key":"(south|east)"/)
    // What the shop's own page can't take over to its own side either.
    const moved = await c.call("PATCH", `/pages/${page[north]}?draft=true`, { shop: south, title: "Stays" }); expect(moved.status).toBe(200); expect((await platform.call("GET", `/pages/${page[north]}?draft=true&depth=0`)).body.shop).toBe(north)
  })
  it("one person can be an administrator here and only pack orders there", async () => {
    const { caller } = await add("Two Hats", [{ shop: north, role: "administrator" }, { shop: south, role: "fulfilment" }]), can: Permission[] = []
    for (const p of ALL) if (await DOES[p](caller, south)) can.push(p)
    expect(can).toEqual([...READY.fulfilment.may]); expect(await DOES["roles.manage"](caller, north)).toBe(true)
  })
})

describe("switching somebody off", () => {
  it("ends everything in that shop at once, keeps their role and their other shop, and is undone", async () => {
    const { caller, id: staff, person } = await add("Off And On", [{ shop: north, role: "manager" }, { shop: south, role: "content" }])
    expect((await post(southOwner, "/people/switch", { staff, shop: north, off: true })).status).toBe(403)
    expect(ok(await post(who.administrator, "/people/switch", { staff, shop: north, off: true }))).toBe(true)
    for (const p of ALL) expect(await DOES[p](caller, north), p).toBe(false)
    expect(await DOES["content.edit"](caller, south)).toBe(true)
    expect(await html(who.owner, "/people?shop=north")).toContain("Switched off")
    // Another role while switched off doesn't switch them on, and neither does an invitation meant for somebody else.
    expect(ok(await post(who.owner, "/people/role", { staff, shop: north, roles: [{ role: "orders" }] }))).toBe(true); expect(await DOES["orders.see"](caller, north)).toBe(false)
    const token = (await post(who.owner, "/people/invite", { role: "manager", shops: [north] })).body.link.split("#")[1]
    const again = await post(caller, "/invitation/accept", { token }); expect(again.status).toBe(409); expect(say(again)).toContain("switched off")
    expect(ok(await post(who.owner, "/people/switch", { staff, shop: north, off: false }))).toBe(true); expect(await DOES["orders.see"](caller, north)).toBe(true)
    const said = await lines(north); expect(said).toContain("North administrator: Switched Off And On off here: no access until switched on again"); expect(said).toContain("North owner: Switched Off And On on again here")
    expect(board.sql(`select count(*) from staff where person = '${person.id}'`)).toEqual(["1"])
  })
  it("keeps the last owner, and nobody does it to themselves", async () => {
    expect((await post(who.owner, "/people/switch", { staff: id["North owner"], shop: north, off: true })).status).toBe(403)
    const second = await add("Second owner", [{ shop: north, role: "owner", off: true }])
    // One that is switched off doesn't count as an owner who is left.
    expect((await post(who.owner, "/people/remove", { staff: id["North owner"], shop: north })).status).toBe(409)
    expect(ok(await post(who.owner, "/people/remove", { staff: second.id, shop: north }))).toBe(true)
  })
  it("somebody who is switched off everywhere sees an explanation and no shop", async () => {
    const { caller } = await add("Quite Off", [{ shop: north, role: "owner", off: true }]), home = await html(caller, "")
    expect(home).toContain("No shop is open to you"); expect(home).not.toContain("North Tools")
  })
})

describe("invitations to a role", () => {
  it("say what it lets a person do, and give the role as it is when they accept", async () => {
    const made = await role(who.owner, north, "Guest writer", ["content.edit"]), token = (await post(who.owner, "/people/invite", { role: "custom", custom: made, shops: [north] })).body.link.split("#")[1]
    const caller = await board.signIn(board.lobby.person("Guest Writer"))
    expect((await post(caller, "/invitation/look", { token })).body).toMatchObject({ role: "Guest writer", may: ["Write pages and articles, as drafts"], shops: ["North Tools"] })
    expect((await post(who.owner, "/roles/delete", { shop: north, id: made })).status).toBe(409)
    expect(ok(await post(caller, "/invitation/accept", { token }))).toBe(true); expect(await DOES["content.edit"](caller, north)).toBe(true); expect(await DOES["content.publish"](caller, north)).toBe(false); expect(await DOES["content.edit"](caller, south)).toBe(false)
  })
  it("stop when the person who invited could no longer give the role", async () => {
    const boss = await worker("Short Boss", north, ["staff.manage", "content.publish"]), token = (await post(boss.caller, "/people/invite", { role: "content", shops: [north] })).body.link.split("#")[1]
    expect(ok(await post(who.owner, "/people/switch", { staff: boss.id, shop: north, off: true }))).toBe(true)
    const caller = await board.signIn(board.lobby.person("Late Guest")); expect((await post(caller, "/invitation/accept", { token })).status).toBe(410)
    await post(who.owner, "/people/switch", { staff: boss.id, shop: north, off: false })
    // The role grew after the invitation was made, beyond what the inviter has.
    await post(who.owner, "/roles/save", { shop: north, base: "content", name: "Content editor", permissions: ["content.edit", "orders.see"] })
    expect((await post(caller, "/invitation/accept", { token })).status).toBe(410)
    const [own] = board.sql(`select id from roles where shop_id = ${north} and base = 'content'`).map(Number); expect(ok(await post(who.owner, "/roles/delete", { shop: north, id: own }))).toBe(true)
    expect(ok(await post(caller, "/invitation/accept", { token }))).toBe(true)
  })
})

describe("a role that builds on another", () => {
  const build = async (c: Caller, name: string, on: string, permissions: string[] = [], more = {}) => post(c, "/roles/save", { shop: north, name, on, permissions, ...more })
  it("may what that one may and more, and follows it at the very next click, through every step", async () => {
    const base = await role(who.owner, north, "Counter", ["orders.see"]), one = (await build(who.owner, "Counter lead", `custom:${base}`, ["content.edit"])).body.id, two = (await build(who.owner, "Counter head", `custom:${one}`, ["products.see"])).body.id
    const { caller } = await add("Head Person", [{ shop: north, role: "custom", custom: two }]), can = async () => { const list: Permission[] = []; for (const p of ["content.edit", "products.see", "orders.see", "customers.see", "shop.edit"] as const) if (await DOES[p](caller, north)) list.push(p); return list }
    expect(await can()).toEqual(["content.edit", "products.see", "orders.see"])
    await post(who.owner, "/roles/save", { shop: north, id: base, name: "Counter", permissions: ["customers.see"] }); expect(await can()).toEqual(["content.edit", "products.see", "customers.see"])
    expect(await lines(north)).toContainEqual(expect.stringMatching(/Changed the role “Counter”.*The same goes for what builds on it: “Counter lead”, “Counter head”/))
    // No circles, no deleting what others stand on, and no building on the owner, another shop's role or one that isn't there.
    expect((await post(who.owner, "/roles/save", { shop: north, id: base, name: "Counter", permissions: ["orders.see"], on: `custom:${two}` })).status).toBe(400); expect((await post(who.owner, "/roles/save", { shop: north, id: base, name: "Counter", permissions: ["orders.see"], on: `custom:${base}` })).status).toBe(400)
    expect((await post(who.owner, "/roles/delete", { shop: north, id: base })).status).toBe(409)
    const theirs = await role(southOwner, south, "Elsewhere", ["orders.see"]); for (const on of ["owner", `custom:${theirs}`, "custom:999999", "nothing", "constructor", "custom:0"]) expect((await build(who.owner, `Bad ${++n}`, on, ["orders.see"])).status, on).toBe(400)
    expect((await post(who.owner, "/roles/save", { shop: north, base: "support", on: "manager", name: "Customer support", permissions: ["orders.see"] })).status).toBe(400)
    // A circle or another shop's role in the database itself gives nothing and stops nothing.
    board.sql(`update roles set follows = 'custom:${two}' where id = ${base}`); expect(await can()).toEqual(["content.edit", "products.see", "customers.see"]); expect((await who.owner.go("/admin/people?shop=north&see=roles")).status).toBe(200)
    board.sql(`update roles set follows = null, shop_id = ${south} where id = ${base}`); expect(await can()).toEqual(["content.edit", "products.see"]); board.sql(`update roles set shop_id = ${north} where id = ${base}`)
  })
  it("follows the shop's own version of a ready-made role, and lets nobody reach beyond what they have", async () => {
    const id = (await build(who.owner, "Support night", "support", [])).body.id, { caller } = await add("Night Person", [{ shop: north, role: "custom", custom: id }]); expect(await DOES["money.see"](caller, north)).toBe(true)
    await post(who.owner, "/roles/save", { shop: north, base: "support", name: "Customer support", permissions: ["orders.see"] }); expect(await DOES["money.see"](caller, north)).toBe(false); expect(await DOES["orders.see"](caller, north)).toBe(true)
    const [own] = board.sql(`select id from roles where shop_id = ${north} and base = 'support'`).map(Number); await post(who.owner, "/roles/delete", { shop: north, id: own }); expect(await DOES["money.see"](caller, north)).toBe(true)
    const small = await worker("Small Desk", north, ["roles.manage", "content.edit"])
    expect((await build(small.caller, "Reach", "manager")).status).toBe(403); expect((await build(small.caller, "Support night", "content", [], { id })).status).toBe(403); expect((await build(small.caller, "Writers", "content")).status).toBe(200)
  })
})

describe("work that ends on a day", () => {
  const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10), past = (staff: number) => board.sql(`update staff_shops set until = now() - interval '1 day' where _parent_id = ${staff}`)
  it("ends by itself in that shop alone, and goes on with a later day", async () => {
    const { id: staff, caller } = await add("Holiday Help", [{ shop: north, role: "manager" }, { shop: south, role: "content" }])
    expect(ok(await post(who.administrator, "/people/role", { staff, shop: north, roles: [{ role: "manager" }], until: day(0) }))).toBe(true); expect(await DOES["shop.edit"](caller, north)).toBe(true) // the whole last day
    board.sql(`update staff_shops set until = now() - interval '1 day' where _parent_id = ${staff} and shop_id = ${north}`)
    for (const p of ALL) expect(await DOES[p](caller, north), p).toBe(false)
    expect(await DOES["content.edit"](caller, south)).toBe(true); expect(await html(who.owner, "/people?shop=north")).toContain("Ended"); expect(await html(caller, "/access")).toContain("Your last day has passed")
    // Another role alone doesn't bring somebody back whose time is over. A later day does, and so does none.
    await post(who.owner, "/people/role", { staff, shop: north, roles: [{ role: "publisher" }] }); expect(await DOES["shop.edit"](caller, north)).toBe(false)
    await post(who.owner, "/people/role", { staff, shop: north, roles: [{ role: "publisher" }], until: null }); expect(await DOES["shop.edit"](caller, north)).toBe(true)
    expect(await lines(north)).toContainEqual(expect.stringMatching(/^North administrator: Holiday Help works here until /)); expect((await lines(south)).join()).not.toContain("works here until")
    for (const until of [day(-1), day(2000), "2026-02-31", "tomorrow", 5]) expect((await post(who.owner, "/people/role", { staff, shop: north, roles: [{ role: "content" }], until })).status, String(until)).toBe(400)
    expect((await post(who.owner, "/people/role", { staff, shop: north, roles: [{ role: "owner" }], until: day(3) })).status).toBe(400)
  })
  it("an invitation carries it, and never shortens what somebody has", async () => {
    const link = async (role: string, until?: string) => (await post(who.owner, "/people/invite", { role, shops: [north], until })).body.link.split("#")[1], caller = await board.signIn(board.lobby.person("Temp Guest"))
    const token = await link("content", day(5)); expect((await post(caller, "/invitation/look", { token })).body.until).toContain(day(5)); expect(ok(await post(caller, "/invitation/accept", { token }))).toBe(true)
    const lasting = await add("Lasting Hand", [{ shop: north, role: "content" }]); expect((await post(lasting.caller, "/invitation/accept", { token: await link("content", day(5)) })).status).toBe(409)
    expect(ok(await post(lasting.caller, "/invitation/accept", { token: await link("publisher", day(5)) }))).toBe(true); expect(await DOES["shop.edit"](lasting.caller, north)).toBe(true)
    board.sql(`update staff_shops set until = now() - interval '1 day' where _parent_id = ${lasting.id} and until is not null`); expect(await DOES["shop.edit"](lasting.caller, north)).toBe(false); expect(await DOES["content.edit"](lasting.caller, north)).toBe(true)
    expect(ok(await post(lasting.caller, "/invitation/accept", { token: await link("publisher") }))).toBe(true); expect(await DOES["shop.edit"](lasting.caller, north)).toBe(true)
  })
  it("nobody gives longer than they have, and an owner whose time is over isn't one who is left", async () => {
    const boss = await add("Passing Boss", [{ shop: north, role: "administrator", until: `${day(10)}T00:00:00.000Z` } as Row])
    for (const until of [undefined, day(11)]) { expect((await post(boss.caller, "/people/invite", { role: "content", shops: [north], until })).status).toBe(403); expect((await post(boss.caller, "/people/role", { staff: id["North content"], shop: north, roles: [{ role: "support" }], until })).status).toBe(403) }
    const token = (await post(boss.caller, "/people/invite", { role: "content", shops: [north], until: day(10) })).body.link.split("#")[1]; past(boss.id)
    expect((await post(await board.signIn(board.lobby.person("Too Late")), "/invitation/accept", { token })).status).toBe(410)
    const refused = await platform.call("PATCH", `/staff/${boss.id}`, { shops: [{ shop: north, role: "owner", until: `${day(10)}T00:00:00.000Z` }] }); expect(refused.status).toBe(400)
    const second = await add("Ended owner", [{ shop: north, role: "owner" }]); past(second.id); expect((await post(who.owner, "/people/remove", { staff: id["North owner"], shop: north })).status).toBe(409); await post(platform, "/people/remove", { staff: second.id, shop: north })
  })
})

describe("who did what", () => {
  it("is found by kind, person, time and words, on the page and in the file, and only of that shop", async () => {
    const guide = await add("Findable Person", [{ shop: north, role: "marketing" }]); await DOES["content.publish"](guide.caller, north); await DOES["reviews.decide"](guide.caller, north); await platform.call("PATCH", `/reviews/${review[north]}`, { state: "waiting" }); await DOES["reviews.decide"](guide.caller, north)
    const sheet = async (c: Caller, shop: number, ask = "") => { const a = await c.go(`/api/shops/${shop}/activity.csv?${ask}`); return { status: a.status, text: await a.text() } }
    const theirs = await sheet(who.owner, north, `by=${guide.id}`); expect(theirs.status).toBe(200); expect(theirs.text).toContain("Published the page"); expect(theirs.text).toContain("Showed a review of Hammer with 4 of 5 stars"); expect(theirs.text).not.toContain("North owner"); expect(theirs.text).not.toContain("Ama")
    expect((await sheet(who.owner, north, `by=${guide.id}&kind=reviews`)).text).not.toContain("Published the page"); expect((await sheet(who.owner, north, "words=Findable")).text).toContain("Findable Person now works here as marketing manager")
    expect(await html(who.owner, `/people?shop=north&see=activity&by=${guide.id}&kind=reviews`)).toContain("Showed a review of Hammer"); expect(await html(who.owner, `/people?shop=north&person=${guide.id}`)).toContain("Published the page")
    for (const [c, shop] of [[who.owner, south], [southOwner, north], [who.marketing, north], [who.orders, north]] as const) expect((await sheet(c, shop)).status).toBe(404)
    expect((await sheet(southOwner, south)).text).not.toContain("Findable")
    // The number of a person can't be read, nor used to ask about their other shops.
    const [line] = (await who.owner.call("GET", `/history?where[shop][equals]=${north}&limit=1`)).body.docs; expect(line).not.toHaveProperty("staff"); for (const ask of ["staff.shops.shop", "staff.email", "staff"]) expect((await who.owner.call("GET", `/history?where[${ask}][equals]=${south}`)).body.docs ?? [], ask).toEqual([])
    for (const odd of ["by=x", "kind=__proto__", "days=-1", "page=0", "words=%25", "days=5&page=99999999999"]) expect((await who.owner.go(`/admin/people?shop=north&see=activity&${odd}`)).status, odd).toBe(200)
  })
})

describe("in a browser", () => {
  let browser: Browser
  beforeAll(async () => { browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] }) })
  afterAll(() => browser?.close())
  it("an owner makes a role, gives it to somebody, and switches them off and on", async () => {
    const errors: string[] = [], page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage(); page.setDefaultTimeout(15_000); page.on("pageerror", (e) => errors.push(e.message)); page.on("dialog", (d) => d.accept())
    const boss = await add("Browser Boss", [{ shop: north, role: "owner" }]), maker = await add("Kofi Maker", [{ shop: north, role: "content" }])
    await page.goto(`${ORIGIN}/admin`); board.lobby.state.person = boss.person; await page.getByRole("link", { name: "Sign in with AccessLobby" }).click(); await page.waitForURL(`http://127.0.0.1:${LOBBY}/**`); await page.goto(board.lobby.approve(page.url()))
    await page.goto(`${ORIGIN}/admin/people?shop=north`)
    await page.getByRole("link", { name: "Roles", exact: true }).click(); await page.getByRole("link", { name: "Make a new role" }).click(); await page.getByLabel("Name of the role").fill("Shop window")
    const box = (name: string) => page.locator(".role-form").getByRole("checkbox", { name })
    await box("Make the shop's look and words public").check()
    expect(await box("Change the shop's look, words and trust marks, as a draft").isChecked()).toBe(true); expect(await box("Change the shop's look, words and trust marks, as a draft").isDisabled()).toBe(true)
    if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/role-form.png`, fullPage: true })
    await page.getByRole("button", { name: "Save the role" }).click(); await page.locator(".roles").getByText("Shop window").waitFor()
    await page.getByRole("link", { name: "Who works here" }).click(); await page.getByRole("link", { name: "Change Kofi Maker" }).click()
    await page.getByRole("checkbox", { name: /^Shop window/ }).check(); await page.getByRole("checkbox", { name: /^Content editor/ }).uncheck()
    await page.locator(".gains").getByText("Make the shop's look and words public").waitFor(); await page.locator(".loses").getByText("Write pages and articles, as drafts").waitFor()
    await page.getByRole("button", { name: "Save" }).click(); await page.locator('.may li[data-may="true"]', { hasText: "Make the shop's look and words public" }).waitFor()
    expect(await DOES["shop.publish"](maker.caller, north)).toBe(true); expect(await DOES["content.edit"](maker.caller, north)).toBe(false)
    await page.getByRole("button", { name: "Switch off" }).click(); await page.getByRole("button", { name: "Switch on" }).waitFor(); expect(await DOES["shop.edit"](maker.caller, north)).toBe(false)
    if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/roles.png`, fullPage: true })
    await page.getByRole("button", { name: "Switch on" }).click(); await page.getByRole("button", { name: "Switch off" }).waitFor(); expect(await DOES["shop.edit"](maker.caller, north)).toBe(true)
    await page.getByRole("link", { name: "Who did what", exact: true }).click(); await page.getByLabel("Words in it").fill("Kofi Maker"); await page.getByRole("button", { name: "Find" }).click(); await page.getByText("Switched Kofi Maker on again here").waitFor(); expect(await page.getByText("Made the role").count()).toBe(0)
    // Before the page's script is there, a button would do nothing and a form would put its words in the address. So none can be pressed yet.
    const still = await (await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState() })).newPage()
    for (const [more, name] of [["&see=shop", "Close this shop for now"], ["", "Make an invitation link"], ["&role=new", "Save the role"], [`&person=${maker.id}`, "Save"], [`&person=${maker.id}`, "Remove"]] as const) { await still.goto(`${ORIGIN}/admin/people?shop=north${more}`); expect(await still.getByRole("button", { name, exact: true }).isDisabled(), name).toBe(true) }
    await page.setViewportSize({ width: 390, height: 844 }); for (const more of ["", "&see=roles", "&see=roles&as=table", "&role=new", "&see=activity", "&see=shop", `&person=${maker.id}`]) { await page.goto(`${ORIGIN}/admin/people?shop=north${more}`); expect(await page.evaluate(() => document.documentElement.scrollWidth), more).toBeLessThanOrEqual(390) }
    if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/roles-phone.png`, fullPage: true })
    expect(errors).toEqual([])
  }, 60_000)
})
