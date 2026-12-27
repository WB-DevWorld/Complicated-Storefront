// The page "Sales and profit" and writing down what a campaign cost, with the built back end beside the dashboard.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "" }
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, seller: Caller, looker: Caller, counter: Caller, southerner: Caller, north: number, south: number, n = 0
const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const add = async (name: string, shop: number, permissions: string[]) => {
  const person = board.lobby.person(name), role = await platform.call("POST", "/roles/save", { shop, name: `Role ${++n}`, permissions }); expect(role.status, JSON.stringify(role.body)).toBe(200)
  expect((await platform.call("POST", "/staff", { name, person: person.id, shops: [{ shop, role: "custom", custom: role.body.id }] })).status).toBe(201)
  return board.signIn(person)
}
const page = async (c: Caller, query = "shop=north") => { const a = await c.go(`/admin/profit?${query}`); return { status: a.status, text: (await a.text()).replace(/<(script|style|head)\b[\s\S]*?<\/\1>/g, "").replaceAll("<!-- -->", "").replace(/<[^>]+>/g, "|").replace(/[|\s]*\|[|\s]*/g, "|").replaceAll("&#x27;", "'").replaceAll("\u00a0", " ") } }
const entry = (more: object = {}) => ({ do: "write", id: randomUUID(), source: "Facebook", medium: "paid", name: "Paint Week", firstDay: day(10), lastDay: day(1), currency: "GHS", amount: "310.50", ...more })
const send = (c: Caller, body: object, shop = north) => c.call("POST", `/shops/${shop}/spending`, body)
const kept = (what: string) => board.back!.sql(what)
const lines = async (shop = north) => (await platform.call("GET", `/history?limit=100&depth=0&where[what][equals]=spending&where[shop][equals]=${shop}`)).body.docs as { words: string; who: string }[]
/** An order as `sales` keeps it: 115.00 paid, of which 15.00 is tax. */
const order = (shop: string, campaign: string | null, more: { paid?: number; currency?: string } = {}) => kept(`insert into sales.orders (id, channel, shop, placed_at, currency, cancelled, goods, delivery, tax, discount, total, paid, refunded, campaign_source, campaign_medium, campaign_name, campaign_at, read_at)
  values ('order_${++n}', 'sc_${shop}', '${shop}', now() - interval '2 days', '${more.currency ?? "GHS"}', false, 9000, 1000, 1500, 0, 11500, ${more.paid ?? 11500}, 0, ${campaign ? `'facebook', 'paid', '${campaign}', now() - interval '3 days'` : "null, null, null, null"}, now())`)

beforeAll(async () => {
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, find = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = find("north"); south = find("south")
  for (const [shop, key] of [[north, "north"], [south, "south"]] as const) expect((await platform.call("PATCH", `/shops/${shop}`, { selling: { ratesUrl: null }, connection: { salesChannelId: `sc_${key}` }, _status: "published" })).status).toBe(200)
  seller = await add("Ama Seller", north, ["reports.see", "referrals.manage", "money.see"]); looker = await add("Kofi Looker", north, ["reports.see", "money.see"]); counter = await add("Esi Counter", north, ["reports.see", "referrals.manage"]); southerner = await add("Yaw South", south, ["reports.see", "referrals.manage", "money.see"])
})
afterAll(() => board?.stop())

it("isn't there until it is switched on", async () => {
  expect((await page(platform)).status).toBe(404); expect((await send(platform, entry())).status).toBe(404)
  const home = () => platform.go("/admin").then((a) => a.text())
  expect(await home()).not.toContain("/admin/profit"); expect(kept("select count(*) from marketing.spending")).toEqual(["0"])
  settings.BACKEND_PARTS = "service profit"; await board.nextDay()
  expect(await home()).toContain("/admin/profit"); expect((await page(platform)).status).toBe(200)
})

it("says what it doesn't know, and never shows it as 0", async () => {
  const empty = (await page(seller)).text
  for (const words of ["Sales and profit of", "No orders and no spending are known", "It isn’t known whether all orders of these days are here", "Test orders are not told apart yet", "for deciding, not for the books"]) expect(empty).toContain(words)
  order("north", "paint_week"); order("north", "paint_week"); order("north", null); order("north", null, { paid: 0 }); order("south", "secret_plan")
  const { text } = await page(seller)
  expect(text).toMatch(/\|Generated\|GH₵300\.00\|/); expect(text).toMatch(/\|Attributed\|GH₵200\.00\|/); expect(text).toContain("|Profit|No figure yet|"); expect(text).toContain("|Spent on campaigns|Not known|")
  for (const words of ["Whether all orders of these days are here", "What the goods cost the shop, for 3 orders", "The fees for taking the payment, for 3 orders", "What 1 campaign cost", "|facebook / paid / paint_week|2|GH₵200.00|Not written down|", "1 order, not in the figures"]) expect(text).toContain(words)
  expect(text).not.toContain("GH₵0.00"); expect(text).not.toContain("Spent for each order"); expect(text).not.toContain("secret_plan")
})

it("writes down what a campaign cost, once, and takes it back, with a line for each in the history", async () => {
  const e = entry()
  for (let i = 0; i < 2; i++) expect((await send(seller, e)).status).toBe(200)
  expect(kept("select channel, source, medium, name, currency, amount from marketing.spending")).toEqual(["sc_north|facebook|paid|paint_week|GHS|31050"])
  const wrote = `Wrote down GHS 310.50 spent on facebook / paid / paint_week, ${day(10)} to ${day(1)} (entry ${e.id.slice(0, 8)})`
  expect(await lines()).toEqual([expect.objectContaining({ words: wrote, who: "Ama Seller" })])
  // It can't be changed, only taken back.
  const other = await send(seller, { ...e, amount: "1" }); expect(other.status).toBe(409); expect(other.body.errors[0].message).toContain("Take it back")
  const { text } = await page(looker); expect(text).toContain("|Spent on campaigns|GH₵310.50|"); expect(text).toContain("|facebook / paid / paint_week|2|GH₵200.00|GH₵310.50|"); expect(text).toContain("|Profit|No figure yet|"); expect(text).toContain("|Ama Seller|"); expect(text).not.toContain("What 1 campaign cost")
  for (let i = 0; i < 2; i++) expect((await send(counter, { do: "take-back", entry: e.id })).status).toBe(200)
  expect((await lines()).map((l) => l.words).sort()).toEqual([wrote.replace("Wrote down", "Took back"), wrote]); expect((await page(looker)).text).toMatch(/Taken back by Esi Counter/); expect((await page(looker)).text).toContain("|Spent on campaigns|Not known|")
  // A free campaign is written down with 0, and that is a cost somebody knows.
  expect((await send(seller, entry({ amount: "0" }))).status).toBe(200); expect((await page(looker)).text).toContain("|Spent on campaigns|GH₵0.00|")
})

it("refuses what doesn't fit, in words", async () => {
  const before = kept("select count(*) from marketing.spending")
  for (const [wrong, words] of [[{ source: "" }, "Say where"], [{ source: "ama@example.test" }, "doesn't fit"], [{ name: "0200000000" }, "doesn't fit"], [{ amount: "1,50" }, "with a point"], [{ amount: "-5" }, "in digits"], [{ amount: "" }, "in digits"], [{ amount: "1.505" }, "in digits"], [{ currency: "XXQ" }, "currency"], [{ firstDay: day(0) }, "before the first"], [{ firstDay: day(800) }, "a year"], [{ lastDay: "2026-02-31" }, "Choose the first"], [{ id: "1" }, "Load the page"]] as const) {
    const a = await send(seller, entry(wrong)); expect(a.status, JSON.stringify(wrong)).toBe(400); expect(a.body.errors[0].message).toContain(words); expect(JSON.stringify(a.body)).not.toMatch(/ama@|0200000000/)
  }
  expect((await send(seller, { do: "change" })).status).toBe(400)
  expect((await seller.go(`/api/shops/${north}/spending`, { method: "POST", body: JSON.stringify(entry()), headers: { origin: "https://elsewhere.test" } })).status).toBe(401)
  expect(kept("select count(*) from marketing.spending")).toEqual(before)
})

it("gives each person only what they may see and do", async () => {
  const e = entry({ name: "only_north" }); expect((await send(seller, e)).status).toBe(200)
  // Whoever only looks has no form and can't send one.
  expect((await page(looker)).text).not.toContain("Write down what a campaign cost"); expect((await send(looker, entry())).status).toBe(403); expect((await send(looker, { do: "take-back", entry: e.id })).status).toBe(403)
  // Without the right to see amounts of orders: how many, and what was spent.
  const { text } = await page(counter); expect(text).toContain("|Paid orders|3|"); expect(text).toContain("|Spent on campaigns|GH₵310.50|"); expect(text).not.toMatch(/GH₵[123]00\.00|\|Profit\||\|Generated\|/); expect(await (await counter.go("/admin/profit?shop=north")).text()).not.toMatch(/\b[23]00\.00/)
  // Another shop: the page shows their own, and its addresses say the same as for a shop that isn't there.
  const theirs = (await page(southerner)).text; expect(theirs).toContain("secret_plan"); expect(theirs).not.toMatch(/north/i)
  const [there, nowhere] = [await send(southerner, entry()), await send(southerner, entry(), 99999)]; expect(there.status).toBe(403); expect(there).toEqual(nowhere)
  const taken = await send(southerner, { do: "take-back", entry: e.id }, south), none = await send(southerner, { do: "take-back", entry: randomUUID() }, south); expect(taken.status).toBe(404); expect(taken).toEqual(none)
  expect(await lines(south)).toEqual([]); expect((await fetch(new URL(`/api/shops/${north}/spending`, (await import("./start")).ORIGIN), { method: "POST", body: "{}" })).status).toBe(401)
})

it("refuses a channel that two shops share, because nobody could tell whose sales they are", async () => {
  const channel = (id: string) => platform.call("PATCH", `/shops/${south}`, { selling: { ratesUrl: null }, connection: { salesChannelId: id }, _status: "published" })
  expect((await channel("sc_north")).status).toBe(200)
  const { text } = await page(southerner, "shop=south"); expect(text).toContain("shares its sales channel"); expect(text).not.toContain("paint_week"); expect((await send(southerner, entry(), south)).status).toBe(409)
  expect((await channel("sc_south")).status).toBe(200)
})

it("says so while the back end is away, writes no line then, and goes on afterwards", async () => {
  const before = (await lines()).length, e = entry({ name: "later" }); await board.back!.away()
  const { status, text } = await page(seller); expect(status).toBe(200); expect(text).toContain("The numbers can't be reached right now"); expect(text).not.toContain("|Generated|")
  expect((await send(seller, e)).status).toBe(503); expect(await lines()).toHaveLength(before)
  await board.back!.starts(); expect((await send(seller, e)).status).toBe(200); expect(await lines()).toHaveLength(before + 1)
})
