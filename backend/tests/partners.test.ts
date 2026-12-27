// Referral partners and the orders they brought. The staff's pages over it are tested in dashboard/tests/partners.test.ts.
import { afterAll, beforeAll, expect, it } from "vitest"
import { Database, Events } from "../src/platform/index.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/partners/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const person = { id: 7, name: "Efua Helper" }, act = (what: string, body: object, shop = "north") => ask(what, { shop, person, ...body })
const report = async (more: object = {}) => (await ask("report", { shop: "north", channel: "sc_one", unmarked: true, from: new Date(Date.now() - 86_400_000).toISOString(), ...more }))
const soon = () => new Date(Date.now() + 60_000).toISOString()
const order = async (id: string, code: string | null, more: Record<string, unknown> = {}) => { on.medusa.orders.set(id, orderOf(id, { created_at: soon(), metadata: { storefront: "north", ...(code ? { referral_code: code } : {}) }, ...more })); await on.notice("order.placed", id) }
const work = async () => { const events = on.app.get(Events); while (await events.runOne()); }

it("answers only the dashboard, and never repeats what was typed in a refusal", async () => {
  for (const what of ["list", "make", "change", "remove", "report", "history", "history/taken"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  const wrong = await act("make", { name: "Ama Secret", more: "Secret" }); expect(wrong.status).toBe(400); expect(JSON.stringify(wrong.body)).not.toContain("Secret")
})

it("makes a code or takes the typed one, once in each shop, and says why not", async () => {
  expect((await act("make", { name: "Ama" })).body.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
  // Two colleagues at the same moment.
  expect((await Promise.all([1, 2, 3].map(() => act("make", { name: "Kofi Secret", code: " kofi2345 ", email: "Kofi@Example.test" })))).map((a) => a.status).sort()).toEqual([200, 409, 409])
  expect((await act("make", { name: "Kofi", code: "KOFI2345" }, "south")).status).toBe(200)
  for (const more of [{ code: "AMA" }, { code: "AMA-2027" }, { name: " " }, { name: "x".repeat(121) }, { email: "nobody" }, { until: "2026-02-30" }, { note: "x".repeat(1001) }]) expect(await act("make", { name: "Ama", ...more }), JSON.stringify(more)).toEqual({ status: 400, body: { error: expect.any(String) } })
  expect((await act("make", {})).status).toBe(400)
  expect((await ask("list", { shop: "north" })).body.partners).toHaveLength(2)
})

it("changes only what came, and only in the partner's own shop", async () => {
  expect((await act("change", { code: "KOFI2345", until: "2026-12-20", note: "Paid by the month" }, "south")).status).toBe(200)
  expect((await ask("list", { shop: "south" })).body.partners).toMatchObject([{ name: "Kofi", until: "2026-12-20", note: "Paid by the month" }])
  expect((await act("change", { code: "KOFI2345", until: null }, "south")).status).toBe(200)
  expect((await ask("list", { shop: "north" })).body.partners.find((p: { code: string }) => p.code === "KOFI2345")).toMatchObject({ name: "Kofi Secret", email: "Kofi@Example.test", until: null, note: null })
  for (const what of ["change", "remove"]) expect(await act(what, { code: "KOFI2345" }, "east")).toEqual({ status: 404, body: { error: "This shop has no partner with this code." } })
  expect((await act("remove", { code: "KOFI2345" }, "south")).status).toBe(200); expect((await ask("list", { shop: "south" })).body.partners).toEqual([])
  const { lines } = (await ask("history", {})).body
  expect(lines.filter((l: { shop: string }) => l.shop === "south").map((l: { words: string }) => l.words)).toEqual(["Made the referral code KOFI2345", "Set 2026-12-20 as the last day of the referral code KOFI2345", "Took the last day off the referral code KOFI2345", "Deleted the referral code KOFI2345"])
  expect(lines[0]).toMatchObject({ staff: 7, who: "Efua Helper", what: "referrals" }); expect(JSON.stringify(lines)).not.toMatch(/Secret|Example/)
  expect((await ask("history/taken", { ids: lines.map((l: { id: string }) => l.id) })).status).toBe(204); expect((await ask("history", {})).body.lines).toEqual([])
})

it("sorts the orders of a code, and asks Medusa for the emails without keeping one", async () => {
  const code = "KOFI2345"
  await order("paid", code); await order("open", code, { payment_status: "not_paid" }); await order("gone", code, { status: "canceled" }); await order("back", code, { payment_status: "refunded" })
  await order("part", code, { payment_collections: [{ captured_amount: 114.6, refunded_amount: 20 }] }); await order("judge", code, { payment_status: "requires_action" }); await order("own", code, { email: " kofi@example.TEST" })
  await order("early", code, { created_at: new Date(Date.now() - 3600_000).toISOString() }); await order("made_up", "NOBODY22"); await order("plain", null)
  await order("other", code, { metadata: { storefront: "south", referral_code: code } }); await order("nameless", code, { metadata: { referral_code: code } }); await order("elsewhere", code, { sales_channel_id: "sc_two" })
  await work()
  const { status, body } = await report()
  expect(status).toBe(200); expect(body).toMatchObject({ known: 11, unknown: 2, ordersUntil: null })
  expect(Object.fromEntries(body.orders.map((o: { id: string; fate: string }) => [o.id, o.fate]))).toEqual({ paid: "paid", open: "waiting", gone: "lost", back: "lost", part: "look", judge: "look", own: "own", nameless: "paid" })
  expect(body.orders.find((o: { id: string }) => o.id === "paid")).toEqual({ id: "paid", number: 41, at: expect.any(String), code, status: "pending", payment: "captured", fate: "paid", currency: "ghs", goods: 75 })
  expect((await report({ unmarked: false })).body.orders).toHaveLength(7); expect((await report({ shop: "south" })).body.orders).toEqual([])
  // Another email of the partner holds for the orders that are there already.
  await act("change", { code, email: "somebody@example.com" }); expect((await report()).body.orders.filter((o: { fate: string }) => o.fate === "own")).toHaveLength(7)
  expect(JSON.stringify((await db.pool.query("select * from sales.orders")).rows)).not.toMatch(/example\.(test|com)/i)
  // Nobody can tell whose orders they are, so there is no report instead of one that counts too much.
  on.medusa.away = true; expect((await report()).status).toBe(500); on.medusa.away = false
})

it("lets no other area read who the partners are", async () => {
  for (const area of ["sales", "measuring", "service", "marketing", "insight"] as const) await expect(db.as(area, (tx) => tx.query("select * from partners.partners"))).rejects.toThrow(/permission denied/)
})
