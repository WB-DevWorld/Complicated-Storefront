// What a store may use and pays for. All figures here are made up for the test.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { Database, Events, Rounds, type StoreId } from "../src/platform/index.js"
import { chargeMade, chargeSettled, planChanged, Plans } from "../src/plans/index.js"
import { dayOf, monthAround, plusDays, plusMonths } from "../src/plans/months.js"
import { Registry, type StoreKind } from "../src/registry/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database, registry: Registry, plans: Plans, heard: { what: string; store: string; [k: string]: unknown }[] = []
beforeAll(async () => {
  process.env.OWNER_PERSON_ID = boss
  on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); plans = on.app.get(Plans); const e = on.app.get(Events)
  e.on(planChanged, "plans", "test", async (_, x) => { heard.push({ what: "changed", ...x }) }); e.on(chargeMade, "plans", "test2", async (_, x) => { heard.push({ what: "charge", ...x }) }); e.on(chargeSettled, "plans", "test3", async (_, x) => { heard.push({ what: "settled", ...x }) })
})
beforeEach(() => { heard = []; delete process.env.PLANS_CHARGING })
afterAll(async () => { delete process.env.PLANS_CHARGING; delete process.env.OWNER_PERSON_ID; await on.stop() })

const by = "test", boss = "00000000-0000-4000-8000-000000000001", today = dayOf(new Date()), limits = { products: 50, people: 2, domains: null }
const terms = (x: object = {}) => ({ currency: "GHS", price: 1000, percent: 250, fixed: 5, trialDays: 14, introMonths: 0, introPrice: 0, marketplace: false, limits, ...x })
const post = (what: string, body: object, key = BACKEND_KEY, person = boss) => fetch(`${on.address}/plans/${what}`, { method: "POST", headers: { "x-person": person, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body); return { status: a.status, body: JSON.parse(await a.text()) } }
const plan = async (x: object = {}, offered = true) => { const p = (await ask("make", { name: "Try", words: "For a test", terms: terms(x) })).body; expect(p.offered).toBe(false); if (offered) await ask("change", { plan: p.id, offered: true }); return p.id as string }
let n = 0
async function shop(kind: StoreKind = "single", of?: string) {
  const business = of as never ?? (await registry.makeBusiness({ name: "Ama Clay", country: "GH", by })).id, s = await registry.makeStore({ business, key: `plan-${++n}`, name: "Ama", kind, by })
  await registry.changeStore(s.id, { status: "open", by }); return { business: s.business, store: s.id }
}
const round = async () => { await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("plans"); const e = on.app.get(Events); while (await e.runOne()); return heard }
/** As if the store had chosen so many days earlier. */
const earlier = async (store: StoreId, days: number) => { await db.pool.query("update plans.held set counts_from = counts_from - make_interval(days => $2), pays_from = pays_from - $2::int where store = $1", [store, days]); await db.pool.query("update plans.charges set first_day = first_day - $2::int, until = until - $2::int where store = $1", [store, days]) }

it("answers only the dashboard", async () => { for (const what of ["offered", "of", "choose", "all", "make", "change", "give", "settle", "limits", "rates", "rate"]) expect((await post(what, {}, "wrong")).status, what).toBe(401) })

it("counts months from the first paying day, also at the end of a month", () => {
  expect([1, 2, 13].map((k) => plusMonths("2028-01-31", k))).toEqual(["2028-02-29", "2028-03-31", "2029-02-28"])
  expect(monthAround("2028-01-31", "2028-02-28")).toEqual({ nth: 0, firstDay: "2028-01-31", until: "2028-02-29" }); expect(monthAround("2028-01-31", "2028-02-29")).toEqual({ nth: 1, firstDay: "2028-02-29", until: "2028-03-31" }); expect(monthAround("2028-01-31", "2028-01-30")).toBeNull()
  // No day is left out and none is paid twice.
  for (let d = "2027-01-31", end = "2027-01-31"; d < "2029-03-05"; d = plusDays(d, 1)) { const m = monthAround("2027-01-31", d)!; expect(m.firstDay <= d && d < m.until, d).toBe(true); if (m.firstDay === d) { expect(m.firstDay).toBe(end); end = m.until } }
})

it("has no plan and no figure until the platform makes one, and offers only what fits", async () => {
  expect(await plans.all()).toEqual([])
  const hidden = await plan({}, false), single = await plan(), market = await plan({ marketplace: true })
  const names = async (kind: string) => (await ask("offered", { kind, country: "GH" })).body.plans.map((p: { id: string }) => p.id)
  expect(await names("single")).toEqual([single, market]); expect(await names("marketplace")).toEqual([market])
  const a = await shop("marketplace"); expect(await plans.feeFor(a.store)).toBeNull(); expect(await plans.limitOf(a.store, "products")).toBeNull()
  for (const id of [hidden, single]) expect((await ask("choose", { store: a.store, plan: id })).status).toBe(409)
  expect((await ask("give", { ...a, plan: hidden })).status).toBe(409)
  const b = await shop(); expect((await ask("give", { ...b, plan: hidden })).status).toBe(200)
  expect((await ask("make", { name: "x", words: "", terms: terms({ percent: 10_001 }) })).status).toBe(400)
})

it("keeps a store's own terms when the plan gets new ones", async () => {
  const id = await plan(), a = await shop(); await ask("choose", { store: a.store, plan: id }); const then = new Date()
  await ask("change", { plan: id, terms: terms({ price: 9000, percent: 900 }) })
  expect(await plans.feeFor(a.store)).toEqual({ percent: 250, fixed: 5, currency: "GHS" }); expect(await plans.limitOf(a.store, "products")).toBe(50); expect(await plans.limitOf(a.store, "domains")).toBeNull()
  await ask("choose", { store: a.store, plan: id }); expect(await plans.feeFor(a.store)).toMatchObject({ percent: 900 }); expect(await plans.feeFor(a.store, then)).toMatchObject({ percent: 250 })
  expect(await plans.feeFor(a.store, new Date(then.getTime() - 86_400_000))).toBeNull()
})

it("lets a business try once, then charges each month once, and changes from the next month on", async () => {
  const id = await plan(), dear = await plan({ price: 3000, percent: 100 }), a = await shop()
  expect((await ask("choose", { store: a.store, plan: id })).body.paysFrom).toBe(plusDays(today, 14))
  expect((await ask("choose", { store: (await shop("single", a.business)).store, plan: id })).body.paysFrom).toBe(today)
  // Another plan while it tries counts at once and doesn't begin the free days again.
  await ask("choose", { store: a.store, plan: dear }); await ask("choose", { store: a.store, plan: id }); expect((await ask("of", { store: a.store })).body.now.paysFrom).toBe(plusDays(today, 14))
  process.env.PLANS_CHARGING = "yes"; await round(); expect(heard.filter((x) => x.what === "charge" && x.store === a.store)).toEqual([])
  await earlier(a.store, 14); heard = []; await Promise.all([round(), round()]); await round()
  expect(heard.filter((x) => x.store === a.store)).toEqual([{ what: "charge", ...a, id: expect.stringMatching(/^chg_/), amount: 1000, currency: "GHS", firstDay: today, until: plusMonths(today, 1), test: false }])
  const next = await ask("choose", { store: a.store, plan: dear }); expect(next.body).toEqual({ countsFrom: `${plusMonths(today, 1)}T00:00:00.000Z`, paysFrom: plusMonths(today, 1) })
  const page = (await ask("of", { store: a.store })).body; expect([page.now.plan, page.next.plan, page.charges.length, page.trialUsed]).toEqual([id, dear, 1, true])
  // Choosing what it has takes the change back.
  await ask("choose", { store: a.store, plan: id }); expect((await ask("of", { store: a.store })).body.next).toBeNull(); await ask("choose", { store: a.store, plan: dear })
  await earlier(a.store, 31); heard = []; await round(); await round()
  expect(heard.filter((x) => x.store === a.store).map((x) => [x.what, x.amount])).toEqual([["changed", undefined], ["charge", 3000]]); expect(await plans.feeFor(a.store)).toMatchObject({ percent: 100 })
})

it("charges nobody while it is off, a free plan never, and no store that isn't open", async () => {
  const id = await plan({ trialDays: 0 }), free = await plan({ price: 0 }), a = await shop(), b = await shop(), c = await shop()
  await ask("choose", { store: a.store, plan: id }); await ask("choose", { store: b.store, plan: free }); await ask("choose", { store: c.store, plan: id }); await registry.changeStore(c.store, { status: "closed", by })
  const mine = () => heard.filter((x) => x.what === "charge" && [a, b, c].some((s) => s.store === x.store)).map((x) => [x.store, x.test])
  await round(); expect(mine()).toEqual([])
  process.env.PLANS_CHARGING = "test"; await round(); expect(mine()).toEqual([[a.store, true]])
  // What was only tried doesn't stand in the way of the real one.
  heard = []; process.env.PLANS_CHARGING = "yes"; await round(); expect(mine()).toEqual([[a.store, false]])
  // A free plan leaves the free days of a paid one untouched.
  expect((await ask("choose", { store: b.store, plan: await plan() })).body.paysFrom).toBe(plusDays(today, 14))
})

it("settles a charge once, and keeps businesses apart", async () => {
  process.env.PLANS_CHARGING = "yes"
  const id = await plan({ trialDays: 0 }), a = await shop(), b = await shop(); await ask("choose", { store: a.store, plan: id }); await round(); heard = []
  const [charge] = (await ask("of", { store: a.store })).body.charges, settle = { business: a.business, charge: charge.id, how: "paid", why: "T-1" }
  expect((await ask("settle", { ...settle, business: b.business })).status).toBe(404); expect((await ask("limits", { business: b.business, store: a.store })).status).toBe(404)
  // An administrator's dashboard hears what the plan allows, and no price.
  expect((await ask("limits", { business: a.business, store: a.store })).body).toEqual({ now: { name: "Try", limits } }); expect((await ask("limits", { business: b.business, store: b.store })).body).toEqual({ now: null })
  expect((await ask("settle", settle)).body.status).toBe("paid"); expect((await ask("settle", settle)).status).toBe(200); expect((await ask("settle", { ...settle, how: "waived" })).status).toBe(409)
  await round(); expect(heard).toEqual([{ what: "settled", ...a, id: charge.id, amount: 1000, currency: "GHS", how: "paid", test: false }])
  expect(await db.within({ business: b.business }, "plans", (tx) => tx.query("select id from plans.charges union all select id::text from plans.held"))).toEqual([])
})

it("takes a lower price for the first months after the free days, once for each business", async () => {
  const cheap = { trialDays: 3, introMonths: 3, introPrice: 12 }, id = await plan(cheap), big = await plan({ ...cheap, price: 5000, introPrice: 20 }), plain = await plan({ price: 700 }), a = await shop(); process.env.PLANS_CHARGING = "yes"
  expect((await ask("make", { name: "x", words: "", terms: terms({ introMonths: 1, introPrice: 1001 }) })).status).toBe(400)
  const sums = async (s: { business: string; store: StoreId }) => (await ask("of", { store: s.store })).body.charges.map((c: { amount: number }) => c.amount).reverse()
  /** To the first day of the next month that is to be paid. */
  const next = async (s: { store: StoreId }) => { const { rows: [r] } = await db.pool.query("select (max(until) - current_date)::int days from plans.charges where store = $1", [s.store]); await earlier(s.store, r.days); await round() }
  expect((await ask("choose", { store: a.store, plan: id })).body.paysFrom).toBe(plusDays(today, 3)); expect((await ask("of", { store: a.store })).body.now).toMatchObject({ intro: 3, introPrice: 12, introUntil: plusMonths(plusDays(today, 3), 3) })
  await round(); expect(await sums(a)).toEqual([]); await earlier(a.store, 3); await round(); expect(await sums(a)).toEqual([12])
  // Another plan in the first cheap month: two are left, at that plan's lower price. There and back gives no more.
  await ask("choose", { store: a.store, plan: big }); await ask("choose", { store: a.store, plan: id }); await ask("choose", { store: a.store, plan: big }); await next(a); await next(a); await next(a); expect(await sums(a)).toEqual([12, 20, 20, 5000])
  // Not again, neither here nor in another store of the business.
  await ask("choose", { store: a.store, plan: id }); await next(a); expect((await sums(a)).at(-1)).toBe(1000)
  const b = await shop("single", a.business); expect((await ask("choose", { store: b.store, plan: id })).body.paysFrom).toBe(today); await round(); expect(await sums(b)).toEqual([1000])
  // A plan without cheap months ends them.
  const c = await shop(); await ask("choose", { store: c.store, plan: id }); await earlier(c.store, 3); await round(); await ask("choose", { store: c.store, plan: plain }); await next(c); await ask("choose", { store: c.store, plan: id }); await next(c); expect(await sums(c)).toEqual([12, 700, 1000])
})

it("says and charges a dollar price in cedis in Ghana, by the newest rate, and in dollars elsewhere", async () => {
  const dollars = await plan({ currency: "USD", price: 3900, percent: 200, fixed: 0, trialDays: 0, introMonths: 1, introPrice: 100 }), share = await plan({ currency: "USD", price: 0, percent: 500, fixed: 0, trialDays: 0 }), fixed = await plan({ currency: "USD", price: 3900, trialDays: 0 })
  const seen = async (country: string, id: string) => (await ask("offered", { kind: "single", country })).body.plans.find((p: { id: string }) => p.id === id)?.terms
  // Nobody has said the rate yet, so this plan can't be shown or chosen in Ghana. A share needs none.
  expect(await seen("GH", dollars)).toBeUndefined(); expect(await seen("GH", share)).toMatchObject({ currency: "GHS", price: 0, percent: 500 }); expect((await ask("rates", {})).body.missing).toEqual([{ base: "USD", currency: "GHS" }])
  const a = await shop(); expect((await ask("choose", { store: a.store, plan: dollars })).body.error).toContain("no price in your country's money")
  expect((await ask("rate", { base: "USD", currency: "USD", rate: 1 })).status).toBe(400); expect((await ask("rate", { base: "USD", currency: "GHS", rate: 0 })).status).toBe(400)
  await ask("rate", { base: "USD", currency: "GHS", rate: 12 }); expect((await ask("rates", {})).body).toMatchObject({ rates: [{ base: "USD", currency: "GHS", rate: 12, by: boss }], missing: [] })
  expect(await seen("GH", dollars)).toMatchObject({ currency: "GHS", price: 46_800, introPrice: 1200, percent: 200 }); expect(await seen("KE", dollars)).toMatchObject({ currency: "USD", price: 3900, introPrice: 100 }); expect(await seen("GH", fixed)).toBeUndefined()

  const kenya = (await registry.makeBusiness({ name: "Nairobi Pots", country: "KE", by })).id, b = await shop("single", kenya); process.env.PLANS_CHARGING = "yes"
  for (const x of [a, b]) expect((await ask("choose", { store: x.store, plan: dollars })).status).toBe(200)
  const charges = async (x: { store: string }) => (await ask("of", { store: x.store })).body.charges.map((c: { amount: number; currency: string }) => `${c.amount} ${c.currency}`); await round(); expect(await charges(a)).toEqual(["1200 GHS"]); expect(await charges(b)).toEqual(["100 USD"])
  // The next month goes by the rate of then, in whole cedis. The month before stays.
  await earlier(a.store, 40); await ask("rate", { base: "USD", currency: "GHS", rate: 12.345 }); await round(); expect((await charges(a))[0]).toBe("48100 GHS"); expect(await charges(a)).toHaveLength(2)
  expect((await ask("of", { store: a.store })).body.now).toMatchObject({ currency: "GHS", price: 48_100 }); expect((await db.pool.query("select rate::float8 from plans.charges where store = $1 order by first_day", [a.store])).rows).toEqual([{ rate: 12 }, { rate: 12.345 }])
})
