/**
 * A day's orders in an hour: the built back end with a real Postgres, its worker as a process of its own, and a pretend
 * Medusa. By hand, never in the checks: pnpm build in backend/, then pnpm test:scale orders. It starts its own Postgres
 * on port 5560 and throws it away.
 *   ORDERS=2000     order notices that come as fast as they are taken. The whole day: ORDERS=20000
 *   RATE=5.6 SECONDS=20   the other test: notices at a steady rate
 *   WORKERS=1       worker processes
 *   SELLERS=200     sellers in the one marketplace. MEDUSA_MS=30: how long Medusa takes for an answer
 * What it said: docs/quality/LOAD-TESTS.md. Nothing here is a real order, seller or payment.
 */
import { createHmac, randomUUID } from "node:crypto"
import { existsSync } from "node:fs"
import { createServer } from "node:http"
import { createRequire } from "node:module"
import { afterAll, beforeAll, expect, it } from "vitest"
import { at, machine, memoryOf, pause, postgres, type Program, program, watch } from "./machine"

const { env } = process, number = (name: string, usual: number) => Number(env[name] ?? usual)
const ORDERS = number("ORDERS", 2000), RATE = number("RATE", 5.6), SECONDS = number("SECONDS", 20), WORKERS = number("WORKERS", 1), SELLERS = number("SELLERS", 200), MEDUSA_MS = number("MEDUSA_MS", 30), PORT = 3450, MEDUSA = 3451, GOAL = 20_000 / 3600
const KEY = "test-only-test-only-test-only-test-only", by = "load-test", dist = new URL("../../backend/dist/", import.meta.url), pg = createRequire(new URL("../../backend/package.json", import.meta.url))("pg")
type Rows = { rows: Record<string, any>[] }
let base: ReturnType<typeof postgres>, db: { query: (sql: string, values?: unknown[]) => Promise<Rows>; end: () => Promise<void> }, back: Program, workers: Program[] = [], settings: Record<string, string>, asked = 0

// ---- The pretend Medusa: an order is made from its number alone, the same each time ----
/** order_m5: two sellers of the marketplace. order_all1: every seller of it. order_o7: the other store, with one seller. */
function sellersOf(id: string) { const n = Number(/\d+$/.exec(id)![0]); return id.startsWith("order_all") ? Array.from({ length: SELLERS }, (_, i) => i) : id.startsWith("order_o") ? [-1] : [n % SELLERS, (n % SELLERS + 1 + Math.floor(n / SELLERS) % (SELLERS - 1)) % SELLERS] }
const leavesOf = (id: string) => sellersOf(id).map((s, i) => ({ s, goods: 1000 + (Number(/\d+$/.exec(id)![0]) * 37 + i * 101) % 9000, delivery: 500 }))
const totalOf = (id: string) => leavesOf(id).reduce((n, l) => n + l.goods + l.delivery, 0)
function orderOf(id: string) {
  const leaves = leavesOf(id), goods = leaves.reduce((n, l) => n + l.goods, 0) / 100, delivery = leaves.reduce((n, l) => n + l.delivery, 0) / 100, total = totalOf(id) / 100, now = new Date().toISOString()
  return { id, display_id: Number(/\d+$/.exec(id)![0]) + 1, status: "pending", payment_status: "captured", currency_code: "ghs", sales_channel_id: channelOf(id), created_at: now, updated_at: now, cart: { id: `cart_${id}` }, metadata: null,
    item_total: goods, item_tax_total: 0, shipping_total: delivery, shipping_tax_total: 0, discount_total: 0, tax_total: 0, total, fulfillments: [],
    items: leaves.map((l, i) => ({ id: `line_${id}_${i}`, product_id: `prod_${l.s}`, variant_id: `variant_${l.s}`, product_title: "Goods", variant_title: "Default variant", quantity: 1, total: l.goods / 100, tax_total: 0 })),
    shipping_methods: leaves.map((l, i) => ({ id: `way_${id}_${i}`, name: "Delivery", shipping_option_id: `so_${l.s}`, total: l.delivery / 100, tax_total: 0, shipping_option: { shipping_profile_id: `sp_${l.s}` } })),
    payment_collections: [{ captured_amount: total, refunded_amount: 0, payments: [{ id: `pay_${id}`, payment_session_id: `payses_${id}`, captured_at: now, captures: [{ amount: total }], refunds: [], data: { paystackTxRef: `ref_${id}`, paystackTxData: { domain: "test" } } }] }] }
}
const medusa = createServer((q, r) => { asked++; const id = /^\/admin\/orders\/(\w+)/.exec(q.url!)?.[1]; setTimeout(() => { r.writeHead(id ? 200 : 404, { "content-type": "application/json" }); r.end(JSON.stringify(id ? { order: orderOf(id) } : {})) }, MEDUSA_MS) })

/** Which store an order is in. Medusa's notice names it too, and the stores take turns by it. */
const channelOf = (id: string) => (id.startsWith("order_o") ? "sc_other" : "sc_market")
const notice = async (order: string, id: string = randomUUID()) => {
  const body = JSON.stringify({ id, topic: "order.placed", order: { id: order, sales_channel_id: channelOf(order) } }), time = String(Math.floor(Date.now() / 1000))
  const a = await fetch(`http://127.0.0.1:${PORT}/medusa/notices`, { method: "POST", body, headers: { "content-type": "application/json", "x-medusa-timestamp": time, "x-medusa-signature": createHmac("sha256", KEY).update(`${time}.${body}`).digest("base64") } })
  if (a.status !== 204) throw new Error(`A notice was answered ${a.status}`)
}
const waiting = async () => (await db.query("select count(*)::int n, coalesce(extract(epoch from now() - min(made_at)), 0)::float oldest from platform.jobs where done_at is null and gave_up_at is null")).rows[0] as { n: number; oldest: number }
/** Seconds from each order's notice to its entry in the ledger. The regular look at orders that are done already, every PARTS_SECONDS, isn't part of it. A job's own time is when its transaction began, so the last few ms are missing. */
const tookOf = async (like: string) => (await db.query(`select extract(epoch from max(j.done_at) - min(j.made_at))::float s from platform.jobs j where j.said->>'order' like $1 and j.handler <> 'parts.look-again' group by j.said->>'order'`, [like])).rows.map((r) => r.s as number)
const startWorkers = async () => { workers = await Promise.all(Array.from({ length: WORKERS }, () => program(["backend/dist/worker.js"], settings))) }
const stopWorkers = async () => { await Promise.all(workers.map((w) => w.stop())); workers = [] }

beforeAll(async () => {
  if (!existsSync(new URL("parts/index.js", dist))) throw new Error("Build the back end first: pnpm build in backend/")
  base = postgres(); await new Promise<void>((r) => medusa.listen(MEDUSA, "127.0.0.1", r))
  db = new pg.Client(base.url); await (db as any).connect(); await db.query("create role load login createrole"); await db.query("create database load owner load"); await db.end()
  settings = { DATABASE_URL: base.owner, MEDUSA_URL: `http://127.0.0.1:${MEDUSA}`, MEDUSA_ADMIN_KEY: "test-only-admin", MEDUSA_NOTICE_KEY: KEY, BACKEND_KEY: KEY, PARTS_SECONDS: env.PARTS_SECONDS ?? "300", PORT: String(PORT), HOSTNAME: "127.0.0.1" }
  await program(["backend/dist/migrate.js"], settings).then(async (p) => { while (!p.ended()) await pause(50); if (p.ended() !== "0") throw new Error(p.log()) })
  // The superuser, so that the counts at the end see every row.
  const all = new URL(base.url); all.pathname = "/load"; db = new pg.Client(all.href); await (db as any).connect()
  back = await program(["backend/dist/main.js"], settings, `http://127.0.0.1:${PORT}/health`)

  // One marketplace with its sellers, and one other store, made as the platform makes them.
  Object.assign(process.env, settings)
  const load = (file: string) => import(/* @vite-ignore */ new URL(file, dist).href), app = await (await load("app.js")).makeApp(false), { Registry } = await load("registry/index.js"), registry = app.get(Registry)
  const business = (name: string) => registry.makeBusiness({ name, country: "GH", by }), first = new Date().toISOString().slice(0, 10)
  const market = await registry.makeStore({ business: (await business("Market")).id, key: "market", name: "Market", kind: "marketplace", by }), other = await registry.makeStore({ business: (await business("Other")).id, key: "other", name: "Other", by })
  for (const [s, channel] of [[market, "sc_market"], [other, "sc_other"]]) { await registry.changeStore(s.id, { status: "open", by }); await registry.name(s.id, { system: "medusa", kind: "sales_channel", theirs: channel }, by) }
  for (let i = 0; i < SELLERS; i++) {
    const b = await business(`Seller ${i}`), place = await registry.makePlace({ store: market.id, business: b.id, name: b.name, handle: `seller-${i}`, by })
    await registry.setTerms(place.id, { firstDay: first, commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 7, by })
    // No function makes these two links yet, so they are written as backend/tests/parts.test.ts writes them.
    await db.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, $3, 1), ('shipping-profile', $4, $2, $5, 1)", [randomUUID(), b.id, `variant_${i}`, place.id, `sp_${i}`])
  }
  await app.close()
  // What making them left to do is done before anything is measured.
  await startWorkers(); while ((await waiting()).n) await pause(200); await stopWorkers(); await db.query("delete from platform.jobs")
}, 180_000)
afterAll(async () => { await stopWorkers(); await back?.stop(); await db?.end().catch(() => {}); medusa.close(); medusa.closeAllConnections(); base?.stop() }, 60_000)

/** Every order that was told of is there once, with a part and a sale for each seller, and all of it adds up. */
async function exact(ids: string[]) {
  const parts = ids.reduce((n, id) => n + sellersOf(id).length, 0), money = ids.reduce((n, id) => n + totalOf(id), 0), of = async (sql: string) => (await db.query(sql)).rows[0]
  expect(await of(`select (select count(*)::int from sales.orders) sales, (select sum(total)::float from sales.orders) sold, (select count(*)::int from parts.orders where paid_at is not null and trouble is null) orders, (select count(*)::int from parts.parts where state = 'ready') parts,
    (select sum(goods + delivery)::float from parts.parts) amounts, (select count(*)::int from parts.lines) lines, (select count(*)::int from ledger.payments) payments, (select sum(amount)::float from ledger.payments) paid, (select count(*)::int from ledger.entries where kind = 'sale') entries`))
    .toEqual({ sales: ids.length, sold: money, orders: ids.length, parts, amounts: money, lines: parts, payments: ids.length, paid: money, entries: parts })
  expect((await db.query("select entry from ledger.lines group by entry, currency having sum(case when account in ('main', 'cash') then amount else -amount end) <> 0")).rows).toEqual([])
  expect((await db.query("select o.id from parts.orders o join registry.stores s on s.id = o.store where (s.key = 'other') <> (o.id like 'order_o%')")).rows).toEqual([])
  expect(await of("select count(*) filter (where done_at is null)::int undone, count(*) filter (where gave_up_at is not null)::int gave_up from platform.jobs")).toEqual({ undone: 0, gave_up: 0 })
}
const told: string[] = [], fresh = (id: string) => { told.push(id); return id }

it(`keeps up with ${RATE} orders a second`, async () => {
  await startWorkers(); let oldest = 0
  const { cpu, others, load } = await watch({ ...Object.fromEntries(workers.map((w, i) => [`worker ${i + 1}`, w.pid])), "back end": back.pid }, async () => {
    const start = performance.now(), sent: Promise<void>[] = []
    for (let n = 0; n < RATE * SECONDS; n++) { await pause(Math.max(0, start + n * 1000 / RATE - performance.now())); sent.push(notice(fresh(n % 10 ? `order_m${n}` : `order_o${n}`))); if (n % 5 === 0) oldest = Math.max(oldest, (await waiting()).oldest) }
    await Promise.all(sent); while ((await waiting()).n) await pause(100)
  })
  const took = await tookOf("order_%")
  console.log(`${machine()}. ${WORKERS} worker(s), Medusa ${MEDUSA_MS} ms, other work ${others.toFixed(1)} cores, load ${load.toFixed(1)}. MEASURED at ${RATE} orders a second for ${SECONDS} s: from the notice to the ledger, middle ${at(took, .5).toFixed(2)} s, 95% ${at(took, .95).toFixed(2)} s, longest ${at(took, 1).toFixed(2)} s. Oldest waiting job seen: ${oldest.toFixed(1)} s. Processor seconds: ${Object.entries(cpu).map(([k, s]) => `${k} ${s.toFixed(1)}`).join(", ")}`)
  await stopWorkers(); await exact(told)
}, (SECONDS + 300) * 1000)

it(`takes ${ORDERS} notices at once, loses none and doubles none`, async () => {
  await db.query("delete from platform.jobs"); asked = 0
  const ids = Array.from({ length: ORDERS }, (_, i) => fresh(`order_m${1_000_000 + i}`)), lines: string[] = []
  // As Medusa does when it isn't sure: one in a hundred comes twice, and one in a hundred orders is told of again later.
  const all = ids.flatMap((id, i) => { const one = randomUUID(); return i % 100 === 1 ? [[id, one], [id, one]] : i % 100 === 2 ? [[id, one], [id, randomUUID()]] : [[id, one]] }) as [string, string][], left = [...all]
  let began = performance.now()
  await Promise.all(Array.from({ length: 10 }, async () => { for (let x = left.shift(); x; x = left.shift()) await notice(...x) }))
  lines.push(`Taking in ${all.length} notices, 10 at a time: ${(all.length / (performance.now() - began) * 1000).toFixed(0)} a second.`)
  // Another store's order comes when all of these wait already, and so does one basket with goods of every seller.
  const before = told.length - ORDERS, last = [fresh("order_o1000000"), fresh("order_all1")]; for (const id of last) await notice(id)
  await startWorkers(); began = performance.now(); const postgres = base.cpu()
  let most = 0
  const { cpu, seconds, others, load } = await watch(Object.fromEntries(workers.map((w, i) => [`worker ${i + 1}`, w.pid])), async () => {
    for (let next = 0; ; await pause(500)) {
      const now = await waiting(); most = Math.max(most, now.oldest)
      if (performance.now() - began > next) { const { n } = (await db.query("select count(*)::int n from ledger.payments")).rows[0]!; lines.push(`After ${Math.round((performance.now() - began) / 1000)} s: ${n - before} orders done, ${now.n} jobs waiting, the oldest for ${now.oldest.toFixed(0)} s`); next += Math.max(10_000, ORDERS * 5) }
      if (!now.n) break
    }
  })
  const memory = workers.map((w) => memoryOf(w.pid).most), rate = ORDERS / seconds, other = (await tookOf(last[0]!))[0]!, jobs = (await db.query("select count(*)::int n, max(attempts) most from platform.jobs")).rows[0]!
  lines.push(`${ORDERS} orders in ${seconds.toFixed(0)} s: ${rate.toFixed(1)} a second. Oldest job waited ${most.toFixed(0)} s. ${(jobs.n / ORDERS).toFixed(1)} jobs and ${(asked / ORDERS).toFixed(1)} questions to Medusa for an order; no job was tried more than ${jobs.most} time(s).`,
    `The other store's one order, told of last, waited ${other.toFixed(0)} s: the stores take turns.`,
    `Processor time for an order: workers ${(Object.values(cpu).reduce((a, b) => a + b, 0) / ORDERS * 1000).toFixed(1)} ms, Postgres ${((base.cpu() - postgres) / ORDERS * 1000).toFixed(1)} ms. Memory of a worker: ${memory.join(", ")} MB. Other work, this test and Postgres: ${others.toFixed(1)} cores, load ${load.toFixed(1)}`)
  console.log([`${machine()}. ${WORKERS} worker(s), ${SELLERS} sellers in one store, Medusa ${MEDUSA_MS} ms. MEASURED:`, ...lines, `CALCULATED: 20,000 orders would take ${(20_000 / rate / 60).toFixed(0)} minutes at this speed. The target is ${GOAL.toFixed(1)} a second.`].join("\n"))
  await stopWorkers(); await exact(told)
}, 3_600_000)
