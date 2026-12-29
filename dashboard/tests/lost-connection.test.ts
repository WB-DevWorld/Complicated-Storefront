import { afterAll, beforeAll, expect, it } from "vitest"
import { PORT, startDashboard } from "./start"

// Postgres takes connections away when it restarts. The dashboard has to be there afterwards without being started again.
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<(typeof board)["signIn"]>>
beforeAll(async () => { board = await startDashboard(); owner = await board.signIn(board.owner); await owner.call("GET", "/shops?limit=1") }, 90_000)
afterAll(async () => { await board?.stop() })

/** How many were taken away. */
const cut = async () => { const n = board.sql("select count(pg_terminate_backend(pid)) from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()")[0]; await new Promise((r) => setTimeout(r, 500)); return Number(n) }
const shops = (n: number) => Promise.all(Array.from({ length: n }, () => owner.call("GET", "/shops?limit=1").then((a) => a.status, () => 0)))

it("goes on when Postgres takes away connections that nobody uses", async () => {
  expect(await shops(12)).toEqual(Array(12).fill(200)); expect(await cut()).toBeGreaterThan(1)
  expect((await fetch(`http://localhost:${PORT}/healthz`)).ok).toBe(true); expect(await shops(3)).toEqual([200, 200, 200])
}, 60_000)

it("goes on when they are taken away while it saves", async () => {
  for (let i = 0; i < 5; i++) {
    const busy = Promise.all(Array.from({ length: 20 }, (_, j) => owner.call("POST", "/brands", { name: `Brand ${i} ${j}`, key: `brand-${i}-${j}` }).then((a) => a.status, () => 0)))
    await new Promise((r) => setTimeout(r, 15 + i * 25)); await cut(); await busy
  }
  expect((await fetch(`http://localhost:${PORT}/healthz`)).ok).toBe(true); expect(await shops(3)).toEqual([200, 200, 200])
}, 60_000)
