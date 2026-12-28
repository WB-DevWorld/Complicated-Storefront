import "reflect-metadata"
import { randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest"
import { Compare } from "../src/ledger/compare.js"
import { type Ask, type Division, Ledger, orderPaid, partClosed, partDelivered, partHeld, partRefunded, Payouts, type Rules, type Terms } from "../src/ledger/index.js"
import { Paystack, paystackNow } from "../src/ledger/paystack.js"
import { spread, takenOf, USUAL } from "../src/ledger/shares.js"
import { Database, Events, type Event, Rounds, type Whom } from "../src/platform/index.js"
import { chargeMade, chargeSettled } from "../src/plans/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { freshDatabase } from "./start.js"

let fresh: Awaited<ReturnType<typeof freshDatabase>>, db: Database, events: Events, registry: Registry, ledger: Ledger, payouts: Payouts, compare: Compare
beforeAll(async () => {
  fresh = await freshDatabase(); process.env.DATABASE_URL = fresh.url
  db = new Database(); events = new Events(db); registry = new Registry(db, events); ledger = new Ledger(db, events, registry); payouts = new Payouts(db, registry, events, new Rights(db, registry)); compare = new Compare(db, new Rounds(db), ledger)
  ledger.onModuleInit()
})
afterAll(async () => { await db.onApplicationShutdown(); await fresh.drop() })
afterEach(async () => { await db.pool.query("delete from platform.jobs"); vi.unstubAllEnvs(); vi.restoreAllMocks() })

const by = "test", now = () => new Date().toISOString(), refused = (status: number, words: RegExp) => expect.objectContaining({ status, words: expect.stringMatching(words) })
const TERMS: Terms = { firstDay: "2026-01-01", commission: 1000, fixed: 0, least: null, most: null, currency: "GHS", onDelivery: false, payoutDays: 0 }
let n = 0
/** A marketplace of one business with two sellers of others. */
async function market(rules: Partial<Rules> = {}) {
  const [host, one, two] = await Promise.all(["Host", "One", "Two"].map((name) => registry.makeBusiness({ name, country: "GH", by })))
  const store = await registry.makeStore({ business: host!.id, key: `ledger-${++n}`, name: "Market", kind: "marketplace", by })
  const a = await registry.makePlace({ store: store.id, business: one!.id, name: "One", handle: "one", by }), b = await registry.makePlace({ store: store.id, business: two!.id, name: "Two", handle: "two", by })
  if (Object.keys(rules).length) await ledger.setRules(store.id, { ...USUAL, ...rules }, by)
  return { host: { business: host!.id } as Whom, store, own: (await registry.place(store.own))!, a, b }
}
type Market = Awaited<ReturnType<typeof market>>
type Part = Ask["parts"][number]
const part = (p: { id: string; business: string }, goods: number, more: Partial<Part> = {}): Part => ({ part: `part-${randomUUID()}`, place: p.id, business: p.business, goods, delivery: 0, tax: 0, terms: TERMS, fee: null, account: `ACCT_${p.id.slice(-12)}`, ...more })
const ask = (m: Market, parts: Part[], more: Partial<Ask> = {}): Ask => ({ store: m.store.id, business: m.host.business, currency: "GHS", test: true, account: "ACCT_store", parts, ...more })

const say = <T extends object>(e: Event<T>, said: T) => db.as("ledger", (tx) => events.say(tx, e, said))
/** Does all that is due, and answers what couldn't be done. */
async function work() {
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {})
  while (await events.runOne());
  quiet.mockRestore()
  return (await db.pool.query("select problem from platform.jobs where done_at is null order by id")).rows.map((r) => r.problem as string)
}
const forget = () => db.pool.query("delete from platform.jobs")
async function pay(d: Division, more: { order?: string; reference?: string | null; paidAt?: string } = {}) {
  const said = { order: `order-${randomUUID()}`, reference: `core-${randomUUID()}` as string | null, paidAt: now(), division: d, ...more }
  await say(orderPaid, said); expect(await work()).toEqual([])
  return said
}
const refund = (of: string, goods: number, more: { delivery?: number; tax?: number; refund?: string } = {}) => ({ refund: more.refund ?? `ref-${randomUUID()}`, part: of, goods, delivery: more.delivery ?? 0, tax: more.tax ?? 0, amount: goods + (more.delivery ?? 0) + (more.tax ?? 0), at: now() })
const done = async <T extends object>(e: Event<T>, said: T) => { await say(e, said); expect(await work()).toEqual([]) }
const balance = async (m: Market, place: string) => { const b = (await ledger.balances("platform", m.store.id)).sellers.find((s) => s.place === place); return b ? [b.balance, b.free, b.onItsWay] : null }
const storeHas = async (m: Market) => (await ledger.balances("platform", m.store.id)).store![0]?.balance ?? 0
/** What is in our main account for this store. */
const main = async (m: Market) => Number((await db.as("ledger", (tx) => tx.query<{ n: string }>("select coalesce(sum(amount), 0) n from ledger.lines where store = $1 and account = 'main'", [m.store.id])))[0]!.n)

it("counts commission once for a part, rounded half up, within its limits", () => {
  const of = (terms: Partial<Terms>, goods: number, delivery = 0) => takenOf({ ...TERMS, ...terms }, { goods, delivery, tax: 777 })
  expect([of({}, 1005), of({}, 1004), of({}, 0), of({ onDelivery: true }, 1000, 500), of({}, 1000, 500)]).toEqual([101, 100, 0, 150, 100])
  expect([of({ fixed: 50 }, 1000), of({ least: 300 }, 1000), of({ most: 40 }, 1000), of({ fixed: 5000 }, 1000), of({ least: 300 }, 0)]).toEqual([150, 300, 40, 1000, 0])
  expect(of({ commission: 3333 }, 9_007_199_254_740)).toBe(3_002_099_511_605)
})
it("divides to the last unit", () => {
  expect(spread(100, [1, 1, 1])).toEqual([34, 33, 33]); expect(spread(0, [5, 1])).toEqual([0, 0]); expect(spread(10, [0, 7])).toEqual([0, 10])
  for (let i = 0; i < 300; i++) { const w = Array.from({ length: 1 + (i % 7) }, (_, k) => 1 + ((i * 7919 + k * 104729) % 9973)); expect(spread(i * 37, w).reduce((x, y) => x + y)).toBe(i * 37) }
})

it("divides one payment between two sellers, the store and the platform", async () => {
  const m = await market(), fee = { percent: 200, fixed: 0 }
  const d = await ledger.divide(ask(m, [part(m.a, 10_000, { delivery: 2000, tax: 500, fee }), part(m.b, 5000, { fee }), part(m.own, 3000, { fee, account: null })]))
  expect(d.parts.map((p) => [p.gross, p.commission, p.platformFee, p.share])).toEqual([[12_500, 1000, 250, 11_500], [5000, 500, 100, 4500], [3000, 0, 60, null]])
  expect(d).toMatchObject({ amount: 20_500, share: 4090, bearer: "ACCT_store" })
  await pay(d)
  // Everybody was paid at once. Only the platform's fee is still in the main account.
  expect(await balance(m, m.a.id)).toEqual([0, 0, 0]); expect(await balance(m, m.b.id)).toEqual([0, 0, 0]); expect(await storeHas(m)).toBe(0); expect(await main(m)).toBe(410)
})

it("books nothing twice, and nothing before its payment", async () => {
  const m = await market({ way: "later", freeWhen: "delivered" }), d = await ledger.divide(ask(m, [part(m.a, 10_000)])), p = d.parts[0]!.part, back = refund(p, 1000)
  await say(partRefunded, back); await say(partDelivered, { part: p, at: now() })
  expect(await work()).toEqual([expect.stringMatching(/isn't booked yet/), expect.stringMatching(/isn't booked yet/)])
  const said = { order: `order-${randomUUID()}`, reference: `core-${randomUUID()}`, paidAt: now(), division: d }
  await say(orderPaid, said); await say(orderPaid, said)
  expect(await work()).toHaveLength(2)
  await db.pool.query("update platform.jobs set run_after = now()"); expect(await work()).toEqual([])
  await say(partRefunded, back); await say(partDelivered, { part: p, at: now() }); expect(await work()).toEqual([])
  expect(await balance(m, m.a.id)).toEqual([8100, 8100, 0]); expect(await storeHas(m)).toBe(-100)
  // The same names with other figures are a fault, and are not passed over.
  await say(partRefunded, { ...back, goods: 900, amount: 900 }); await say(orderPaid, { ...said, division: { ...d, account: null, share: null, bearer: null } })
  await say(partRefunded, refund(p, 9001))
  expect(await work()).toEqual([expect.stringMatching(/refund was booked before/), expect.stringMatching(/order was booked before/), expect.stringMatching(/More would be refunded/)])
  await forget()
})

it("gives commission back with a refund, and none is left after a whole one", async () => {
  const m = await market({ way: "later" }), fee = { percent: 200, fixed: 0 }, d = await ledger.divide(ask(m, [part(m.a, 3333, { delivery: 700, fee })], { account: null })), p = d.parts[0]!.part
  await pay(d); expect(await balance(m, m.a.id)).toEqual([3700, 0, 0]); expect(await storeHas(m)).toBe(333 - 81)
  await done(partRefunded, refund(p, 1111)); expect(await balance(m, m.a.id)).toEqual([2222 - 222 + 700, 0, 0]); expect(await storeHas(m)).toBe(222 - 58)
  await done(partRefunded, refund(p, 1111)); await done(partRefunded, refund(p, 1111, { delivery: 700 }))
  expect(await balance(m, m.a.id)).toEqual([0, 0, 0]); expect(await storeHas(m)).toBe(0); expect(await main(m)).toBe(0)

  const keep = await market({ way: "later", commissionBack: false }), k = await ledger.divide(ask(keep, [part(keep.a, 1000)], { account: null }))
  await pay(k); await done(partRefunded, refund(k.parts[0]!.part, 1000)); expect(await balance(keep, keep.a.id)).toEqual([-100, -100, 0]); expect(await storeHas(keep)).toBe(100)
})

it("keeps a debt back from the seller's next share", async () => {
  const m = await market(), d = await ledger.divide(ask(m, [part(m.a, 10_000)]))
  await pay(d); await done(partRefunded, refund(d.parts[0]!.part, 10_000))
  // Paystack took it from the main account: the seller owes their share, the store its commission.
  expect(await balance(m, m.a.id)).toEqual([-9000, -9000, 0]); expect(await storeHas(m)).toBe(-1000); expect(await main(m)).toBe(-10_000)
  const small = await ledger.divide(ask(m, [part(m.a, 5000), part(m.b, 1000)])); expect(small.parts.map((p) => [p.recovered, p.share])).toEqual([[4500, 0], [0, 900]]); expect(small).toMatchObject({ share: 0, bearer: null })
  await pay(small); expect((await balance(m, m.a.id))![0]).toBe(-4500); expect(await storeHas(m)).toBe(-400)
  const next = await ledger.divide(ask(m, [part(m.a, 10_000)])); expect(next.parts[0]).toMatchObject({ recovered: 4500, share: 4500 }); expect(next.share).toBe(600)
  await pay(next); expect((await balance(m, m.a.id))![0]).toBe(0); expect(await storeHas(m)).toBe(0); expect(await main(m)).toBe(0)
})

it("owes nobody anything when Paystack takes a refund from the receivers", async () => {
  const m = await market({ refundFrom: "accounts" }), d = await ledger.divide(ask(m, [part(m.a, 10_000), part(m.own, 2000, { account: null })]))
  await pay(d); await done(partRefunded, refund(d.parts[0]!.part, 4000)); await done(partRefunded, refund(d.parts[0]!.part, 6000)); await done(partRefunded, refund(d.parts[1]!.part, 2000))
  expect(await balance(m, m.a.id)).toEqual([0, 0, 0]); expect(await storeHas(m)).toBe(0); expect(await main(m)).toBe(0)
})

it("lets each side bear Paystack's fee", async () => {
  for (const [feeBearer, wants] of [["store", [0, 0]], ["platform", [0, 200]], ["sellers", [-150, 150]]] as const) {
    const m = await market({ feeBearer }), d = await ledger.divide(ask(m, [part(m.a, 7500), part(m.own, 2500, { account: null })])), { order } = await pay(d)
    expect(d.bearer).toBe(feeBearer === "store" ? "ACCT_store" : null)
    for (let i = 0; i < 2; i++) await db.as("ledger", (tx) => ledger.fee(tx, order, 200))
    expect([(await balance(m, m.a.id))![0], await storeHas(m)]).toEqual(wants)
    // Where the main account pays, it kept that much of the store's share, so it never pays from other money.
    expect(await main(m)).toBe(0)
  }
  const m = await market({ way: "later" }), { order } = await pay(await ledger.divide(ask(m, [part(m.a, 10_000)], { account: null })))
  await db.as("ledger", (tx) => ledger.fee(tx, order, 200)); expect([await storeHas(m), await main(m)]).toEqual([800, 9800])
})

it("keeps enough back for Paystack's fee when the store's share is too small to bear it", async () => {
  const m = await market(), at = (commission: number) => ledger.divide(ask(m, [part(m.a, 6000, { terms: { ...TERMS, commission } }), part(m.b, 4000, { terms: { ...TERMS, commission } })]))
  const enough = await at(200); expect(enough).toMatchObject({ share: 200, bearer: "ACCT_store" }); expect(enough.parts.map((p) => p.share)).toEqual([5880, 3920])
  const little = await at(100); expect(little).toMatchObject({ share: 0, bearer: null }); expect(little.parts.map((p) => p.share)).toEqual([5880, 3920])
  // What was kept is still the sellers', and the store owes the fee that it bears.
  const { order } = await pay(little); await db.as("ledger", (tx) => ledger.fee(tx, order, 195))
  expect([(await balance(m, m.a.id))![0], (await balance(m, m.b.id))![0], await storeHas(m), await main(m)]).toEqual([60, 40, -95, 5])
})
it("keeps no debt back when the rules say so", async () => {
  const m = await market({ recover: false }), d = await ledger.divide(ask(m, [part(m.a, 1000)])); await pay(d); await done(partRefunded, refund(d.parts[0]!.part, 1000))
  expect(await ledger.divide(ask(m, [part(m.a, 1000)]))).toMatchObject({ share: 100, parts: [{ recovered: 0, share: 900 }] })
})

it("frees money by the store's rule and the terms' days, and never while something is open", async () => {
  const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString(), later = { way: "later" } as const
  const m = await market({ ...later, freeWhen: "closed" }), d = await ledger.divide(ask(m, [part(m.a, 1000, { terms: { ...TERMS, payoutDays: 3 } }), part(m.b, 1000, { terms: { ...TERMS, payoutDays: 3 } })]))
  const [x, y] = d.parts.map((p) => p.part) as [string, string]
  await pay(d); await done(partDelivered, { part: x, at: at(9) }); expect(await balance(m, m.a.id)).toEqual([900, 0, 0])
  await done(partClosed, { part: x, at: at(4) }); await done(partClosed, { part: y, at: at(2) })
  expect(await balance(m, m.a.id)).toEqual([900, 900, 0]); expect(await balance(m, m.b.id)).toEqual([900, 0, 0])
  // The news of the end arrives before the news of the beginning.
  await done(partHeld, { part: x, held: true, why: "A return", at: at(1) }); expect(await balance(m, m.a.id)).toEqual([900, 0, 0])
  await done(partHeld, { part: x, held: false, why: "", at: at(0.5) }); await done(partHeld, { part: x, held: true, why: "Late", at: at(0.7) }); expect(await balance(m, m.a.id)).toEqual([900, 900, 0])

  const quick = await market({ ...later, freeWhen: "paid" }); await pay(await ledger.divide(ask(quick, [part(quick.a, 1000)]))); expect(await balance(quick, quick.a.id)).toEqual([900, 900, 0])
})

it("counts what a payment was divided by, also after the rules change", async () => {
  const m = await market({ way: "later", freeWhen: "delivered" }), d = await ledger.divide(ask(m, [part(m.a, 1000)]))
  await pay(d); await ledger.setRules(m.store.id, { ...USUAL, freeWhen: "closed" }, by)
  expect(await ledger.rules(m.host, m.store.id)).toMatchObject({ way: "divided", freeWhen: "closed" })
  await done(partDelivered, { part: d.parts[0]!.part, at: now() }); expect(await balance(m, m.a.id)).toEqual([900, 900, 0])
  await expect(ledger.rules({ business: m.a.business } as Whom, m.store.id)).rejects.toEqual(refused(404, /no such store/))
})

it("refuses to divide what isn't right", async () => {
  const m = await market(), other = await market(), no = (x: Ask, status: number, words: RegExp) => expect(ledger.divide(x)).rejects.toEqual(refused(status, words))
  await no(ask(m, [part(m.a, 0)]), 409, /Nothing is paid/); await no(ask(m, [part(m.a, 1.5)]), 400, /missing or wrong/)
  await no(ask(m, [part(m.a, 100)], { currency: "USD" }), 409, /another currency/)
  await no(ask(m, [part(m.a, 100), part(m.a, 100)]), 400, /two parts/)
  await no(ask(m, [part(other.a, 100)]), 409, /isn't in this store/); await no(ask(m, [part({ id: m.a.id, business: m.b.business }, 100)]), 409, /isn't in this store/)
  await no(ask(m, [part(m.a, 100)], { test: false }), 409, /Real payments/)
  // Without Paystack nothing is divided off.
  const d = await ledger.divide(ask(m, [part(m.a, 100)])); await say(orderPaid, { order: "cash-1", reference: null, paidAt: now(), division: d }); expect(await work()).toEqual([expect.stringMatching(/outside Paystack/)]); await forget()
  await pay(await ledger.divide(ask(m, [part(m.a, 1000, { account: null })], { account: null })), { reference: null }); expect((await balance(m, m.a.id))![0]).toBe(900); expect(await main(m)).toBe(0)
})

/** A seller with money that is free. */
async function owed(amount = 1000) {
  const m = await market({ way: "later", freeWhen: "paid" }), d = await ledger.divide(ask(m, [part(m.a, amount, { terms: { ...TERMS, commission: 0 } })], { account: null }))
  await pay(d); return { m, part: d.parts[0]!.part }
}
it("pays out once, with two people", async () => {
  const { m } = await owed(), id = randomUUID(), x = { id, place: m.a.id, currency: "GHS" }
  const tries = await Promise.allSettled([payouts.propose(m.host, "ama", x), payouts.propose(m.host, "ama", x), payouts.propose(m.host, "ama", { ...x, id: randomUUID() })])
  const good = tries.filter((t) => t.status === "fulfilled"); expect(good.length).toBeGreaterThan(0); const made = (good[0] as PromiseFulfilledResult<{ id: string }>).value.id
  expect(await balance(m, m.a.id)).toEqual([0, 0, 1000])
  await expect(payouts.paid(m.host, "kofi", made, "BANK-1")).rejects.toEqual(refused(409, /approved/)); await expect(payouts.approve(m.host, "ama", made)).rejects.toEqual(refused(409, /second person/))
  expect(await payouts.approve(m.host, "kofi", made)).toMatchObject({ state: "approved", amount: 1000 })
  for (let i = 0; i < 2; i++) expect(await payouts.paid(m.host, "kofi", made, "BANK-1")).toMatchObject({ state: "paid", reference: "BANK-1" })
  await expect(payouts.paid(m.host, "kofi", made, "BANK-2")).rejects.toEqual(refused(409, /approved/)); await expect(payouts.stop(m.host, "kofi", made, "Oops")).rejects.toEqual(refused(409, /been paid/))
  expect(await balance(m, m.a.id)).toEqual([0, 0, 0]); expect(await main(m)).toBe(0)
  await expect(payouts.propose(m.host, "ama", { ...x, id: randomUUID() })).rejects.toEqual(refused(409, /not enough/))
})
it("gives the money back to the balance when a payout stops", async () => {
  const { m, part: p } = await owed(), id = randomUUID()
  await payouts.propose("platform", "ama", { id, place: m.a.id, currency: "GHS" }); await done(partRefunded, refund(p, 300))
  await expect(payouts.approve("platform", "kofi", id)).rejects.toEqual(refused(409, /become smaller/))
  for (let i = 0; i < 2; i++) expect(await payouts.stop("platform", "kofi", id, "A refund came")).toMatchObject({ state: "refused" })
  expect(await balance(m, m.a.id)).toEqual([700, 700, 0])
})
it("pays nobody who is suspended, and still pays who closed", async () => {
  const { m } = await owed(), x = { place: m.a.id, currency: "GHS" }, id = randomUUID()
  await payouts.propose(m.host, "ama", { ...x, id }); await registry.changePlace(m.a.id, { status: "suspended", by })
  await expect(payouts.approve(m.host, "kofi", id)).rejects.toEqual(refused(409, /suspended/)); await payouts.stop(m.host, "kofi", id, "Suspended")
  await expect(payouts.propose(m.host, "ama", { ...x, id: randomUUID() })).rejects.toEqual(refused(409, /suspended/)); expect((await balance(m, m.a.id))![0]).toBe(1000)
  await registry.changePlace(m.a.id, { status: "active", by }); await registry.changeBusiness(m.a.business, { status: "suspended", by })
  await expect(payouts.propose(m.host, "ama", { ...x, id: randomUUID() })).rejects.toEqual(refused(409, /suspended/))
  await registry.changeBusiness(m.a.business, { status: "active", by }); await registry.changePlace(m.a.id, { status: "closed", by })
  expect(await payouts.propose(m.host, "ama", { ...x, id: randomUUID() })).toMatchObject({ amount: 1000 })
})
it("corrects only with a second person's yes", async () => {
  const { m } = await owed(), id = randomUUID(), x = { id, place: m.a.id, currency: "GHS", amount: -250, why: "Broken on arrival" }
  for (let i = 0; i < 2; i++) await payouts.correct(m.host, "ama", x)
  await expect(payouts.correct(m.host, "ama", { ...x, amount: -1 })).rejects.toEqual(refused(409, /Another correction/)); await expect(payouts.decide(m.host, "ama", id, true)).rejects.toEqual(refused(409, /second person/))
  expect((await balance(m, m.a.id))![0]).toBe(1000)
  for (let i = 0; i < 2; i++) await payouts.decide(m.host, "kofi", id, true)
  expect((await balance(m, m.a.id))![0]).toBe(750); expect(await storeHas(m)).toBe(250)
  await expect(payouts.decide(m.host, "kofi", id, false)).rejects.toEqual(refused(409, /decided already/)); await expect(payouts.correct(m.host, "ama", { ...x, id: randomUUID(), place: m.own.id })).rejects.toEqual(refused(409, /own goods/))
})

it("shows a business its own money and nobody else's", async () => {
  const { m } = await owed(), far = await owed(), d = await ledger.divide(ask(m, [part(m.b, 500), part(m.own, 500)], { account: null })); await pay(d)
  const seller: Whom = { business: m.a.business }, id = randomUUID(); await payouts.propose(m.host, "ama", { id, place: m.a.id, currency: "GHS" })
  const seen = await ledger.balances(seller, m.store.id); expect(seen.store).toBeNull(); expect(seen.sellers.map((s) => s.place)).toEqual([m.a.id])
  expect((await ledger.balances(m.host, m.store.id)).sellers).toHaveLength(2); expect((await ledger.balances(far.m.host, m.store.id))).toMatchObject({ store: null, sellers: [] })
  expect((await ledger.statement(seller, m.a.id)).lines.map((l) => [l.what, l.amount])).toEqual([["set_aside", -1000], ["sale", 1000]])
  expect((await ledger.statement(seller, m.b.id)).lines).toEqual([]); expect((await ledger.statement({ business: m.b.business }, m.a.id)).lines).toEqual([])
  const [mine] = (await payouts.list(seller, {})).payouts; expect(mine).toMatchObject({ id }); expect(mine).not.toHaveProperty("proposedBy"); expect((await payouts.list(far.m.host, {})).payouts).toEqual([])
  // A seller decides nothing, and neither does another store's owner.
  for (const who of [seller, far.m.host, { ...m.host, place: m.a.id } as Whom]) {
    await expect(payouts.approve(who, "kofi", id)).rejects.toEqual(refused(404, /no such payout/)); await expect(payouts.propose(who, "kofi", { id: randomUUID(), place: m.a.id, currency: "GHS" })).rejects.toEqual(refused(404, /no such seller/))
    await expect(payouts.correct(who, "kofi", { id: randomUUID(), place: m.a.id, currency: "GHS", amount: 5, why: "Mine" })).rejects.toEqual(refused(404, /no such seller/))
  }
  // Straight at the tables, whatever our own questions say. The seller reaches neither the store's lines nor the whole payment.
  const reach = (whom: Whom, sql: string) => db.within(whom, "ledger", (tx) => tx.query<{ x: string }>(sql)).then((r) => r.map((y) => y.x))
  expect(await reach(seller, "select distinct account x from ledger.lines order by 1")).toEqual(["on_its_way", "place"]); expect(await reach(seller, "select order_id x from ledger.payments")).toEqual([])
  expect(await reach(m.host, "select distinct store x from ledger.lines")).toEqual([m.store.id]); expect(await reach(m.host, "select reference x from ledger.differences")).toEqual([])
})

it("is only ever added to, and always adds up", async () => {
  const { m } = await owed(), as = (sql: string) => db.as("ledger", (tx) => tx.query(sql))
  for (const sql of ["update ledger.lines set amount = 1", "delete from ledger.entries", "update ledger.rules set rules = '{}'", "delete from ledger.payments", "truncate ledger.lines"]) await expect(as(sql), sql).rejects.toThrow(/permission denied|only ever added/)
  // The tables' own login is stopped as well.
  for (const sql of ["update ledger.lines set amount = 1", "delete from ledger.lines", "truncate ledger.lines"]) await expect(db.pool.query(sql), sql).rejects.toThrow(/only ever added/)
  await expect(as(`insert into ledger.lines (entry, account, host, store, currency, test, amount) select id, 'main', host, store, currency, test, 5 from ledger.entries where store = '${m.store.id}' limit 1`)).rejects.toThrow(/do not add up/)
})

/** Paystack as its documentation of 28 December 2026 describes it. */
async function pretend() {
  type T = { id: number; reference: string; status: string; domain: string; amount: number; currency: string; fees: number; metadata: unknown; split: unknown; created_at: string }
  const all: T[] = [], refunds: { id: number; transaction: number; status: string; amount: number }[] = [], asked: string[] = []; let id = 1000
  const server = createServer((q, r) => {
    const url = new URL(q.url!, "http://paystack"), page = Number(url.searchParams.get("page") ?? 1), per = Number(url.searchParams.get("perPage") ?? 50); asked.push(`${q.method} ${url.pathname}`)
    const list = (rows: unknown[]) => ({ status: true, data: rows.slice((page - 1) * per, page * per) }), verify = /^\/transaction\/verify\/(.+)$/.exec(url.pathname)
    const body = q.headers.authorization !== "Bearer sk_test_made_up" ? null : verify ? (all.find((t) => t.reference === verify[1]) ? { status: true, data: all.find((t) => t.reference === verify[1]) } : null)
      : url.pathname === "/transaction" ? list(all.filter((t) => t.status === url.searchParams.get("status") && t.created_at >= url.searchParams.get("from")! && t.created_at <= url.searchParams.get("to")!))
      : url.pathname === "/refund" ? list(refunds.filter((x) => !url.searchParams.get("transaction") || String(x.transaction) === url.searchParams.get("transaction"))) : null
    r.statusCode = body ? 200 : 404; r.end(JSON.stringify(body ?? { status: false }))
  })
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok))
  return { all, refunds, asked, stop: () => server.close(), client: new Paystack(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, "sk_test_made_up"),
    add(reference: string, amount: number, fees: number, shares: Record<string, number> | null, more: Partial<T> = {}) {
      const t: T = { id: ++id, reference, status: "success", domain: "test", amount, currency: "GHS", fees, metadata: { source: "cetech-shop" }, created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        split: shares ? { shares: { subaccounts: Object.entries(shares).map(([subaccount_code, x]) => ({ subaccount_code, amount: x, id: 1 })), integration: amount - fees - Object.values(shares).reduce((a, b) => a + b, 0) } } : {}, ...more }
      all.push(t); return t
    } }
}
/** Each on a day of its own, because a day is compared once. */
let day = 0
async function look(p: Awaited<ReturnType<typeof pretend>>) {
  vi.spyOn(console, "error").mockImplementation(() => {}); vi.spyOn(console, "log").mockImplementation(() => {})
  await compare.tonight(p.client, new Date(Date.now() + ++day * 60_000)); await db.as("ledger", (tx) => tx.query("delete from ledger.looks"))
  return (await compare.state()).differences
}
/** Everything from earlier tests is out of the comparison's sight. */
const clear = () => db.pool.query("update ledger.payments set test = false")

it("finds each way in which Paystack and we differ, and forgets it when it is right again", async () => {
  await clear(); vi.stubEnv("LEDGER_SOURCES", "matlao-shop, cetech-shop")
  const p = await pretend(), m = await market(), sell = async (goods = 10_000) => { const d = await ledger.divide(ask(m, [part(m.a, goods)])); return { d, ...(await pay(d)) } }
  const good = await sell(), a = m.a.id.slice(-12), right = { [`ACCT_${a}`]: 9000, ACCT_store: 805 }
  p.add(good.reference!, 10_000, 195, right); p.add("someone-elses", 700, 10, null, { metadata: { source: "matlao-plan" } })
  expect(await look(p)).toEqual([]); expect(await storeHas(m)).toBe(0); expect(await main(m)).toBe(0)

  const sum = await sell(), share = await sell(), gone = await sell(), paidBack = await sell()
  const wrong = [p.add(sum.reference!, 9999, 195, right), p.add(share.reference!, 10_000, 195, { ...right, [`ACCT_${a}`]: 8000 }), p.add(paidBack.reference!, 10_000, 195, right), p.add(`core-${randomUUID()}`, 400, 8, null), p.add("t-1", 300, 6, null)]
  p.refunds.push({ id: 1, transaction: wrong[2]!.id, status: "processed", amount: 2500 })
  const found = await look(p), of = (r: string) => found.filter((f) => f.reference === r).map((f) => [f.kind, f.ours, f.theirs])
  expect(of(sum.reference!)).toEqual([["amount", 10_000, 9999]]); expect(of(share.reference!)).toEqual([["share", 9000, 8000]]); expect(of(gone.reference!)).toEqual([["missing_there", 10_000, null]])
  expect(of(paidBack.reference!)).toEqual([["refund", 0, 2500]]); expect(of(wrong[3]!.reference)).toEqual([["missing_here", null, 400]]); expect(of("t-1")).toEqual([["missing_here", null, 300]]); expect(found).toHaveLength(6)

  const known = found.find((f) => f.reference === "t-1")!; await compare.explain("ama", known.id, "A test by hand"); expect((await look(p)).find((f) => f.id === known.id)).toMatchObject({ explainedBy: "ama", explanation: "A test by hand" })
  // Each is put right, the way it would really happen.
  wrong[0]!.amount = 10_000; Object.assign(wrong[1]!, { split: p.all[0]!.split }); p.add(gone.reference!, 10_000, 195, right); await done(partRefunded, refund(paidBack.d.parts[0]!.part, 2500)); p.all.splice(p.all.indexOf(wrong[3]!), 1); wrong[4]!.status = "abandoned"
  expect(await look(p)).toEqual([])
  // Paystack changes a fee that was booked.
  p.all[0]!.fees = 200; expect((await look(p)).map((f) => [f.kind, f.ours, f.theirs])).toEqual(expect.arrayContaining([["fee", 195, 200]]))
  expect(new Set(p.asked.map((x) => x.split(" ")[0]))).toEqual(new Set(["GET"])); p.stop()
})

it("waits with a refund that is on its way, and reads more than one page", async () => {
  await clear(); const p = await pretend(), m = await market(), d = await ledger.divide(ask(m, [part(m.a, 1000)])), said = await pay(d), t = p.add(said.reference!, 1000, 20, { [`ACCT_${m.a.id.slice(-12)}`]: 900, ACCT_store: 80 })
  for (let i = 0; i < 230; i++) p.add(`other-${i}`, 100, 2, null, { metadata: "" })
  p.refunds.push({ id: 1, transaction: t.id, status: "pending", amount: 1000 }); expect(await look(p)).toEqual([])
  await done(partRefunded, refund(d.parts[0]!.part, 1000)); expect(await look(p)).toEqual([])
  p.refunds[0]!.status = "failed"; expect((await look(p)).map((f) => [f.kind, f.ours, f.theirs])).toEqual([["refund", 1000, 0]])
  p.refunds[0]!.status = "processed"; t.status = "reversed"; expect(await look(p)).toEqual([]); p.stop()
})

it("books what a store with one seller was really given, and says when its plan says otherwise", async () => {
  await clear(); const p = await pretend(), m = await market(), sell = async () => pay(await ledger.divide(ask(m, [part(m.own, 10_000, { account: null, fee: { percent: 100, fixed: 0 } })], { account: null })))
  const one = await sell(); p.add(one.reference!, 10_000, 195, { ACCT_store: 9705 }); expect(await look(p)).toEqual([]); expect([await storeHas(m), await main(m)]).toEqual([0, 100])
  const two = await sell(); p.add(two.reference!, 10_000, 195, { ACCT_store: 9605 }); expect((await look(p)).map((f) => [f.kind, f.ours, f.theirs])).toEqual([["share", 100, 200]]); expect([await storeHas(m), await main(m)]).toEqual([100, 300]); p.stop()
})

it("uses no live key unless this server may touch real money", () => {
  vi.stubEnv("PAYSTACK_SECRET_KEY", ""); expect(paystackNow()).toBeNull(); vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test_x"); expect(paystackNow()?.test).toBe(true)
  vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_live_x"); expect(paystackNow()).toBeNull(); vi.stubEnv("LEDGER_LIVE", "yes"); expect(paystackNow()?.test).toBe(false)
})

it("books what a store owes for its plan apart from its sales, until the plans say it is settled", async () => {
  const m = await market(), about = { store: m.store.id, business: m.host.business, currency: "GHS", test: true } as const, month = { firstDay: "2026-12-01", until: "2027-01-01" }
  const plan = async () => (await ledger.balances("platform", m.store.id)).plan, charge = (amount: number) => ({ id: `chg_${randomUUID()}`, amount, ...about }), [one, two] = [charge(15_000), charge(9000)]
  await done(chargeMade, { ...one, ...month }); await done(chargeMade, { ...one, ...month }); expect(await plan()).toEqual([{ currency: "GHS", balance: -15_000 }]); expect(await storeHas(m)).toBe(0)
  // The next sale gives the store its whole share: the debt isn't kept back.
  const d = await ledger.divide(ask(m, [part(m.own, 50_000, { account: null })])); expect(d.share).toBe(50_000)
  // Settled before it is booked: that waits and comes again.
  await say(chargeSettled, { ...two, how: "waived" }); expect(await work()).toEqual([expect.stringContaining("isn't booked yet")]); expect(await plan()).toEqual([{ currency: "GHS", balance: -15_000 }]); await forget()
  await done(chargeMade, { ...two, ...month }); await done(chargeSettled, { ...two, how: "waived" }); await done(chargeSettled, { ...one, how: "paid" }); await done(chargeSettled, { ...one, how: "paid" }); expect(await plan()).toEqual([])
  const sums = await db.as("ledger", (tx) => tx.query("select account, sum(amount)::int sum from ledger.lines where store = $1 group by 1 order by 1", [m.store.id])); expect(sums).toEqual([{ account: "cash", sum: 15_000 }, { account: "plan", sum: 0 }, { account: "platform", sum: 15_000 }])
  // A seller of the store learns nothing of it.
  expect((await ledger.balances({ business: m.a.business, store: m.store.id, place: m.a.id } as Whom, m.store.id)).plan).toBeNull()
})
