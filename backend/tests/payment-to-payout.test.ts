// One order all the way with the real parts and the real ledger: paid, partly given back, delivered, the days to return over, paid out.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Ledger, Payouts } from "../src/ledger/index.js"
import { rulesShape } from "../src/ledger/shares.js"
import { Parts } from "../src/parts/index.js"
import { Database, Events, Rounds } from "../src/platform/index.js"
import { type Place, Registry, type Store } from "../src/registry/index.js"
import { orderWith, pretendOrders } from "./medusa-orders.js"
import { startBackend } from "./start.js"

const by = "test", person = { id: 1, name: "Esi" }, today = new Date().toISOString().slice(0, 10)
let on: Awaited<ReturnType<typeof startBackend>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, db: Database, parts: Parts, ledger: Ledger, payouts: Payouts, market: Store, ama: Place, kofi: Place
beforeAll(async () => {
  on = await startBackend(); medusa = await pretendOrders(); Object.assign(process.env, { MEDUSA_URL: medusa.url, PARTS_SECONDS: "300" })
  db = on.app.get(Database); parts = on.app.get(Parts, { strict: false }); ledger = on.app.get(Ledger, { strict: false }); payouts = on.app.get(Payouts, { strict: false }); const registry = on.app.get(Registry, { strict: false })
  const business = (name: string) => registry.makeBusiness({ name, country: "GH", by })
  market = await registry.makeStore({ business: (await business("Market")).id, key: "market", name: "Market", kind: "marketplace", by }); await registry.changeStore(market.id, { status: "open", by }); await registry.name(market.id, { system: "medusa", kind: "sales_channel", theirs: "sc_market" }, by)
  const place = async (handle: string) => {
    const b = await business(handle), p = await registry.makePlace({ store: market.id, business: b.id, name: handle, handle, by })
    await registry.setTerms(p.id, { firstDay: today, commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by })
    await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, $3, 1), ('shipping-profile', $4, $2, $5, 1)", [randomUUID(), b.id, `variant_${handle}`, p.id, `sp_${handle}`]); return p
  }
  ama = await place("ama"); kofi = await place("kofi")
  await ledger.setRules(market.id, rulesShape.parse({ way: "later" }), by)
})
afterAll(async () => { await medusa.stop(); await on.stop() })

const work = async () => { const events = on.app.get(Events); for (let i = 0; i < 4; i++) { await db.pool.query("update platform.jobs set run_after = now() where done_at is null and gave_up_at is null"); while (await events.runOne()); } }
const look = async (order: string) => { await db.as("parts", (tx) => on.app.get(Events).say(tx, { name: "parts.look_again" }, { order })); await work() }
const store = () => ({ business: market.business, store: market.id }), own = () => ({ business: kofi.business, place: kofi.id })
const balances = async () => { const b = await ledger.balances(store(), market.id), of = (p: Place) => b.sellers.find((s) => s.place === p.id); return { ama: of(ama), kofi: of(kofi), store: b.store![0]!.balance } }
const main = async () => Number((await db.pool.query("select sum(amount) n from ledger.lines where account = 'main'")).rows[0].n)

it("pays a seller exactly what is theirs, and not before it is", async () => {
  // Goods 99.98 and 37.50, delivery 30.00 and 17.00, tax inside: the customer pays 184.48.
  const id = "order_whole"; medusa.orders.set(id, orderWith(id, { channel: "sc_market", lines: [{ id: "a", variant: "variant_ama", pieces: 2, total: 99.98, tax: 13.04087 }, { id: "k", variant: "variant_kofi", pieces: 3, total: 37.5, tax: 4.891304 }], deliveries: [{ id: "da", profile: "sp_ama", total: 30, tax: 3.913 }, { id: "dk", profile: "sp_kofi", total: 17, tax: 2.21739 }] }))
  await look(id); const part = (await parts.list(own(), { view: "all", page: 1 })).parts[0]!.id, propose = () => payouts.propose(store(), "first", { id: randomUUID(), place: kofi.id, currency: "GHS" })
  // A tenth of the goods without tax stays with the store: 8.69 and 3.26.
  expect(await balances()).toMatchObject({ ama: { balance: 12998 - 869, free: 0 }, kofi: { balance: 5450 - 326, free: 0 }, store: 869 + 326 }); await expect(propose()).rejects.toMatchObject({ status: 409 })

  // One of three pieces goes back, and with it the commission on it.
  await parts.refund(own(), part, person, { goods: 1250, delivery: 0 }); await work(); await look(id)
  expect(await balances()).toMatchObject({ ama: { balance: 12129 }, kofi: { balance: 5450 - 1250 - 217, free: 0 }, store: 869 + 217 }); expect(await main()).toBe(18448 - 1250)

  // Delivered, and the days to return are over. Then the days of the seller's terms still count.
  const { parcel } = await parts.send(own(), part, person, { lines: [{ line: "k", pieces: 3 }], carrier: null, tracking: null }); await work(); await parts.arrived(own(), parcel, person); await work(); await expect(propose()).rejects.toMatchObject({ status: 409 })
  await db.pool.query("update parts.parts set delivered_at = now() - interval '15 days' where id = $1", [part]); await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("parts.close"); await work()
  const [{ days }] = (await db.pool.query("select round(extract(epoch from free_at - closed_at) / 86400)::int days from ledger.parts where part = $1", [part])).rows; expect(days).toBe(7); await expect(propose()).rejects.toMatchObject({ status: 409 })
  await db.pool.query("update ledger.parts set free_at = now() where part = $1", [part])

  const payout = await propose(); expect(payout).toMatchObject({ amount: 3983, state: "proposed" }); await payouts.approve(store(), "second", payout.id); await payouts.paid(store(), "second", payout.id, "BANK-1")
  // Said once to whoever tells the seller, with the payment itself.
  await payouts.paid(store(), "second", payout.id, "BANK-1"); expect((await db.pool.query("select said from platform.jobs where handler = 'sellers.payout-news'")).rows).toEqual([{ said: { payout: payout.id, place: kofi.id, currency: "GHS", amount: 3983, test: payout.test } }])
  expect(await balances()).toMatchObject({ ama: { balance: 12129, free: 0 }, kofi: { balance: 0, free: 0, onItsWay: 0 }, store: 1086 })
  // The seller reads the number that the customer knows, on every line about the order.
  const [{ number }] = (await db.pool.query("select number from parts.orders where id = $1", [id])).rows, { lines } = await ledger.statement({ business: kofi.business }, kofi.id); expect(number).toEqual(expect.any(Number)); expect(lines.filter((l) => l.order).map((l) => l.number)).toEqual(lines.filter((l) => l.order).map(() => number)); expect(lines.filter((l) => l.order).length).toBeGreaterThan(1)
  // What is left is exactly what belongs to the other seller and the store.
  expect(await main()).toBe(12129 + 1086)
})
