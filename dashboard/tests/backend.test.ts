// The dashboard beside the built back end: what it counted itself, handed over and shown from there, and back again.
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { ORIGIN, PORT, KEY, startDashboard } from "./start"

const BACK = PORT + 3000, BACKEND_KEY = "test-only-back-end-test-only-back-end", server = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/postgres"
const name = `dashboard_test_backend_${process.pid}`, url = new URL(server)
url.pathname = `/${name}`
const root = (line: string, at = server) => execFileSync("psql", [at, "-Atc", line], { encoding: "utf8" }).trim()
const env = { ...process.env, DATABASE_URL: url.href, PORT: String(BACK), HOSTNAME: "127.0.0.1", BACKEND_KEY }
const settings: Record<string, string> = {}
let back: ChildProcess | undefined, board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>, north: number

const until = async (what: () => Promise<boolean> | boolean) => { for (let i = 0; i < 150; i++) { if (await what()) return; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never came: ${what}`) }
const backStarts = async () => { back = spawn("node", ["dist/main.js"], { cwd: "../backend", stdio: "inherit", env }); await until(() => fetch(`http://127.0.0.1:${BACK}/healthz`).then((a) => a.ok, () => false)) }
const backStops = () => new Promise<void>((done) => { if (!back) return done(); back.once("exit", () => done()); back.kill(); back = undefined })
/** The dashboard starts again with the back end, or without. */
const use = async (on: boolean) => { Object.assign(settings, { BACKEND_URL: on ? `http://127.0.0.1:${BACK}` : "", BACKEND_KEY: on ? BACKEND_KEY : "" }); await board.nextDay() }

const day = (ago = 0) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const row = (more: object = {}) => ({ shop: "north", day: day(), country: "gh", steps: { visit: 3, basket: 2, order: 1 }, sources: { search: 3 }, emptyFor: { "purple ladder": 3, "kofi mensah": 1 }, sold: { prod_1: 4 }, reads: { "articles/how-to": 5 }, landed: { "ai articles/how-to": 2 }, led: { "articles/how-to": 1 }, ...more })
const batch = (...totals: object[]) => ({ batch: randomUUID(), totals })
const send = async (body: object) => (await fetch(`${ORIGIN}/totals`, { method: "POST", headers: { authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) })).status
/** What the monitoring reads about the back end, without a key. */
const alerts = async () => (await (await fetch(`${ORIGIN}/health/alerts`)).json())
/** What a person reads on the page, without its marks. */
const page = async (query = "") => (await (await owner.go(`/admin/totals?shop=north&days=90${query}`)).text()).replace(/<(script|style|head)\b[\s\S]*?<\/\1>/g, "").replaceAll("<!-- -->", "").replace(/<[^>]+>/g, "|").replace(/[|\s]*\|[|\s]*/g, "|")
const sold = async () => { const a = await fetch(`${ORIGIN}/sold`, { headers: { authorization: `Bearer ${KEY}` } }); return a.ok ? (await a.json()).shops : a.status }
const copy = async () => (await owner.call("GET", `/shops/${north}/export`)).body.totals
const everything = async () => ({ page: await page(), ghana: await page("&country=gh"), sold: await sold(), copy: await copy() })

beforeAll(async () => {
  root(`create database ${name}`)
  execFileSync("node", ["dist/migrate.js"], { cwd: "../backend", env })
  board = await startDashboard(settings)
  owner = await board.signIn(board.owner)
  north = (await owner.call("GET", "/shops?where[key][equals]=north&draft=true&depth=0")).body.docs[0].id
  expect((await owner.call("PATCH", `/shops/${north}`, { selling: { ratesUrl: null }, signals: { sold: { on: true, least: 2, days: "90" } }, _status: "published" })).status).toBe(200)
}, 120_000)
afterAll(async () => { await board.stop(); await backStops(); root(`drop database ${name} with (force)`) })

it("shows the same from the back end as it counted itself, loses nothing while it is away, and can go back", async () => {
  for (const b of [batch(row()), batch(row({ country: null }), row({ day: day(20), country: "ng", emptyFor: { "purple ladder": 1 } }))]) expect(await send(b)).toBe(204)
  const before = await everything()
  expect(before.page).toContain("purple ladder"); expect(before.page).not.toContain("kofi mensah"); expect(before.page).toContain("articles/how-to"); expect(before.sold).toEqual({ north: { prod_1: 12 } }); expect(before.copy.length).toBeGreaterThan(15)

  expect(await alerts()).toMatchObject({ status: "ok", checks: { serverErrors: "ok", backEnd: "off", jobs: "off" } })
  await backStarts(); await use(true)
  await until(async () => (await sold()).north?.prod_1 === 12)
  expect(await everything()).toEqual(before)

  // From now on it counts there and not here. A batch that comes twice counts once.
  const kept = board.sql("select sum(count) from total_rows"), more = batch(row({ emptyFor: {} }), row({ shop: "nowhere" }))
  for (const b of [more, more, batch(row({ shop: "nowhere" }))]) expect(await send(b)).toBe(204)
  expect(await sold()).toEqual({ north: { prod_1: 16 } }); expect(board.sql("select sum(count) from total_rows")).toEqual(kept)
  expect(root("select count(*) from measuring.totals where shop <> 'north'", url.href)).toBe("0")

  // Away: the shop hears it, keeps its batch and the numbers it has. The rest of the dashboard goes on.
  expect((await alerts()).checks).toMatchObject({ backEnd: "ok", jobs: "ok" })
  root("insert into platform.jobs (handler, said, gave_up_at) values ('nobody', '{}', now())", url.href)
  expect(await alerts()).toMatchObject({ status: "attention", checks: { backEnd: "ok", jobs: "attention" } })
  root("delete from platform.jobs where handler = 'nobody'", url.href)
  await backStops()
  expect(await alerts()).toMatchObject({ status: "attention", checks: { backEnd: "attention", jobs: "unknown" } })
  const late = batch(row({ emptyFor: {} }))
  expect(await send(late)).toBe(500); expect(await sold()).toBe(503)
  expect(await page()).toContain("The numbers can&#x27;t be shown right now")
  expect((await owner.go(`/api/shops/${north}/export`)).status).toBe(503); expect((await owner.go("/admin/texts?shop=north")).status).toBe(200)
  await backStarts(); expect(await send(late)).toBe(204); expect(await sold()).toEqual({ north: { prod_1: 20 } })

  // Going back: the dashboard counts again from what it had. Forward again: nothing is lost and nothing counts twice.
  await use(false)
  expect(await everything()).toEqual(before); expect(await send(batch(row({ emptyFor: {} })))).toBe(204); expect(await sold()).toEqual({ north: { prod_1: 16 } })
  await use(true); await until(async () => (await sold()).north?.prod_1 === 24)
  expect(await sold()).toEqual({ north: { prod_1: 24 } })
}, 240_000)
