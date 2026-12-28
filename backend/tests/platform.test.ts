import "reflect-metadata"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { migrate } from "../src/migrate.js"
import { type BusinessId, Database, event, Events, minorOf } from "../src/platform/index.js"
import { MOST, waitOf } from "../src/platform/events.js"
import { inLane } from "../src/work.js"
import { freshDatabase } from "./start.js"

let fresh: Awaited<ReturnType<typeof freshDatabase>>, db: Database
beforeAll(async () => { fresh = await freshDatabase(); process.env.DATABASE_URL = fresh.url; db = new Database() })
afterAll(async () => { await db.onApplicationShutdown(); await fresh.drop() })

const paid = event<{ order: string }>("sales.test_paid")
const jobs = async () => (await db.pool.query("select handler, attempts, done_at is not null done, gave_up_at is not null gave_up from platform.jobs order by id")).rows
const clear = () => db.pool.query("truncate platform.jobs")
const kept = async () => (await db.pool.query("select id from sales.notices order by id")).rows.map((r) => r.id)
const keep = "insert into sales.notices (id, topic, order_id) values ($1, 't', 'o')"

it("lets an area reach only its own tables, whatever its code tries", async () => {
  await expect(db.as("sales", (tx) => tx.query("select * from platform.jobs"))).rejects.toThrow(/permission denied/)
  await expect(db.as("sales", (tx) => tx.query("drop table sales.orders"))).rejects.toThrow(/must be owner/)
  await expect(db.as("sales", (tx) => tx.query("select * from sales.orders"))).resolves.toEqual([])
})

it("runs again without doing anything twice", async () => {
  const said: string[] = []
  await Promise.all([migrate(fresh.url, (l) => said.push(l)), migrate(fresh.url, (l) => said.push(l))])
  expect(said).toEqual([])
})

it("keeps an event only together with the change it tells of", async () => {
  await clear()
  const events = new Events(db); events.on(paid, "sales", "count", async () => {})
  await expect(db.as("sales", async (tx) => { await events.say(tx, paid, { order: "1" }); throw new Error("no") })).rejects.toThrow("no")
  expect(await jobs()).toEqual([])
  await db.as("sales", (tx) => events.say(tx, paid, { order: "1" }))
  expect(await jobs()).toHaveLength(1)
})

it("gives an event to every listener, each once, with several workers at work", async () => {
  await clear()
  const events = new Events(db), seen: string[] = []
  for (const name of ["one", "two"]) events.on(paid, "sales", name, async (tx, { order }) => { await tx.query("select pg_sleep(0.01)"); seen.push(`${name} ${order}`) })
  await db.as("sales", async (tx) => { for (let i = 0; i < 10; i++) await events.say(tx, paid, { order: String(i) }) })
  await Promise.all(Array.from({ length: 4 }, async () => { while (await events.runOne()); }))
  // A worker that found every job taken stops early. The rest is done here.
  while (await events.runOne());
  expect(seen.toSorted()).toEqual(["one", "two"].flatMap((n) => Array.from({ length: 10 }, (_, i) => `${n} ${i}`)))
})

it("takes back what a failed job wrote, waits, and tries again", async () => {
  await clear(); vi.spyOn(console, "error").mockImplementation(() => {})
  const events = new Events(db); let fail = true
  events.on(paid, "sales", "write", async (tx, { order }) => { await tx.query(keep, [`job ${order}`]); if (fail) throw new Error("Medusa is away") })
  await db.as("sales", (tx) => events.say(tx, paid, { order: "7" }))
  expect(await events.runOne()).toBe(true)
  expect(await kept()).toEqual([])
  expect(await events.runOne()).toBe(false) // it waits
  fail = false
  await db.pool.query("update platform.jobs set run_after = now()")
  expect(await events.runOne()).toBe(true)
  expect(await kept()).toEqual(["job 7"])
  expect(await jobs()).toMatchObject([{ attempts: 2, done: true }])
})

it("stops after many tries and says that somebody must look", async () => {
  await clear()
  const events = new Events(db); events.on(paid, "sales", "never", async () => { throw new Error("never") })
  await db.as("sales", (tx) => events.say(tx, paid, { order: "8" }))
  await db.pool.query("update platform.jobs set attempts = $1", [MOST - 1])
  await events.runOne()
  await db.pool.query("update platform.jobs set run_after = now()")
  expect(await events.runOne()).toBe(false)
  expect(await events.waiting()).toMatchObject({ gaveUp: 1 })
  const hours = Array.from({ length: MOST - 1 }, (_, i) => waitOf(i + 1)).reduce((a, b) => a + b, 0) / 3600
  expect(hours).toBeGreaterThan(30)
})

it("turns amounts into whole minor units, and refuses what is no amount", () => {
  expect(minorOf(114.6, "GHS")).toBe(11460); expect(minorOf("0.07", "USD")).toBe(7); expect(minorOf(500, "JPY")).toBe(500); expect(minorOf(-1.1, "GHS")).toBe(-110)
  expect(minorOf(2.0833333333333335, "GHS")).toBe(208); expect(minorOf(1.005, "GHS")).toBe(101); expect(minorOf(-1.005, "GHS")).toBe(-101); expect(minorOf(1e-9, "GHS")).toBe(0)
  for (const bad of [null, undefined, "", "abc", Infinity, NaN]) expect(() => minorOf(bad, "GHS")).toThrow("Not an amount")
})

// ---- Fair turns ----
/** A worker's lane with 4 places, until `enough` says so. */
const atWork = async (events: Events, enough: () => boolean) => { const until = Date.now() + 20_000; await inLane(events, "usual", 4, () => !enough() && Date.now() < until) }
const fill = (turn: string, n: number, order = "slow") => db.pool.query("insert into platform.jobs (handler, said, turn) select 'sales.fair', jsonb_build_object('order', $2::text), $1 from generate_series(1, $3)", [turn, order, n])

it("lets no shop's waiting jobs hold up another's, however many there are", async () => {
  await clear()
  const events = new Events(db), seen: string[] = []; let most = 0, now = 0
  events.on(paid, "sales", "fair", async (tx, { order }) => { if (order === "slow") most = Math.max(most, ++now); await tx.query("select pg_sleep(0.05)"); if (order === "slow") now--; seen.push(order) })
  await fill("biz_big", 100_000); await db.pool.query("analyze platform.jobs")
  for (const other of ["biz_a", "biz_c"]) await fill(other, 1, other)
  const began = Date.now(); let took = 0
  await atWork(events, () => { const all = ["biz_a", "biz_c"].every((x) => seen.includes(x)); if (all && !took) took = Date.now() - began; return all && seen.length > 12 })
  expect(took).toBeGreaterThan(0); expect(took).toBeLessThan(2000)
  // Half of the places at most, also while nobody else asks.
  expect(most).toBe(2)
  await clear()
})

it("gives each shop with much to do the same share", async () => {
  await clear()
  const events = new Events(db), seen: string[] = []
  events.on(paid, "sales", "fair", async (_, { order }) => { seen.push(order) })
  await fill("x", 500, "x"); await fill("y", 50, "y"); await fill("", 50, "nobody")
  for (let i = 0; i < 60; i++) await events.runOne()
  for (const who of ["x", "y", "nobody"]) expect(seen.filter((s) => s === who), who).toHaveLength(20)
})

it("takes the turn from the event, from the transaction or from who says it, and keeps lanes apart", async () => {
  await clear()
  const mine = event<{ business: string }>("sales.test_mine"), business = `biz_${"0".repeat(8)}-0000-4000-8000-${"0".repeat(12)}` as BusinessId, events = new Events(db)
  events.on(paid, "sales", "quick", async () => {}, "payment"); events.on(mine, "sales", "many", async () => {}, "bulk")
  await db.as("sales", async (tx) => { await events.say(tx, paid, { order: "1" }); await events.say(tx, paid, { order: "2" }, "biz_said"); await events.say(tx, mine, { business: "biz_event" }) })
  await db.within({ business }, "sales", (tx) => events.say(tx, paid, { order: "3" }))
  expect((await db.pool.query("select lane, turn from platform.jobs order by id")).rows).toEqual([{ lane: "payment", turn: "" }, { lane: "payment", turn: "biz_said" }, { lane: "bulk", turn: "biz_event" }, { lane: "payment", turn: business }])
  expect(await events.due("usual", 9)).toEqual([]); expect(await events.due("payment", 9)).toHaveLength(3)
})

it("asks another system with no transaction open, and once although several workers look", async () => {
  await clear()
  let asked = 0, open = -1
  const make = () => { const e = new Events(db); e.onAsking(paid, "sales", "ask", { ask: async ({ order }) => { asked++
    // The other worker may be between two steps of its own look for a moment. One that this worker left open stays open for as long as it asks.
    for (let i = 0; i < 20 && open !== 0; i++) { open = (await db.pool.query("select count(*)::int n from pg_stat_activity where datname = current_database() and state like 'idle in transaction%'")).rows[0].n; if (open) await new Promise((r) => setTimeout(r, 10)) }
    await new Promise((r) => setTimeout(r, 50)); return `answer ${order}` }, keep: async (tx, _, answer) => { await tx.query(keep, [answer]) } }); return e }
  const [one, two] = [make(), make()]
  await db.as("sales", (tx) => one.say(tx, paid, { order: "5" })); const { id } = (await one.due("usual", 1))[0]!
  await Promise.all([one.run(id), two.run(id), two.runOne()])
  expect({ asked, open }).toEqual({ asked: 1, open: 0 }); expect(await kept()).toContain("answer 5"); expect(await jobs()).toMatchObject([{ attempts: 1, done: true }])
})

it("gives up an answer that comes too late, and one that belongs to another worker by now", async () => {
  await clear(); const said = vi.spyOn(console, "error").mockImplementation(() => {})
  const events = new Events(db); let stopped = false, answer: Promise<string> = new Promise(() => {})
  events.onAsking(paid, "sales", "late", { seconds: 0.1, ask: (_, signal) => { signal.addEventListener("abort", () => { stopped = true }); return answer }, keep: async (tx) => { await tx.query(keep, ["too late"]) } })
  await db.as("sales", (tx) => events.say(tx, paid, { order: "6" })); await events.runOne()
  expect(stopped).toBe(true); expect(await jobs()).toMatchObject([{ attempts: 1, done: false }]); expect(said.mock.lastCall![0]).toMatch(/No answer in 0.1 seconds/)
  // While this one asks, its time runs out and another worker takes the job.
  let give = (_: string) => {}; answer = new Promise((r) => { give = r })
  await db.pool.query("update platform.jobs set run_after = now()"); const run = events.runOne()
  await vi.waitFor(async () => expect((await jobs())[0].attempts).toBe(2)); await db.pool.query("update platform.jobs set run_after = now() + interval '1 hour'"); give("x"); await run
  expect(await kept()).not.toContain("too late"); expect(await jobs()).toMatchObject([{ attempts: 2, done: false }])
  // A worker that dies each time doesn't try for ever.
  await db.pool.query("update platform.jobs set attempts = $1, run_after = now()", [MOST]); await events.runOne()
  expect(await jobs()).toMatchObject([{ gave_up: true, attempts: MOST }])
})

it("says how old the oldest waiting job is and how many shops wait", async () => {
  await clear(); const events = new Events(db)
  await fill("a", 2); await fill("b", 1); await db.pool.query("update platform.jobs set run_after = now() - interval '20 minutes'"); await fill("c", 1)
  expect(await events.waiting()).toEqual({ late: 3, lateFor: 2, oldestSeconds: 1200, gaveUp: 0 })
  await clear(); expect(await events.waiting()).toEqual({ late: 0, lateFor: 0, oldestSeconds: 0, gaveUp: 0 })
})
