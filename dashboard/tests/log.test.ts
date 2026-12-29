import { afterAll, beforeAll, expect, it } from "vitest"
import { startDashboard } from "./start"

// When Postgres refuses something, its error repeats what somebody typed, and Drizzle adds every value. None of it belongs in a log.
let board: Awaited<ReturnType<typeof startDashboard>>
beforeAll(async () => { board = await startDashboard() }, 90_000)
afterAll(async () => { await board?.stop() })

it("keeps people out of the log when a save or a page fails, and still says what failed", async () => {
  const owner = await board.signIn(board.owner); await owner.call("GET", "/shops?limit=1")
  board.sql("alter table brands add constraint no_abena check (contact_email <> 'abena.invented@example.test')"); board.sql("create unique index one_phone on brands (contact_phone)")
  expect((await owner.call("POST", "/brands", { name: "Abena Invented", contactName: "Abena Invented", contactEmail: "abena.invented@example.test", contactPhone: "+233200000001" })).status).toBe(500)
  for (const n of [1, 2]) await owner.call("POST", "/brands", { name: `Kofi Invented ${n}`, contactPhone: "+233200000002" })
  expect(board.log()).toContain("no_abena"); expect(board.log()).toContain('insert into')
  board.sql("alter table brands rename to brands_gone")
  await owner.go("/admin/collections/brands?search=Yaa.Invented%40example.test"); await owner.call("GET", "/brands?where[contactEmail][equals]=yaa.invented%40example.test")
  board.sql("alter table brands_gone rename to brands"); board.sql("alter table staff rename to staff_gone"); await owner.go("/admin"); board.sql("alter table staff_gone rename to staff")
  await new Promise((r) => setTimeout(r, 300)); expect(board.log()).toContain("42P01"); expect(board.log()).toContain("Failed query: select")
  expect(board.log().split("\n").filter((line) => /invented|2332000000/i.test(line))).toEqual([])
}, 60_000)
