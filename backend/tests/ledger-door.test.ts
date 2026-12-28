// The ledger's addresses for real people, and its tables for a business that reaches for another's rows.
import { randomUUID } from "node:crypto"
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest"
import type { PlaceId, Whom } from "../src/platform/index.js"
import { type Right, Rights } from "../src/registry/index.js"
import { BACKEND_KEY } from "./start.js"
import { twoShops } from "./two-shops.js"

let two: Awaited<ReturnType<typeof twoShops>>, rights: Rights
const [seller, clerk, second, boss] = Array.from({ length: 4 }, () => randomUUID()) as [string, string, string, string]
beforeAll(async () => {
  two = await twoShops(); rights = two.on.app.get(Rights)
  const store = { store: two.whom.north.store }, give = (who: string, all: Right[]) => rights.give(who, store, { rights: all }, "test")
  await rights.give(seller, { place: two.made.north.seller as PlaceId }, { owner: true }, "test"); await give(clerk, ["money.see", "payouts.propose"]); await give(second, ["payouts.approve"])
})
afterAll(() => two.on.stop())
afterEach(() => { vi.unstubAllEnvs() })
async function as(person: string, what: string, body: object) {
  const a = await fetch(`${two.on.address}/ledger/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json", "x-person": person }, body: JSON.stringify(body) }), text = await a.text()
  return { status: a.status, body: text ? JSON.parse(text) : null }
}

it("shows a seller their own money, and lets them decide nothing", async () => {
  const { seller: place, payout } = two.made.north, store = two.whom.north.store, id = payout
  expect((await as(seller, "balances", { at: { place } })).body).toEqual({ test: true, store: null, plan: null, sellers: [expect.objectContaining({ place, balance: 0, onItsWay: 900 })], name: "north", names: { [place]: "Hello" }, may: [] })
  expect((await as(seller, "statement", { at: { place } })).body.lines.map((l: { what: string; amount: number }) => [l.what, l.amount])).toEqual([["set_aside", -900], ["sale", 900]])
  const [mine] = (await as(seller, "payouts", { at: { place } })).body.payouts; expect(mine).toMatchObject({ id, state: "proposed" }); expect(mine).not.toHaveProperty("proposedBy")
  for (const [what, body] of Object.entries({ balances: { at: { store } }, "payouts/approve": { store, id }, "payouts/propose": { store, id: randomUUID(), place, currency: "GHS" }, corrections: { store }, rules: { store }, compared: {} })) expect((await as(seller, what, body)).status, what).toBe(404)
})

it("lets each of the store's people do what they were given", async () => {
  const { seller: place, payout: id } = two.made.north, store = two.whom.north.store
  expect((await as(clerk, "balances", { at: { store } })).body).toMatchObject({ store: [{ currency: "GHS", balance: 100 }], sellers: [{ place }], names: { [place]: "Hello" }, may: ["payouts.propose"] })
  // The store's people read a seller's statement through their store, and none of a seller in another.
  expect((await as(clerk, "statement", { at: { store, place } })).body.lines).toHaveLength(2); expect((await as(clerk, "statement", { at: { store, place: two.made.south.seller } })).body.lines).toEqual([]); expect((await as(clerk, "statement", { at: { place } })).status).toBe(404); expect((await as(seller, "statement", { at: { store, place } })).status).toBe(404)
  expect((await as(clerk, "payouts/approve", { store, id })).status).toBe(403); expect((await as(second, "payouts/propose", { store, id: randomUUID(), place, currency: "GHS" })).status).toBe(403); expect((await as(second, "balances", { at: { store } })).status).toBe(403)
  expect((await as(second, "payouts/approve", { store, id })).body).toMatchObject({ state: "approved", approvedBy: second })
  expect((await as(second, "payouts/paid", { store, id, reference: "BANK-9" })).body).toMatchObject({ state: "paid", reference: "BANK-9" })
  // A number that is taken by somebody whom this one can't see.
  expect(await as(clerk, "payouts/propose", { store, id: two.made.south.payout, place, currency: "GHS" })).toMatchObject({ status: 409 })
})

it("lets nobody decide about money for a seller they work for, whatever else they may do", async () => {
  const place = two.made.south.seller as PlaceId, store = two.whom.south.store, id = two.made.south.payout, both = randomUUID(), of = await rights.must(two.owners.south, "sellers.see", { store }), fix = randomUUID(); expect(of.store).toBe(store)
  await rights.give(both, { store }, { rights: ["money.see", "payouts.approve", "ledger.correct"] }, "test"); await rights.give(both, { place }, { rights: ["offers.see"] }, "test")
  expect((await as(two.owners.south, "corrections/ask", { store, id: fix, place, currency: "GHS", amount: 500, why: "Broken goods" })).status).toBe(200)
  const no = { status: 403, body: expect.objectContaining({}) }
  expect(await as(both, "payouts/approve", { store, id })).toMatchObject(no); for (const yes of [true, false]) expect(await as(both, "corrections/decide", { store, id: fix, yes })).toMatchObject(no)
  const other = randomUUID(); await rights.give(other, { store }, { rights: ["payouts.approve"] }, "test"); expect((await as(other, "payouts/approve", { store, id })).status).toBe(200)
  expect(await as(both, "payouts/paid", { store, id, reference: "BANK-1" })).toMatchObject(no); expect((await two.db.pool.query("select state from ledger.payouts where id = $1", [id])).rows[0].state).toBe("approved")
  // The platform's own staff too.
  await rights.take(both, { store }, "test"); vi.stubEnv("OWNER_PERSON_ID", both); expect((await as(both, "payouts/paid", { store, id, reference: "BANK-1" })).status).toBe(403)
  vi.unstubAllEnvs(); expect((await as(other, "payouts/paid", { store, id, reference: "BANK-1" })).status).toBe(200)
})

it("leaves the rules and the comparison to the platform's own staff", async () => {
  const store = two.whom.north.store; vi.stubEnv("OWNER_PERSON_ID", boss)
  expect((await as(two.owners.north, "rules", { store })).body).toMatchObject({ rules: { way: "later" }, may: false }); for (const [what, body] of [["rules/set", { store, rules: {} }], ["compared", {}], ["compared/explain", { id: "1", words: "Because" }]] as const) expect((await as(two.owners.north, what, body)).status, what).toBe(404)
  expect((await as(boss, "rules/set", { store, rules: { feeBearer: "sellers" } })).status).toBe(204); expect((await as(boss, "rules", { store })).body).toMatchObject({ rules: { way: "divided", feeBearer: "sellers" }, may: true })
  // Two people at once: whoever looked at older rules has to look again. The same rules once more leave no second row.
  const rows = async () => (await two.db.pool.query("select 1 from ledger.rules where store = $1", [store])).rowCount, before = await rows()
  expect(await as(boss, "rules/set", { store, rules: { way: "later" }, was: {} })).toMatchObject({ status: 409 }); expect((await as(boss, "rules/set", { store, rules: { feeBearer: "sellers" }, was: { feeBearer: "sellers" } })).status).toBe(204); expect(await rows()).toBe(before)
  expect((await as(boss, "rules/set", { store, rules: { leastPayout: 5000 }, was: { feeBearer: "sellers" } })).status).toBe(204); expect((await as(boss, "rules", { store })).body.rules).toMatchObject({ feeBearer: "store", leastPayout: 5000 })
  expect((await as(boss, "compared", {})).body).toEqual({ looks: [], differences: [] })
  // Of the platform's staff only those who were given money to see, and to correct.
  const [ratings, looks] = [randomUUID(), randomUUID()] as [string, string]; await rights.staff(ratings, ["ratings.moderate"], boss); await rights.staff(looks, ["money.see"], boss); const words = { id: "1", words: "Because" }
  expect([(await as(ratings, "compared", {})).status, (await as(ratings, "compared/explain", words)).status, (await as(looks, "compared", {})).status, (await as(looks, "compared/explain", words)).status]).toEqual([403, 403, 200, 403])
})

it("keeps every table's rows to those whom they are about", async () => {
  const names = (await two.db.pool.query<{ name: string }>("select c.relname name from pg_class c where c.relnamespace = 'ledger'::regnamespace and c.relkind = 'r' order by 1")).rows.map((r) => r.name), only = ["differences", "looks"]
  for (const name of names) {
    const all = (whom: Whom) => two.db.within(whom, "ledger", (tx) => tx.query<{ row: string }>(`select t::text as row from ledger.${name} t order by 1`)), north = await all(two.whom.north), south = await all(two.whom.south)
    expect([north.length > 0, south.length > 0], `${name}: add rows in two-shops.ts`).toEqual(only.includes(name) ? [false, false] : [true, true])
    expect(north.filter((r) => south.some((s) => s.row === r.row)), name).toEqual([])
    for (const row of north) expect(row.row, name).not.toContain(two.whom.south.store)
    // Without a where it reaches none of the other's, whether Postgres refuses it or finds none.
    for (const sql of [`delete from ledger.${name}`, `update ledger.${name} set ${name === "looks" ? "test = test" : "store = store"}`]) await two.db.within(two.whom.north, "ledger", async (tx) => { await tx.query(sql); throw new Error("undo") }).catch((e: Error) => { if (!/undo|permission denied|only ever added|foreign key/.test(e.message)) throw e })
    expect(await all(two.whom.south), name).toEqual(south)
  }
  const planted = `insert into ledger.rules (business, store, rules, written_by) values ('${two.whom.south.business}', '${two.whom.south.store}', '{}', 'x')`
  await expect(two.db.within(two.whom.north, "ledger", (tx) => tx.query(planted))).rejects.toThrow(/row-level security/)
})
