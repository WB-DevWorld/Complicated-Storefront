// One person's data, made up: found, shown and erased in the dashboard's own lists and in the built back end beside it. Only the platform's owner, and only what is theirs.
import { createHash } from "node:crypto"
import { createServer } from "node:http"
import { afterAll, beforeAll, expect, it } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
type Held = { what: string; shop: string | null; stays: { why: string; again: boolean } | null; facts: Record<string, unknown> }
type Areas = Record<string, { print: string; held: Held[] }>
const settings: Record<string, string> = { BACKEND_PARTS: "" }
let board: Awaited<ReturnType<typeof startDashboard>>, platform: Caller, seller: Caller, north: number, south: number
/** All that Medusa is asked here: whose email stands on which order. It searches loosely, as the real one does. */
const ORDERS = [["order_1", 1001, "ama@example.test"], ["order_2", 1002, "grandama@example.test"]].map(([id, display_id, email]) => ({ id, display_id, email, sales_channel_id: "sc_north", created_at: "2026-12-01T10:00:00.000Z", metadata: { storefront: "north" } }))
const medusa = createServer((ask, answer) => { const q = new URL(ask.url!, "http://x").searchParams.get("q") ?? "", orders = ORDERS.filter((o) => String(o.email).includes(q)); answer.setHeader("content-type", "application/json").end(JSON.stringify({ orders, count: orders.length, offset: 0, limit: 100 })) })
const print = (x: string) => createHash("sha256").update(x).digest("base64url")
const write = async (words: string, more: object = {}) => {
  const a = await fetch(`${ORIGIN}/requests`, { method: "POST", headers: { authorization: `Bearer ${KEY}` }, body: JSON.stringify({ do: "new", shop: "north", same: print(words), kind: "question", topic: "product", name: "Ama Made Up", email: "Ama@Example.test", words, lang: "en", country: "gh", ...more }) })
  expect(a.status).toBe(200); return (await a.json()).talk.ref as string
}
const find = async (of: object) => { const a = await platform.call("POST", "/privacy/find", of); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body as { areas: Areas; orders: unknown[] } }
const erase = async (of: object, areas: Areas) => { const a = await platform.call("POST", "/privacy/erase", { ...of, prints: Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, v.print])) }); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body.areas as Record<string, { gone: number; stays: Held[] } | { failed: string }> }
const ama = { email: " AMA@example.test " }

beforeAll(async () => {
  await new Promise<void>((done) => medusa.listen(0, "127.0.0.1", done)); Object.assign(settings, { MEDUSA_URL: `http://127.0.0.1:${(medusa.address() as { port: number }).port}`, MEDUSA_ADMIN_KEY: KEY })
  board = await startDashboard(settings, true); platform = await board.signIn(board.owner)
  const { docs } = (await platform.call("GET", "/shops?draft=true&depth=0")).body, id = (key: string) => docs.find((s: { key: string }) => s.key === key).id
  north = id("north"); south = id("south")
  for (const s of [north, south]) expect((await platform.call("PATCH", `/shops/${s}`, { selling: { ratesUrl: null }, support: { on: true, list: true }, _status: "published" })).status).toBe(200)
  const person = board.lobby.person("Efe Seller"); expect((await platform.call("POST", "/staff", { name: "Efe Seller", person: person.id, email: "efe@example.test", shops: [{ shop: north, role: "owner" }] })).status).toBe(201)
  seller = await board.signIn(person)
})
afterAll(async () => { await board?.stop(); medusa.close() })

it("isn't there until it is switched on, and then only for the platform's owner", async () => {
  expect((await platform.call("POST", "/privacy/find", ama)).status).toBe(404); expect((await platform.go("/admin/privacy")).status).toBe(404); expect(await (await platform.go("/admin")).text()).not.toContain("/admin/privacy")
  settings.BACKEND_PARTS = "privacy"; await board.nextDay()
  const page = await platform.go("/admin/privacy"), text = await page.text(); expect(page.status).toBe(200); for (const words of ["Whose data?", "First make sure who asks", "Copies of the databases"]) expect(text).toContain(words)
  expect(page.headers.get("cache-control")).toContain("no-store"); expect(await (await platform.go("/admin")).text()).toContain("/admin/privacy")
  // Even the owner of a shop sees nothing of it.
  expect((await seller.go("/admin/privacy")).status).toBe(404); expect(await (await seller.go("/admin")).text()).not.toContain("/admin/privacy")
  for (const what of ["find", "erase"]) { expect((await seller.call("POST", `/privacy/${what}`, ama)).status).toBe(404); expect((await fetch(`${ORIGIN}/api/privacy/${what}`, { method: "POST", headers: { origin: ORIGIN }, body: "{}" })).status).toBe(401) }
  for (const of of [{}, { email: "ama" }, { phone: "4567" }, { person: "ama" }, { email: ["a@b.test"] }]) expect((await platform.call("POST", "/privacy/find", of)).status).toBe(400)
})

it("finds and erases what the dashboard itself keeps, of this person alone", async () => {
  const mine = await write("Is it blue?"), other = await write("Is it red?", { name: "Kofi Made Up", email: "kofi@example.test", phone: "+233 20 111 2222" }), there = await write("Is it green?", { shop: "south" })
  expect((await platform.call("POST", "/referrers", { shop: north, name: "Ama Made Up", email: "ama@example.test", note: "A cousin" })).status).toBe(201)
  // A whole number however it is typed, and never the end of one.
  for (const phone of ["0201112222", "00233201112222"]) expect((await find({ phone })).areas.dashboard!.held.map((h) => h.facts.number)).toEqual([other])
  expect((await find({ phone: "1112222" })).areas.dashboard!.held).toEqual([])
  expect((await find({ ...ama, shop: "south" })).areas.dashboard!.held.map((h) => h.facts.number)).toEqual([there])
  const { areas, orders } = await find(ama), own = areas.dashboard!.held; expect(Object.keys(areas).sort()).toEqual(["dashboard", "joining", "messages", "opening", "partners", "parts", "registry", "sellers", "service"])
  expect(own.map((h) => h.what)).toEqual(["A question, return or wish", "A question, return or wish", "A referral partner"]); expect(JSON.stringify(own)).toMatch(/Is it blue\?.*A cousin/); expect(JSON.stringify(own)).not.toMatch(/Kofi/)
  expect(orders).toMatchObject([{ number: 1001, shop: "north" }])
  // They write once more meanwhile: nobody erases what they did not see.
  const late = await write("And in yellow?"); expect((await erase(ama, areas)).dashboard).toEqual({ failed: "Something changed here since you looked. Look again, and then decide." }); expect(board.sql("select count(*) from requests")).toEqual(["4"])
  expect((await erase(ama, (await find(ama)).areas)).dashboard).toEqual({ gone: 4, stays: [] })
  expect(board.sql("select ref from requests")).toEqual([other]); expect(board.sql("select count(*) from request_messages")).toEqual(["1"]); expect(board.sql("select count(*) from referrers")).toEqual(["0"]); expect([mine, late]).not.toContain(other)
  // Pressed again, there is nothing left, and nothing breaks.
  expect((await erase(ama, (await find(ama)).areas)).dashboard).toEqual({ gone: 0, stays: [] })
  // The history says that it was done and never of whom.
  const said = board.sql("select words from history where what = 'privacy'").join("\n"); expect(said).toContain("Erased what is kept of one person: 4 things"); expect(said).not.toMatch(/ama|kofi|@|233/i)
})

it("keeps a return that is under way, and says who still works here", async () => {
  const ref = await write("It is broken"); board.sql(`update requests set kind = 'return', stage = 'agreed' where ref = '${ref}'`)
  const seen = (await find(ama)).areas; expect(seen.dashboard!.held).toMatchObject([{ stays: { again: true } }])
  expect((await erase(ama, seen)).dashboard).toMatchObject({ gone: 0, stays: [{ facts: { number: ref } }] }); expect(board.sql(`select name from requests where ref = '${ref}'`)).toEqual(["Ama Made Up"])
  board.sql(`update requests set state = 'closed' where ref = '${ref}'`); expect((await erase(ama, (await find(ama)).areas)).dashboard).toMatchObject({ gone: 1 })
  const efe = (await find({ email: "efe@example.test" })).areas; expect(efe.dashboard!.held).toMatchObject([{ what: "Works in this dashboard", stays: { again: true } }]); await erase({ email: "efe@example.test" }, efe)
  expect((await seller.go("/admin")).status).toBe(200)
})

it("after a move it empties the old copy too, and the move still counts", async () => {
  const ref = await write("Before the move"); expect((await platform.call("POST", "/referrers", { shop: north, name: "Ama Made Up", email: "ama@example.test", note: "A cousin" })).status).toBe(201)
  settings.BACKEND_PARTS = "privacy service partners move"; await board.nextDay()
  const { areas } = await find(ama); expect(areas.service!.held).toMatchObject([{ facts: { number: ref } }]); expect(areas.partners!.held).toHaveLength(1); expect(areas.dashboard!.held.map((h) => h.what)).toEqual(["The old copy of a question, return or wish", "The old copy of a referral partner"])
  const done = await erase(ama, areas); for (const area of ["service", "partners", "dashboard"]) expect(done[area], area).not.toHaveProperty("failed")
  expect(done.dashboard).toEqual({ gone: 2, stays: [] })
  for (const table of ["requests", "request_messages", "referrers"]) expect(board.sql(`select to_jsonb(t) from ${table} t`).join("\n")).not.toMatch(/ama|before the move|cousin/i)
  // Started again without `move`, the lists over there are still the right ones.
  settings.BACKEND_PARTS = "privacy service partners"; await board.nextDay()
  expect((await platform.call("GET", `/shops/${north}/requests?view=waiting`)).body.list.map((r: { ref: string }) => r.ref)).not.toContain(ref); await write("After the move", { email: "yaw@example.test" }); expect(board.back!.sql("select count(*) from requests where email = 'yaw@example.test'")).toEqual(["1"])
  for (const { held } of Object.values((await find(ama)).areas)) expect(held).toEqual([])
})

it("gives no half answer while the back end is away", async () => {
  await board.back!.away(); expect((await platform.call("POST", "/privacy/find", ama)).status).toBe(503); expect((await platform.call("POST", "/privacy/erase", { ...ama, prints: {} })).status).toBe(503); await board.back!.starts()
})
