// What a partner earns: the terms of the day, what waits, what a person decides, what changes afterwards, and what goes to ERPNext once.
import { afterAll, beforeAll, expect, it } from "vitest"
import { creditOf } from "../src/insight/profit.js"
import { baseOf, byCampaign, type Earned, earningOf, type Terms, termsOn } from "../src/partners/earnings.js"
import { Database, Events } from "../src/platform/index.js"
import type { OrderFacts } from "../src/sales/index.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

const DAY = 86_400_000, ago = (days: number) => new Date(Date.now() - days * DAY).toISOString(), dayAgo = (days: number) => ago(days).slice(0, 10)
let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/partners/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const efua = { id: 7, name: "Efua Helper" }, kwame = { id: 8, name: "Kwame Helper" }, where = { shop: "north", channel: "sc_one", unmarked: true }
type Shown = Earned & { order: string; currency: string }
const look = async (code: string, more: object = {}) => (await ask("earnings", { ...where, code, ...more })).body.partners[0]
const shown = async (code: string): Promise<Record<string, Shown>> => Object.fromEntries((await look(code)).orders.map((o: Shown) => [o.order, o]))
const states = async (code: string) => Object.fromEntries(Object.entries(await shown(code)).map(([id, o]) => [id, o.state]))
const item = (o: Shown, what = "approve") => ({ order: o.order, state: o.state, step: o.step, base: o.base, rate: o.rate, amount: o.amount, do: what })
const decide = (code: string, items: object[], person = efua) => ask("decide", { ...where, person, code, items })
const terms = (code: string, from: string, rate: number, waitingDays: number, shop = "north") => ask("terms", { shop, person: efua, code, from, rate, waitingDays })
const handOn = (code: string, pay: { currency: string; amount: number; upTo: string }, reference: string, person = efua) => ask("hand-on", { ...where, person, code, currency: pay.currency, amount: pay.amount, upTo: pay.upTo, reference })
/** A partner who was written down 60 days ago. */
async function partner(code: string, more: object = {}, shop = "north") {
  expect((await ask("make", { shop, person: efua, name: `Secret ${code}`, code, ...more })).status).toBe(200)
  await db.pool.query("update partners.partners set created_at = $1 where shop = $2 and code = $3", [ago(60), shop, code])
}
const order = async (id: string, code: string, days: number, more: Record<string, unknown> = {}) => { on.medusa.orders.set(id, orderOf(id, { created_at: ago(days), metadata: { storefront: "north", referral_code: code, referral_at: ago(days + 1) }, ...more })); await on.notice("order.placed", id) }
const work = async () => { const events = on.app.get(Events); while (await events.runOne()); }
const again = async (id: string, more: Record<string, unknown>) => { on.medusa.orders.set(id, { ...on.medusa.orders.get(id)!, ...more }); await on.notice("order.updated", id); await work() }
/** As if a look at Medusa had reached this moment. */
const complete = (until: string | null) => db.pool.query("insert into sales.look (orders_until, payments_until, complete_until) values (now(), now(), $1) on conflict (the_one) do update set complete_until = $1", [until])
const back = (amount: number) => ({ payment_status: "partially_refunded", payment_collections: [{ captured_amount: 114.6, refunded_amount: amount }] })

it("counts goods for as much as was paid, and the percentage to the smallest coin", () => {
  const o = (more: Partial<OrderFacts> = {}) => ({ id: "o", goods: 7500, total: 11460, paid: 11460, refunded: 0, ...more })
  expect(baseOf(o())).toBe(7500); expect(baseOf(o({ refunded: 11460 }))).toBe(0); expect(baseOf(o({ refunded: 5730 }))).toBe(3750); expect(baseOf(o({ paid: 20000 }))).toBe(7500); expect(baseOf(o({ total: 0, paid: 0 }))).toBe(0)
  expect(() => baseOf(o({ goods: 1.5 }))).toThrow()
  const facts = { ...o({ goods: 1010 }), placedAt: "2026-12-10T23:59:59.000Z", payment: "captured", status: "pending", cancelled: false, referral: { code: "KOFI2345", at: null }, campaign: null } as OrderFacts
  const of = (rate: number) => earningOf(facts, { terms: [{ from: "2026-12-01", rate, waitingDays: 0 }], lines: [], until: new Date("2026-12-11"), now: new Date("2026-12-11"), own: false })
  // 5% of 10.10 is 0.505: half a coin goes up.
  expect(of(500)).toMatchObject({ state: "ready", base: 1010, amount: 51 }); expect(of(0)).toMatchObject({ state: "ready", amount: 0 }); expect(of(10_000).amount).toBe(1010)
})

it("takes the terms of the day the order was placed, the last written of the same day", () => {
  const all: Terms[] = [{ from: "2026-12-10", rate: 900, waitingDays: 1 }, { from: "2026-12-01", rate: 500, waitingDays: 1 }, { from: "2026-12-10", rate: 700, waitingDays: 1 }]
  expect(["2026-11-30T23:59:59Z", "2026-12-01T00:00:00Z", "2026-12-09T23:59:59Z", "2026-12-10T00:00:00Z"].map((at) => termsOn(all, at)?.rate ?? null)).toEqual([null, 500, 500, 700])
})

it("credits the newer of campaign and partner, as the profit report does", () => {
  const placedAt = "2026-12-20T10:00:00.000Z", at = (days: number | null) => (days === null ? null : new Date(Date.parse(placedAt) - days * DAY).toISOString())
  for (const partner of [0, 1, 29, null]) for (const campaign of [0, 1, 2, 30, 31, -1, null]) {
    const o = { placedAt, referral: { code: "KOFI2345", at: at(partner) }, campaign: { source: "facebook", medium: null, name: null, at: at(campaign) } }
    expect(byCampaign(o), `${partner} ${campaign}`).toBe(creditOf(o).kind === "campaign")
  }
  expect(byCampaign({ placedAt, referral: { code: "KOFI2345", at: at(1) }, campaign: null })).toBe(false)
})

it("answers only the dashboard, and refuses what doesn't fit", async () => {
  for (const what of ["earnings", "terms", "decide", "hand-on"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  await partner("SHAPE234")
  for (const [from, rate, days] of [["2026-12-01", 5.5, 1], ["2026-12-01", 10_001, 1], ["2026-12-01", 500, -1], ["2026-02-30", 500, 1]] as const) expect((await terms("SHAPE234", from, rate, days)).status, `${from} ${rate} ${days}`).toBe(400)
  const one = { order: "o", state: "ready", step: 1, base: 1, rate: 1, amount: 1, do: "approve" }
  for (const items of [[], [one, one], [{ ...one, amount: 1.5 }], [{ ...one, do: "pay" }]]) expect((await decide("SHAPE234", items)).status).toBe(400)
  for (const reference of ["", "ab", "a@example.test", "x".repeat(101)]) expect((await handOn("SHAPE234", { currency: "GHS", amount: 1, upTo: "1" }, reference)).status).toBe(400)
  for (const what of ["earnings", "terms", "decide", "hand-on"]) expect((await ask(what, { earnings: { ...where, code: "NOBODY22" }, terms: { shop: "north", person: efua, code: "NOBODY22", from: "2026-12-01", rate: 1, waitingDays: 1 }, decide: { ...where, person: efua, code: "NOBODY22", items: [one] }, "hand-on": { ...where, person: efua, code: "NOBODY22", currency: "GHS", amount: 1, upTo: "1", reference: "ACC-1" } }[what]!)).body, what).toEqual({ error: "This shop has no partner with this code." })
})

it("earns nothing without terms, and nothing can be approved before the time is over and every order known", async () => {
  await partner("TIME2345")
  await order("t_old", "TIME2345", 40); await order("t_ready", "TIME2345", 20); await order("t_early", "TIME2345", 5); await order("t_open", "TIME2345", 20, { payment_status: "not_paid", payment_collections: [] }); await order("t_gone", "TIME2345", 20, { status: "canceled" })
  await order("t_ad", "TIME2345", 20, { metadata: { storefront: "north", referral_code: "TIME2345", referral_at: ago(22), campaign_source: "facebook", campaign_at: ago(21) } }); await order("t_south", "TIME2345", 20, { metadata: { storefront: "south", referral_code: "TIME2345" } })
  await work(); await complete(null)
  expect(new Set(Object.values(await states("TIME2345")))).toEqual(new Set(["no-terms", "lost", "campaign"]))
  expect((await terms("TIME2345", dayAgo(30), 500, 14)).status).toBe(200); expect((await terms("TIME2345", dayAgo(30), 500, 14)).status).toBe(200)
  expect((await look("TIME2345")).terms).toMatchObject([{ from: dayAgo(30), rate: 500, waitingDays: 14, by: "Efua Helper" }])
  const waiting = { t_old: "no-terms", t_early: "early", t_open: "unpaid", t_gone: "lost", t_ad: "campaign" }
  expect(await states("TIME2345")).toEqual({ ...waiting, t_ready: "unsure" })
  await complete(ago(7)); expect(await states("TIME2345")).toEqual({ ...waiting, t_ready: "unsure" })
  for (const o of Object.values(await shown("TIME2345"))) { expect((await decide("TIME2345", [item(o)])).status, o.order).toBe(400); expect((await decide("TIME2345", [{ ...item(o), state: "ready" }])).status, o.order).toBe(409) }
  await complete(ago(0)); expect(await states("TIME2345")).toEqual({ ...waiting, t_ready: "ready" })
  expect((await shown("TIME2345")).t_ready).toMatchObject({ base: 7500, rate: 500, amount: 375, step: 1, currency: "GHS" })
  expect((await db.pool.query("select count(*)::int n from partners.lines")).rows[0].n).toBe(0)
})

it("approves what the person saw, once, however often and by however many it is pressed", async () => {
  const o = (await shown("TIME2345")).t_ready!
  for (const wrong of [{ amount: 376 }, { base: 7501 }, { rate: 501 }, { step: 2 }]) expect((await decide("TIME2345", [{ ...item(o), ...wrong }])).status, JSON.stringify(wrong)).toBe(409)
  // One that no longer fits takes the others with it.
  expect((await decide("TIME2345", [item(o), { ...item((await shown("TIME2345")).t_early!), state: "ready" }])).status).toBe(409); expect((await states("TIME2345")).t_ready).toBe("ready")
  expect((await Promise.all([efua, kwame, efua, kwame].map((p) => decide("TIME2345", [item(o)], p)))).map((a) => a.status)).toEqual([200, 200, 200, 200])
  expect((await db.pool.query("select decision, base::int, rate, amount::int, step from partners.lines")).rows).toEqual([{ decision: "counts", base: 7500, rate: 500, amount: 375, step: 1 }])
  expect((await decide("TIME2345", [item(o, "leave")])).status).toBe(409); expect((await states("TIME2345")).t_ready).toBe("approved")
  // New terms change no order that was decided about, and none before their day.
  expect((await terms("TIME2345", dayAgo(20), 900, 14)).status).toBe(409); expect((await terms("TIME2345", dayAgo(10), 900, 3)).status).toBe(200)
  const now = await shown("TIME2345"); expect(now.t_ready).toMatchObject({ rate: 500, amount: 375 }); expect(now.t_early).toMatchObject({ state: "ready", rate: 900, amount: 675 }); expect(now.t_open).toMatchObject({ rate: 500 })
})

it("leaves to a person what the rules can't tell", async () => {
  await partner("EYES2345", { email: "Kofi@Example.test" }); await terms("EYES2345", dayAgo(50), 1000, 14)
  await order("e_own", "EYES2345", 20, { email: "kofi@example.TEST" }); await order("e_part", "EYES2345", 20, back(57.3)); await order("e_plain", "EYES2345", 20); await order("e_not", "EYES2345", 20); await work(); await complete(ago(0))
  const now = await shown("EYES2345"); expect(await states("EYES2345")).toEqual({ e_own: "own", e_part: "look", e_plain: "ready", e_not: "ready" }); expect(now.e_part).toMatchObject({ base: 3750, amount: 375 })
  expect((await ask("earnings", where)).body.partners.find((p: { code: string }) => p.code === "EYES2345")).toMatchObject({ ready: 2, judge: 2, waiting: 0, pay: [] })
  expect((await decide("EYES2345", [item(now.e_own!, "leave"), item(now.e_part!), item(now.e_not!, "leave")])).status).toBe(200)
  expect(await states("EYES2345")).toEqual({ e_own: "left", e_part: "approved", e_plain: "ready", e_not: "left" }); expect((await decide("EYES2345", [item(now.e_own!)])).status).toBe(409)
  expect((await db.pool.query("select order_id, decision, amount::int from partners.lines where order_id like 'e\\_%' order by order_id")).rows).toEqual([{ order_id: "e_not", decision: "left", amount: 0 }, { order_id: "e_own", decision: "left", amount: 0 }, { order_id: "e_part", decision: "look", amount: 375 }])
  // An email that was written down while the page was open makes it the partner's own order.
  await ask("change", { shop: "north", person: efua, code: "EYES2345", email: "somebody@example.com" }); expect((await decide("EYES2345", [item(now.e_plain!)])).status).toBe(409)
  expect((await decide("EYES2345", [item((await shown("EYES2345")).e_plain!)])).status).toBe(200)
  expect((await db.pool.query("select decision from partners.lines where order_id = 'e_plain'")).rows).toEqual([{ decision: "own" }])
})

it("takes back with a line of its own, and hands on each line once", async () => {
  await partner("PAYS2345"); await terms("PAYS2345", dayAgo(50), 1000, 14)
  await order("p_one", "PAYS2345", 30); await order("p_two", "PAYS2345", 30); await order("p_usd", "PAYS2345", 30, { currency_code: "usd" }); await work(); await complete(ago(0))
  await decide("PAYS2345", Object.values(await shown("PAYS2345")).map((o) => item(o)))
  const [ghs, usd] = (await look("PAYS2345")).pay; expect([ghs, usd]).toMatchObject([{ currency: "GHS", amount: 1500, lines: 2 }, { currency: "USD", amount: 750, lines: 1 }])
  for (const wrong of [{ amount: 1499 }, { currency: "USD" }, { upTo: "1" }]) expect((await handOn("PAYS2345", { ...ghs, ...wrong }, "ACC-JV-1")).status, JSON.stringify(wrong)).toBe(409)
  expect((await Promise.all([efua, kwame, efua].map((p) => handOn("PAYS2345", ghs, "ACC-JV-1", p)))).map((a) => a.status)).toEqual([200, 200, 200])
  // The number stands for one payment, and what was handed on is no longer there.
  expect((await handOn("PAYS2345", usd, "ACC-JV-1")).status).toBe(409); expect((await handOn("PAYS2345", ghs, "ACC-JV-2")).status).toBe(409)
  expect(await look("PAYS2345")).toMatchObject({ pay: [{ currency: "USD" }], handed: [{ currency: "GHS", amount: 1500, reference: "ACC-JV-1" }] })
  // Half of it comes back, and later all of it.
  await again("p_one", back(57.3)); let one = (await shown("PAYS2345")).p_one!; expect(one).toMatchObject({ state: "change", step: 2, base: -3750, rate: 1000, amount: -375 })
  expect((await decide("PAYS2345", [item(one, "leave")])).status).toBe(409)
  // Nothing more goes out in that currency before what came back is taken off.
  await order("p_new", "PAYS2345", 30); await work(); await decide("PAYS2345", [item((await shown("PAYS2345")).p_new!)]); const held = (await look("PAYS2345")).pay[0]; expect(held).toMatchObject({ currency: "GHS", amount: 750 })
  const no = await handOn("PAYS2345", held, "ACC-JV-4"); expect(no.status).toBe(409); expect(no.body.error).toContain("came back"); expect((await handOn("PAYS2345", ghs, "ACC-JV-1")).status).toBe(200)
  await again("p_one", { payment_status: "refunded", payment_collections: [{ captured_amount: 114.6, refunded_amount: 114.6 }] }); expect((await decide("PAYS2345", [item(one)])).status).toBe(409)
  one = (await shown("PAYS2345")).p_one!; expect(one.amount).toBe(-750); expect((await decide("PAYS2345", [item(one)])).status).toBe(200); expect((await decide("PAYS2345", [item(one)])).status).toBe(200)
  // Less than nothing isn't handed on. It waits for the next order.
  await again("p_new", { status: "canceled" }); await decide("PAYS2345", [item((await shown("PAYS2345")).p_new!)])
  const minus = (await look("PAYS2345")).pay[0]; expect(minus).toMatchObject({ currency: "GHS", amount: -750 }); expect((await handOn("PAYS2345", minus, "ACC-JV-3")).status).toBe(400)
  // Not even a last day in the past hides an order that was decided about.
  await ask("change", { shop: "north", person: efua, code: "PAYS2345", until: dayAgo(40) }); await again("p_two", { status: "canceled" }); expect(await states("PAYS2345")).toEqual({ p_one: "approved", p_new: "approved", p_two: "change", p_usd: "approved" })
})

it("keeps a partner of whom something was decided, and lets the others go with their terms", async () => {
  await partner("GOES2345"); await terms("GOES2345", dayAgo(1), 500, 1)
  expect((await ask("remove", { shop: "north", person: efua, code: "GOES2345" })).status).toBe(200)
  const kept = await ask("remove", { shop: "north", person: efua, code: "PAYS2345" }); expect(kept.status).toBe(409); expect(kept.body.error).toContain("Choose a last day")
})

it("changes nothing that was written, asks for no email it doesn't need, and names no partner in the history", async () => {
  for (const table of ["terms", "lines", "handed", "handed_lines"]) for (const what of [`delete from partners.${table}`, `update partners.${table} set ${table === "handed_lines" ? "handed = 1" : "who = 'x'"}`]) await expect(db.as("partners", (tx) => tx.query(what)), what).rejects.toThrow(/permission denied/)
  on.medusa.asked.length = 0; await look("PAYS2345"); expect(on.medusa.asked).toEqual([])
  const words = (await ask("history", {})).body.lines.map((l: { words: string }) => l.words)
  expect(words).toEqual(expect.arrayContaining([`Set 5% after 14 days for the referral code TIME2345, for orders from ${dayAgo(30)}`, "Approved what 1 order earned the referral code TIME2345", "Decided that 2 orders earn the referral code EYES2345 nothing", "Handed on to ERPNext what was approved for the referral code PAYS2345, as ACC-JV-1"]))
  expect(words.filter((w: string) => w.includes("earned the referral code TIME2345"))).toHaveLength(1); expect(words.join()).not.toMatch(/Secret|example|375|7\.50/i)
  const all = JSON.stringify((await db.pool.query("select * from partners.lines")).rows); expect(all).not.toMatch(/example/i)
})

it("keeps two shops apart", async () => {
  await partner("PAYS2345", {}, "south")
  expect((await ask("earnings", { ...where, shop: "south", code: "PAYS2345" })).body.partners[0]).toMatchObject({ orders: [], pay: [], handed: [], terms: [] })
  expect((await ask("hand-on", { ...where, shop: "south", person: efua, code: "PAYS2345", currency: "USD", amount: 750, upTo: "99", reference: "ACC-JV-9" })).status).toBe(409)
})

it("lets no row point to another shop's partner, also when the code would", async () => {
  await partner("NORTH234"); await partner("SOUTH234", {}, "south")
  const { rows: [south] } = await db.pool.query("select id from partners.partners where shop = 'south' and code = 'SOUTH234'")
  await expect(db.pool.query("insert into partners.terms (shop, partner, from_day, rate, waiting_days, staff, who) values ('north', $1, now(), 500, 1, 7, 'x')", [south.id])).rejects.toThrow(/foreign key/)
})
