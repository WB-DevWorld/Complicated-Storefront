// What staff see of orders in the dashboard: one shop's and no other's, whatever Medusa sends, and nothing of it kept.
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest"
import { Database } from "../src/platform/index.js"
import { ADMIN_KEY, BACKEND_KEY, orderOf, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>
const north = { channel: "sc_one", shop: "north", unmarked: false }, south = { channel: "sc_two", shop: "south", unmarked: false }
const ask = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/orders/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const list = async (more: object = {}, shop: object = north) => (await ask("list", { ...shop, list: "short", ...more })).json() as Promise<{ orders: { id: string }[]; on?: string; failed?: string }>
const one = async (id: string, shop: object = north) => (await ask("one", { ...shop, id })).json()
const ids = (x: { orders: { id: string }[] }) => x.orders.map((o) => o.id)
const at = (minute: number) => new Date(Date.parse("2026-12-20T10:00:00.000Z") - minute * 60_000).toISOString()
const put = (id: string, n: number, more: Record<string, unknown> = {}) => on.medusa.orders.set(id, orderOf(id, { display_id: n, created_at: at(n), metadata: { storefront: "north", secret_note: "what it cost us" }, ...more }))
const asked = () => on.medusa.asked.map((u) => new URL(u, "http://medusa"))

beforeAll(async () => {
  on = await startBackend()
  for (let n = 1; n <= 130; n++) put(`order_${n}`, n)
  put("order_same", 25); put("order_gone", 131, { status: "canceled" })
  put("order_south", 200, { sales_channel_id: "sc_two", metadata: { storefront: "south" } }); put("order_mark", 201, { metadata: { storefront: "south" } }); put("order_bare", 202, { metadata: null }); put("order_draft", 203, { is_draft_order: true }); put("order_channel", 204, { sales_channel_id: "sc_two" })
})
afterAll(() => on.stop())
afterEach(() => { on.medusa.careless = on.medusa.away = false; on.medusa.asked.length = 0; process.env.MEDUSA_ADMIN_KEY = ADMIN_KEY; vi.restoreAllMocks() })

it("opens only for the dashboard, and only for questions it knows", async () => {
  for (const what of ["list", "one"]) expect((await ask(what, { ...north, list: "short", id: "order_1" }, "x".repeat(40))).status).toBe(401)
  for (const body of [{ list: "short", shop: "north", unmarked: false }, { ...north, channel: "", list: "short" }, { ...north, list: "everything" }, { ...north, list: "short", fields: "*customer" }, { ...north, list: "short", before: "yesterday" }]) expect((await ask("list", body)).status, JSON.stringify(body)).toBe(400)
  for (const id of ["..", "../products", "order_1?fields=x", ""]) expect((await ask("one", { ...north, id })).status, id).toBe(400)
  expect(on.medusa.asked).toEqual([])
})

it("lists a shop's own orders, newest first, and goes on where it stopped without missing one of the same moment", async () => {
  const own = [...on.medusa.orders.values()].filter((o) => o.sales_channel_id === "sc_one" && (o.metadata as { storefront?: string } | null)?.storefront === "north" && !o.is_draft_order).map((o) => o.id)
  for (const careless of [false, true]) {
    on.medusa.careless = careless
    const all: string[] = []
    for (let before: string | undefined, i = 0; i < 20; i++) { const page = await list({ enough: 25, before }); all.push(...ids(page)); before = page.on; if (!before) break }
    expect(all).toHaveLength(132); expect(new Set(all)).toEqual(new Set(own)); expect(all.slice(24, 26).sort()).toEqual(["order_25", "order_same"]); expect(all.at(-1)).toBe("order_gone")
    expect(ids(await list({}, south))).toEqual(["order_south"]); expect(ids(await list({ unmarked: true }))).toHaveLength(133)
    expect(ids(await list({ status: "canceled" }))).toEqual(["order_gone"]); expect(ids(await list({ number: 3, enough: 1 }))).toEqual(["order_3"]); expect(ids(await list({ number: 200, enough: 1 }))).toEqual([]); expect(ids(await list({ from: at(2) }))).toEqual(["order_1", "order_2"])
  }
  for (const u of asked()) { expect(u.searchParams.getAll("sales_channel_id[]")).toHaveLength(1); expect(u.searchParams.get("limit")).toBe("100") }
})

it("gives one order to its own shop, and answers for another shop's as for one that doesn't exist", async () => {
  expect(await one("order_1")).toMatchObject({ order: { id: "order_1", display_id: 1, email: "somebody@example.com", total: 114.6, payment_status: "captured", payment_collections: [{ captured_amount: 114.6 }], metadata: { storefront: "north" } } })
  expect(asked()[0]!.search).toContain("sales_channel_id%5B%5D=sc_one")
  for (const careless of [false, true]) {
    on.medusa.careless = careless
    for (const id of ["order_south", "order_mark", "order_bare", "order_draft", "order_channel", "order_nope"]) { on.medusa.asked.length = 0; expect(await one(id), id).toEqual({ order: null }); expect(asked().map((u) => u.pathname), "never read whole").toEqual(["/admin/orders"]) }
  }
  on.medusa.careless = false
  expect(await one("order_bare", { ...north, unmarked: true })).toMatchObject({ order: { id: "order_bare" } })
})

it("passes on only what the pages show, and keeps and logs nothing", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  put("order_pot", 5, { items: [{ product_title: "Pot", variant_sku: "ver_1", variant: { metadata: { core: { code: "KP-7", counted: "1" }, cost: "what it cost us" } } }] })
  const pot = await one("order_pot"); expect(pot.order.items).toEqual([{ product_title: "Pot", variant_sku: "ver_1", variant: { metadata: { core: { code: "KP-7" } } } }]); on.medusa.orders.delete("order_pot")
  expect(JSON.stringify([await one("order_1"), await list()])).not.toMatch(/secret_note|cost us/)
  put("order_odd", 1, { items: "somebody@example.com" }); try { expect(await one("order_odd")).toEqual({ failed: "away" }) } finally { on.medusa.orders.delete("order_odd") }
  expect(log.mock.calls.flat().join()).toContain('"order":"order_odd"'); expect(log.mock.calls.flat().join()).not.toContain("somebody")
  const db = on.app.get(Database).pool, tables = (await db.query<{ t: string }>("select format('%I.%I', schemaname, tablename) t from pg_tables where schemaname not in ('pg_catalog', 'information_schema')")).rows
  for (const { t } of tables) expect(JSON.stringify((await db.query(`select * from ${t}`)).rows), t).not.toMatch(/somebody|order_1\b/)
})

it("says why there is nothing, and never sends an empty list for it", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {}), both = async () => [await list(), await one("order_1")]
  on.medusa.away = true; expect(await both()).toEqual([{ failed: "away" }, { failed: "away" }]); on.medusa.away = false
  process.env.MEDUSA_ADMIN_KEY = "wrong"; expect(await both()).toEqual([{ failed: "refused" }, { failed: "refused" }])
  process.env.MEDUSA_ADMIN_KEY = ""; expect(await both()).toEqual([{ failed: "unset" }, { failed: "unset" }])
  expect(log.mock.calls.flat()).toContain('{"event":"medusa_failed","about":"orders","status":503}')
})
