// Businesses that ask to sell in a shop or to open a store: only where it is switched on, never a flood, and gone after a while. Made-up data only.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { z } from "zod"
import { ANSWERED, joinAskSchema, UNANSWERED } from "../src/joining/shapes.js"
import { Database, Rounds } from "../src/platform/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/joining/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const person = { id: 7, name: "Kofi Helper" }, asks = (more: object = {}) => ({ request_id: randomUUID() as string, kind: "sell", business: "Secret Pots", country: "GH", email: "Ama@Example.com", sells: "Clay pots", lang: "en", ...more })
const keep = (request: object, shop = "north") => ask("ask", { do: "keep", shop, request }), takes = (sell: boolean, store: boolean, shop = "north") => ask("takes", { shop, person, sell, store })
const answer = (id: number, what: string, more: object = {}, shop = "north") => ask("answer", { shop, person, id, do: what, ...more }), all = async (shop = "north") => (await ask("list", { shop })).body.requests as { id: number; state: string }[]
const count = async () => (await db.pool.query("select count(*)::int n from joining.requests")).rows[0].n
beforeEach(async () => { await db.pool.query("truncate joining.requests, joining.shops, joining.history restart identity") })

it("takes exactly what the shop sends", async () => {
  const shop = await import(new URL("../../src/settings/joining.ts", import.meta.url).href) as { joinAskSchema: z.ZodType; UNANSWERED: number; ANSWERED: number }
  expect(z.toJSONSchema(joinAskSchema)).toEqual(z.toJSONSchema(shop.joinAskSchema)); expect([UNANSWERED, ANSWERED]).toEqual([shop.UNANSWERED, shop.ANSWERED])
})

it("answers only the dashboard, takes nothing until somebody switches it on, and only what was switched on", async () => {
  for (const what of ["ask", "list", "stores", "one", "takes", "answer", "history", "history/taken"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  expect((await ask("ask", { do: "look", shop: "north" })).body).toEqual({ takes: { sell: false, store: false } }); expect((await keep(asks())).status).toBe(404)
  await takes(true, false); expect((await keep(asks())).body).toEqual({ takes: { sell: true, store: false }, kept: true }); expect((await keep(asks({ kind: "store" }))).status).toBe(404); expect((await keep(asks(), "south")).status).toBe(404)
  await takes(false, false); expect((await keep(asks())).status).toBe(404); expect(await count()).toBe(1)
})

it("repeats nothing it can't read, and lets no web address or mark-up through", async () => {
  await takes(true, true)
  for (const wrong of [{ email: "Secret" }, { country: "Secret" }, { business: "Secret www.example.com" }, { sells: "Secret https://example.com" }, { sells: "Secret <b>" }, { business: "Secret\nPots" }, { sells: "Secret".repeat(200) }]) {
    const a = await keep(asks(wrong)); expect(a.status, JSON.stringify(wrong)).toBe(400); expect(JSON.stringify(a.body)).not.toContain("Secret")
  }
  expect(await count()).toBe(0)
})

it("keeps the same form once, and stops one address and a flood without an own word to others", async () => {
  await takes(true, true); const one = asks()
  for (const a of await Promise.all(Array.from({ length: 6 }, () => keep(one)))) expect(a.status).toBe(200)
  expect(await count()).toBe(1)
  await keep(asks({ email: "ama@example.COM" })); await keep(asks()); expect((await keep(asks())).status).toBe(429); expect((await keep(asks({ email: "kofi@example.com" }))).status).toBe(200)
  // The same number for another shop is somebody's mistake or trick.
  await takes(true, true, "south"); expect((await keep(one, "south")).status).toBe(409)
  await db.pool.query("truncate joining.requests")
  const flood = await Promise.all(Array.from({ length: 80 }, (_, i) => keep(asks({ email: `a${i}@example.com` })))); expect(flood.filter((a) => a.status === 200)).toHaveLength(60); expect(flood.filter((a) => a.status === 429)).toHaveLength(20)
  // Another shop's visitors don't notice.
  expect((await keep(asks(), "south")).status).toBe(200)
  // Days later the day's count is over, and only so many may wait.
  await db.pool.query("update joining.requests set created_at = now() - interval '2 days'"); expect((await keep(asks())).status).toBe(200)
  await db.pool.query("insert into joining.requests (shop, request_id, kind, business_name, country, email, sells, lang, created_at) select 'north', gen_random_uuid(), 'sell', 'x', 'GH', 'x', 'x', 'en', now() - interval '2 days' from generate_series(1, 239)"); expect((await keep(asks())).status).toBe(429)
})

it("shows a store's staff who wants to sell there, and the platform who wants a store of their own", async () => {
  await takes(true, true); await takes(true, true, "south"); await keep(asks()); await keep(asks({ kind: "store", email: "esi@example.com" }), "south")
  const [one] = await all(); expect(one).toMatchObject({ business: "Secret Pots", state: "waiting" }); expect(JSON.stringify(one)).not.toContain("xample"); expect(await all("south")).toEqual([])
  const { requests } = (await ask("stores", {})).body; expect(requests).toEqual([expect.objectContaining({ shop: "south", kind: "store" })])
  expect((await ask("one", { shop: "north", id: one!.id })).body).toMatchObject({ email: "Ama@Example.com", sells: "Clay pots", brand: null }); expect((await ask("one", { shop: "south", id: one!.id })).status).toBe(404)
})

it("keeps what staff decide: a yes stays, a no can still become one, and the company of the first yes stays", async () => {
  await takes(true, true); await keep(asks()); await keep(asks({ kind: "store" })); const [sell] = await all(), id = sell!.id, own = (await ask("stores", {})).body.requests[0].id as number
  expect((await answer(id, "no")).status).toBe(200); expect((await answer(id, "yes")).status).toBe(200); expect((await answer(id, "yes")).status).toBe(200); expect((await answer(id, "no")).status).toBe(409)
  expect((await answer(own, "yes")).status).toBe(400); expect((await answer(id, "yes", { brand: 5 })).status).toBe(400); await answer(own, "yes", { brand: 5 }); await answer(own, "yes", { brand: 6 }); expect((await ask("one", { shop: "north", id: own })).body).toMatchObject({ state: "yes", brand: 5 })
  expect((await answer(id, "remove", {}, "south")).status).toBe(404); await answer(id, "remove"); expect(await all()).toEqual([])
  const { lines } = (await ask("history", {})).body, words = lines.map((l: { words: string }) => l.words)
  expect(words).toEqual(["Businesses may ask to sell here and for a store of their own", `Said no to request ${id} to sell here`, `Said yes to request ${id} to sell here`, `Said yes to request ${own} to open a store`, `Deleted request ${id} to sell here`]); expect(JSON.stringify(lines)).not.toMatch(/Secret|xample/)
  expect((await ask("history/taken", { ids: lines.map((l: { id: string }) => l.id) })).status).toBe(204); expect((await ask("history", {})).body.lines).toEqual([])
})

it("deletes by itself what nobody answered for 90 days, and what was answered 30 days ago", async () => {
  await takes(true, true); for (const email of ["a@example.com", "b@example.com", "c@example.com", "d@example.com"]) await keep(asks({ email }))
  const at = (email: string, asked: number, answered: number | null) => db.pool.query("update joining.requests set created_at = now() - make_interval(days => $2), answered_at = now() - make_interval(days => $3), state = case when $3::int is null then 'waiting' else 'no' end where email = $1", [email, asked, answered])
  await at("a@example.com", 89, null); await at("b@example.com", 91, null); await at("c@example.com", 95, 29); await at("d@example.com", 40, 31)
  await on.app.get(Rounds).due("joining.old"); expect((await db.pool.query("select email from joining.requests order by 1")).rows.map((r) => r.email)).toEqual(["a@example.com", "c@example.com"])
})
