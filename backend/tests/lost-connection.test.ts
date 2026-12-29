import "reflect-metadata"
import pg from "pg"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { Database } from "../src/platform/index.js"
import { Rounds } from "../src/platform/rounds.js"
import { freshDatabase } from "./start.js"

// Postgres takes a connection away when it restarts, when a server moves, and by our own limit on idle transactions.
// Without a listener on that very connection, Node ends the whole program. Vitest reports it as an unhandled error.
let fresh: Awaited<ReturnType<typeof freshDatabase>>, db: Database, root: pg.Client
const said: string[] = []
beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation((line) => { said.push(String(line)) })
  fresh = await freshDatabase(); process.env.DATABASE_URL = fresh.url; db = new Database()
  root = new pg.Client(process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5432/postgres"); await root.connect()
})
afterAll(async () => { await db.onApplicationShutdown(); await root.end(); await fresh.drop() })

const cut = async () => { await root.query("select pg_terminate_backend(pid) from pg_stat_activity where datname = $1", [new URL(fresh.url).pathname.slice(1)]); await new Promise((r) => setTimeout(r, 200)) }
const write = "insert into sales.notices (id, topic, order_id) values ($1, 't', 'o')"
const kept = async () => (await db.pool.query("select id from sales.notices order by id")).rows.map((r) => r.id)

it("goes on when a connection is lost in the middle of a change, and keeps nothing of it", async () => {
  // While the program thinks or asks another system, while Postgres works, and just before the end.
  await expect(db.as("sales", async (tx) => { await tx.query(write, ["thinks"]); await cut(); await tx.query(write, ["after"]) })).rejects.toThrow()
  await expect(db.as("sales", async (tx) => { await tx.query(write, ["works"]); setTimeout(() => void cut(), 100); await tx.query("select pg_sleep(5)") })).rejects.toThrow()
  await expect(db.as("sales", async (tx) => { await tx.query(write, ["ends"]); await cut() })).rejects.toThrow()
  expect(await kept()).toEqual([])
  await db.as("sales", (tx) => tx.query(write, ["next"])); expect(await kept()).toEqual(["next"])
  expect(said.filter((l) => l.includes("database_lost")).length).toBeGreaterThanOrEqual(3)
})

it("goes on when idle connections and a round's own connection are lost", async () => {
  await Promise.all(Array.from({ length: 4 }, () => db.pool.query("select pg_sleep(0.05)"))); await cut()
  expect(await kept()).toEqual(["next"])
  const rounds = new Rounds(db); let ran = 0
  rounds.every("cut", () => 1, async () => { ran++; await cut() })
  await rounds.due().catch(() => {}); expect(ran).toBe(1); expect(await kept()).toEqual(["next"])
})
