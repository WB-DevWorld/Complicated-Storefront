// The page "What sells": sales, stock, wishes and searches of one shop, with the built back end beside the dashboard.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "" }
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, manager: Caller, looker: Caller, southerner: Caller, north: number, south: number, n = 0
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const add = async (name: string, shop: number, permissions: string[]) => {
  const person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${++n}`, permissions }); expect(role.status, JSON.stringify(role.body)).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const page = async (c: Caller, query = "shop=north") => { const a = await c.go(`/admin/goods?${query}`); return { status: a.status, text: (await a.text()).replace(/<(script|style|head)\b[\s\S]*?<\/\1>/g, "").replaceAll("<!-- -->", "").replace(/<[^>]+>/g, "|").replace(/[|\s]*\|[|\s]*/g, "|").replaceAll("&#x27;", "'").replaceAll("\u00a0", " ") } }
const back = (what: string) => board.back!.sql(what)
/** A kind of a product as `stock` keeps it. */
const kind = (channel: string, product: string, variant: string, title: string, more: { counted?: boolean; available?: number | null; placed?: boolean; seen?: boolean } = {}) => back(`insert into stock.variants values ('${channel}', '${product}', '${variant}', '${title}', '${product}', true, now() - interval '400 days', '{Paint}', ${variant ? `'Size ${variant}'` : "null"}, null, ${more.counted ?? true}, false, ${more.placed ?? true}, ${more.available === undefined ? 10 : more.available}, current_date - 60, ${more.seen ?? true})`)
const count = async (shop: string, ago: number, sold: Record<string, number>, emptyFor: Record<string, number> = {}) =>
  expect((await fetch(`${ORIGIN}/totals`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ batch: randomUUID(), totals: [{ shop, day: day(ago), country: "gh", steps: { visit: 1 }, sources: {}, emptyFor, sold }] }) })).ok).toBe(true)

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null, measure: true }, support: { on: true, list: true, wanted: true }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
  manager = await add("Ama Manager", north, ["reports.see", "money.see", "products.see", "wants.manage"]); looker = await add("Kofi Looker", north, ["reports.see"]); southerner = await add("Yaw South", south, ["reports.see", "products.see"])
})
afterAll(() => board?.stop())

it("isn't there until it is switched on, and says nothing is known before it is", async () => {
  expect((await page(platform)).status).toBe(404); expect(await (await platform.go("/admin")).text()).not.toContain("/admin/goods"); expect(back("select count(*) from stock.channels")).toEqual(["0"])
  settings.BACKEND_PARTS = "goods"; await board.nextDay()
  expect(await (await platform.go("/admin")).text()).toContain("/admin/goods")
  const { status, text } = await page(manager); expect(status).toBe(200)
  for (const words of ["What sells in", "|Products on sale|Not known|", "|Sold out|Not known|", "Stock was not read from Medusa so far", "What they brought isn’t known here yet"]) expect(text).toContain(words)
  // From now on its stock is read.
  expect(back("select channel from stock.channels")).toEqual(["sc_north"])
})

it("shows what sells, what is missing, what is slow and what is odd", async () => {
  back("update stock.channels set read_at = now(); insert into stock.days values ('sc_north', current_date - 1), ('sc_north', current_date - 2); insert into stock.out_days values ('sc_north', 'b1', current_date - 1)")
  kind("sc_north", "prod_a", "a1", "White paint"); kind("sc_north", "prod_a", "a2", "White paint", { counted: false, available: null }); kind("sc_north", "prod_b", "b1", "Angle grinder", { available: 0 }); kind("sc_north", "prod_c", "c1", "Old lamp", { available: 77 }); kind("sc_north", "prod_d", "", "Bare shelf", { counted: false, available: null, placed: false, seen: false }); kind("sc_north", "prod_e", "e1", "Long ladder", { available: 0 })
  back("insert into stock.channels (channel, read_at) values ('sc_south', now())"); kind("sc_south", "prod_s", "s1", "Secret goods")
  await count("north", 2, { prod_a: 12, prod_b: 3, prod_gone: 1 }, { "garden hose": 4, "ama mensah": 1 }); await count("north", 35, { prod_b: 5 }); await count("north", 0, { prod_a: 500 }); await count("south", 2, { prod_s: 900 })
  for (const who of ["one", "two"]) expect((await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "new", shop: "north", same: who.padEnd(43, "x"), kind: "wanted", topic: "product", name: `Esi ${who}`, email: `${who}@example.test`, words: "Tell me when it is back", lang: "en", country: "gh", product: { handle: "ladder", title: "Long ladder" }, wanted: { missing: "back", title: "Long ladder", handle: "ladder", product: "prod_e", variant: "e1", quantity: 2, buyer: "retail", quiet: true } }) })).status).toBe(200)
  const { text } = await page(manager)
  for (const words of ["|Pieces sold|16|5 in the 30 days before|", "|Products on sale|5|", "|Sold out|3|", "|White paint|12|0|In stock|", "|Angle grinder|3|5|Sold out|", "Not in the shop any more|(prod_gone)|1|", "|Angle grinder|All of it|3|5|0|1 of 2|", "|Long ladder|All of it|0|0|2|0 of 2|", "Stock was looked at on 2 of these 30 days", "|Old lamp|0|77|None sold|",
    "|Bare shelf|It is on sale and has no variant", "|White paint|Some variants are counted and these are not, so they never sell out: Size a2|", "|Paint|15|", "|garden hose|4|", "|Long ladder|2 customers|4 pieces|", "Stock is what Medusa said on"]) expect(text, words).toContain(words)
  expect(text).not.toMatch(/ama mensah|Secret goods|Esi|example\.test|Brought|GH₵/); expect((await page(manager, "shop=north&days=7")).text).toContain("|Pieces sold|16|0 in the 7 days before|")
})

it("gives each person only what they may see", async () => {
  // Without the products and the wishes: that something is sold out, but not how much there is or who waits.
  const { text } = await page(looker); expect(text).toContain("|White paint|12|0|In stock|"); expect(text).toContain("|Old lamp|0|"); expect(text).not.toMatch(/\b77\b|None sold|Customers waiting|What customers ask for|2 customers/); expect(text).not.toContain("Long ladder")
  expect(await (await looker.go("/admin/goods?shop=north")).text()).not.toMatch(/\b77\b|shop-products\?/)
  const theirs = (await page(southerner)).text; expect(theirs).toContain("Secret goods"); expect(theirs).not.toMatch(/White paint|garden hose/)
})

it("refuses a channel that two shops share, and says so while the back end is away", async () => {
  const channel = (id: string) => platform.call("PATCH", `/shops/${south}`, { selling: { ratesUrl: null }, connection: { salesChannelId: id }, _status: "published" })
  expect((await channel("sc_north")).status).toBe(200); const { text } = await page(southerner, "shop=south"); expect(text).toContain("shares its sales channel"); expect(text).not.toContain("White paint")
  expect((await channel("sc_south")).status).toBe(200)
  await board.back!.away(); const gone = await page(manager); expect(gone.status).toBe(200); expect(gone.text).toContain("The numbers can't be reached right now"); expect(gone.text).not.toContain("Sells best")
  await board.back!.starts(); expect((await page(manager)).text).toContain("|White paint|12|0|")
})
