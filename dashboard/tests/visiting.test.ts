// Each shop's rules for customers of the other shops, over the dashboard's own API: who may set them, what the shop is told, and that no shop reaches another's.
import { afterAll, beforeAll, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { published, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, north: number, south: number, n = 0
const OPEN = { found: true, showsOthers: true, sharedSignIn: true, visitors: { join: true, buy: false, review: true, trade: false } }
const live = async () => Object.fromEntries((await published()).body.storefronts.map((s: { id: string }) => [s.id, s]))
const add = async (...shops: object[]) => {
  const name = `Person ${++n}`, person = board.lobby.person(name), made = await platform.call("POST", "/staff", { name, person: person.id, shops })
  expect(made.status, JSON.stringify(made.body)).toBe(201)
  return board.signIn(person)
}
const set = (c: Caller, shop: number, rules: object) => c.call("POST", "/shop-access?depth=0", { shop, ...rules })
const rulesOf = async (shop: number) => (await platform.call("GET", `/shop-access?depth=0&where[shop][equals]=${shop}`)).body.docs[0]
const clear = async () => { for (const shop of [north, south]) { const had = await rulesOf(shop); if (had) expect((await platform.call("DELETE", `/shop-access/${had.id}`)).status).toBe(200) } }
const lines = async (shop: number) => ((await platform.call("GET", `/history?depth=0&limit=200&where[shop][equals]=${shop}&where[what][equals]=access`)).body.docs as { words: string }[]).map((l) => l.words)

beforeAll(async () => {
  board = await startDashboard(); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const shop of [north, south]) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, _status: "published" })).status).toBe(200)
})
afterAll(() => board?.stop())

it("says nothing about a shop without rules, and tells the shop's server what its owner saved, without a publish", async () => {
  const before = await live(); expect(before.north).not.toHaveProperty("access")
  const owner = await add({ shop: north, role: "owner" })
  await platform.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "Not ready" }, _status: "draft" })
  const made = await set(owner, north, OPEN); expect(made.status, JSON.stringify(made.body)).toBe(201)
  const now = await live()
  expect(now.north).toEqual({ ...before.north, access: OPEN }); expect(now.south).toEqual(before.south)
  expect(parseStorefronts([now.north])[0]!.access).toEqual(OPEN)
  expect((await owner.call("PATCH", `/shop-access/${made.body.doc.id}`, { sharedSignIn: false, visitors: { buy: true } })).status).toBe(200)
  expect((await live()).north.access).toEqual({ ...OPEN, sharedSignIn: false, visitors: { ...OPEN.visitors, buy: true } })
  expect(await lines(north)).toHaveLength(2); expect((await lines(north)).join()).toContain("order: no"); expect(await lines(south)).toEqual([])
  // A second line for one shop would leave open which of them counts.
  expect((await set(owner, north, {})).status).toBe(409)
  // Publishing the shop's look needs nothing of this.
  const publisher = await add({ shop: north, role: "publisher" })
  expect((await publisher.call("PATCH", `/shops/${north}`, { look: { tagline: "Ready" }, _status: "published" })).status).toBe(200)
  await clear(); expect((await live()).north).not.toHaveProperty("access")
})

it("doesn't stand in the way of what staff write in that shop, in either language", async () => {
  const owner = await add({ shop: north, role: "owner" }); expect((await set(owner, north, OPEN)).status).toBe(201)
  const kinds: [string, object][] = [["pages", { name: "both-ways" }], ["articles", { name: "both-ways" }], ["menus", { name: "Both ways", place: "footer", items: [{ label: { en: "All" }, to: "/products" }] }]]
  for (const [kind, has] of kinds) {
    const made = await owner.call("POST", `/${kind}?draft=true&locale=en`, { shop: north, title: "In English", ...has }); expect(made.status, `${kind}: ${JSON.stringify(made.body)}`).toBe(201)
    const changed = await owner.call("PATCH", `/${kind}/${made.body.doc.id}?draft=true&locale=fr`, { title: "En français" }); expect(changed.status, `${kind}: ${JSON.stringify(changed.body)}`).toBe(200)
    expect((await owner.call("GET", `/${kind}/${made.body.doc.id}?draft=true&locale=all&depth=0`)).body.title, kind).toEqual({ en: "In English", fr: "En français" })
  }
  const topic = await owner.call("POST", "/topics?locale=en", { shop: north, name: "both-ways", title: "In English" }); expect(topic.status, JSON.stringify(topic.body)).toBe(201)
  await clear()
})
it("lets nobody read or change another shop's rules, nor move their own there", async () => {
  await clear(); await set(platform, north, OPEN); await set(platform, south, { found: false })
  const [mine, theirs] = [await rulesOf(north), await rulesOf(south)], owner = await add({ shop: north, role: "owner" })
  expect((await owner.call("GET", "/shop-access?depth=0")).body.docs.map((d: { shop: number }) => d.shop)).toEqual([north])
  expect((await owner.call("GET", `/shop-access/${theirs.id}`)).status).toBeGreaterThanOrEqual(403)
  expect((await owner.call("PATCH", `/shop-access/${theirs.id}`, { found: true })).status).toBeGreaterThanOrEqual(403)
  await owner.call("PATCH", "/shop-access?where[id][exists]=true", { found: false, showsOthers: true })
  await owner.call("PATCH", `/shop-access/${mine.id}`, { shop: south })
  expect((await rulesOf(south)).id).toBe(theirs.id); expect(await rulesOf(south)).toMatchObject({ found: false, showsOthers: false }); expect((await rulesOf(north)).id).toBe(mine.id)
  await clear()
  expect((await set(owner, south, OPEN)).status).toBe(403); expect(await rulesOf(south)).toBeUndefined()
  // Rights in one shop and work in the other don't add up.
  const both = await add({ shop: north, role: "owner" }, { shop: south, role: "publisher" })
  expect((await set(both, south, OPEN)).status).toBe(403); expect((await set(both, north, OPEN)).status).toBe(201)
  await clear()
})

it("asks for the permission, and not for a role's name", async () => {
  await clear()
  const tries = async (c: Caller) => { const { status } = await set(c, north, OPEN); if (status === 201) await clear(); return status }
  for (const role of ["administrator"]) expect(await tries(await add({ shop: north, role })), role).toBe(201)
  for (const role of ["manager", "publisher", "marketing", "editor", "support", "orders"]) expect(await tries(await add({ shop: north, role })), role).toBe(403)
  const own = async (name: string, permissions: string[]) => { const { status, body } = await platform.call("POST", "/roles/save", { shop: north, name, permissions }); expect(status, JSON.stringify(body)).toBe(200); return body.id as number }
  const only = await add({ shop: north, role: "custom", custom: await own("Customers' rules", ["access.manage"]) })
  expect(await tries(only)).toBe(201); expect((await only.call("PATCH", `/shops/${north}?draft=true`, { look: { tagline: "No" }, _status: "draft" })).status).toBe(403)
  expect(await tries(await add({ shop: north, role: "custom", custom: await own("All but that", ["shop.publish", "domains.manage", "staff.manage"]) }))).toBe(403)
})

it("a suspended brand's people can look at the rules and not change them, and only the platform owner removes them", async () => {
  await clear(); await set(platform, north, OPEN)
  const { id } = await rulesOf(north), owner = await add({ shop: north, role: "owner" })
  const brand = (await platform.call("POST", "/brands", { name: "North company", contactEmail: "north@example.test" })).body.doc.id
  expect((await platform.call("PATCH", `/shops/${north}`, { brand, _status: "published" })).status).toBe(200)
  expect((await owner.call("DELETE", `/shop-access/${id}`)).status).toBe(403)
  await platform.call("PATCH", `/brands/${brand}`, { status: "suspended" })
  expect((await owner.call("GET", `/shop-access/${id}`)).status).toBe(200); expect((await owner.call("PATCH", `/shop-access/${id}`, { found: false })).status).toBeGreaterThanOrEqual(403)
  await platform.call("PATCH", `/brands/${brand}`, { status: "active" })
  expect((await owner.call("PATCH", `/shop-access/${id}`, { found: false })).status).toBe(200)
  await clear()
})

it("a copy of a shop starts without the rules of the other", async () => {
  await clear(); await set(platform, north, OPEN)
  const copy = await platform.call("POST", `/shops/${north}/duplicate?draft=true`, {}); expect(copy.status, JSON.stringify(copy.body)).toBeLessThan(300)
  expect(await rulesOf(copy.body.doc.id)).toBeUndefined(); expect((await rulesOf(north)).shop).toBe(north)
})

it("shows the form and the list to those who may, and a link in the menu", async () => {
  await clear(); await set(platform, north, OPEN)
  const owner = await add({ shop: north, role: "owner" }), orders = await add({ shop: north, role: "orders" })
  const list = await (await owner.go("/admin/collections/shop-access")).text()
  expect(list).toContain("Customers of other shops"); expect((await owner.go(`/admin/collections/shop-access/${(await rulesOf(north)).id}`)).status).toBe(200)
  expect(await (await orders.go("/admin")).text()).not.toContain("/admin/collections/shop-access")
})
