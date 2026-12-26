import "reflect-metadata"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { migrate } from "../src/migrate.js"
import { Database, event, Events, minorOf } from "../src/platform/index.js"
import { MOST, waitOf } from "../src/platform/events.js"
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
