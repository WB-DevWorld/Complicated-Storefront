import "reflect-metadata"
import { createHmac, randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import pg from "pg"
import { AREAS, roleOf } from "../src/platform/database.js"
import { migrate } from "../src/migrate.js"

const server = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5432/postgres"
export const NOTICE_KEY = "test-only-test-only-test-only-test-only", ADMIN_KEY = "test-only-admin", BACKEND_KEY = "test-only-door-test-only-door-test-only"

/** An empty database of this test file's own, brought up to date by a login that is no superuser, as on a server. */
export async function freshDatabase() {
  const name = `backend_test_${process.pid}_${randomUUID().slice(0, 8)}`, root = new pg.Client(server)
  await root.connect()
  await root.query(`create role ${name} login createrole password 'test-only'`)
  await root.query(`create database ${name} owner ${name}`)
  // One test file after another: two that make the areas' roles in the same moment would shut each other out.
  await root.query("select pg_advisory_lock(7403301)")
  // Roles belong to the whole server. The first test makes an area's role, and the next tests' logins need it given to them.
  const roles = (await root.query<{ rolname: string }>("select rolname from pg_roles where rolname = any($1)", [AREAS.map(roleOf)])).rows
  for (const { rolname } of roles) await root.query(`grant ${rolname} to ${name} with admin option`)
  const url = new URL(server); url.pathname = `/${name}`; url.username = name; url.password = "test-only"
  try { await migrate(url.href, () => {}) } finally { await root.query("select pg_advisory_unlock(7403301)") }
  const drop = async () => { await root.query(`drop database ${name} with (force)`); await root.query(`drop role ${name}`).catch(() => {}); await root.end() }
  return { url: url.href, drop }
}

/**
 * A list as Medusa 2.24.3 answers it, tried on the real one on 27 December 2026: 15 orders or 20 payments unless told
 * otherwise, only the fields asked for, and a word it doesn't know is passed over without an error.
 */
function listed(name: "orders" | "payments", all: Record<string, unknown>[], q: URLSearchParams): [number, object?] {
  const ids = q.getAll("id[]"), from = Date.parse(q.get("updated_at[$gte]") ?? "1970-01-01"), offset = Number(q.get("offset") ?? 0), limit = Number(q.get("limit") ?? (name === "orders" ? 15 : 20))
  const time = (x: Record<string, unknown>) => Date.parse(String(x.updated_at)), channels = q.getAll("sales_channel_id[]"), made = (x: Record<string, unknown>) => String(x.created_at)
  const found = all.filter((x) => (!ids.length || ids.includes(String(x.id))) && time(x) >= from && (!channels.length || channels.includes(String(x.sales_channel_id))) && (!q.has("status") || x.status === q.get("status"))
    // Its search also looks through emails, phone numbers and addresses.
    && (!q.has("q") || JSON.stringify(x).includes(q.get("q")!)) && made(x) >= (q.get("created_at[$gte]") ?? "") && (!q.has("created_at[$lt]") || made(x) < q.get("created_at[$lt]")!))
  if (q.get("order") === "-created_at") found.sort((a, b) => made(b).localeCompare(made(a)))
  if (q.get("order") === "updated_at") found.sort((a, b) => time(a) - time(b))
  // It adds an order's payment status by itself.
  const fields = new Set([...(q.get("fields") ?? "id").split(",").map((f) => f.split(".")[0]!), "payment_status"])
  return [200, { [name]: found.slice(offset, offset + limit).map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => fields.has(k)))), count: found.length, offset, limit }]
}

/** Products and stock locations of a sales channel as Medusa 2.24.3 answers, tried on the real one on 28 December 2026: 50 or 20 unless told otherwise, and an unknown channel has none. */
function offered(name: "products" | "stock_locations", all: Record<string, any>[], q: URLSearchParams): [number, object] {
  const channels = q.getAll("sales_channel_id[]"), offset = Number(q.get("offset") ?? 0), limit = Number(q.get("limit") ?? (name === "products" ? 50 : 20)), found = all.filter((x) => x.sales_channels.some((c: { id: string }) => channels.includes(c.id)))
  if (q.get("order") === "id") found.sort((a, b) => (a.id < b.id ? -1 : 1))
  const fields = new Set((q.get("fields") ?? "id").split(",").map((f) => f.split(".")[0]!))
  return [200, { [name]: found.slice(offset, offset + limit).map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => fields.has(k)))), count: found.length, offset, limit }]
}

/** The whole service with a pretend Medusa, whose orders a test may change. */
export async function startBackend() {
  const database = await freshDatabase()
  const medusa = { orders: new Map<string, Record<string, unknown>>(), payments: new Map<string, Record<string, unknown>>(), products: new Map<string, Record<string, any>>(), places: [] as Record<string, any>[], away: false, /** Medusa forgets every filter. */ careless: false, asked: [] as string[], /** Runs before each answer: a test may change things in the middle. */ before: (_: URL) => {} }
  const pretend = createServer((request, response) => {
    medusa.asked.push(request.url ?? "")
    const url = new URL(request.url ?? "", "http://medusa"), id = /^\/admin\/orders\/(\w+)$/.exec(url.pathname)?.[1], list = /^\/admin\/(orders|payments)$/.exec(url.pathname)?.[1] as "orders" | "payments" | undefined
    medusa.before(url)
    const good = request.headers.authorization === `Basic ${Buffer.from(`${ADMIN_KEY}:`).toString("base64")}`, order = medusa.orders.get(id ?? "")
    const goods = /^\/admin\/(products|stock-locations)$/.exec(url.pathname)?.[1]
    const [status, body] = medusa.away ? [503] : !good ? [401] : goods === "products" ? offered("products", [...medusa.products.values()], url.searchParams) : goods ? offered("stock_locations", medusa.places, url.searchParams) : list ? listed(list, [...medusa[list].values()], medusa.careless ? new URLSearchParams([...url.searchParams].filter(([k]) => ["fields", "limit", "offset", "order"].includes(k))) : url.searchParams) : order ? [200, { order }] : [404]
    response.statusCode = status!; response.end(JSON.stringify(body ?? {}))
  })
  await new Promise<void>((done) => pretend.listen(0, "127.0.0.1", done))
  Object.assign(process.env, { DATABASE_URL: database.url, MEDUSA_NOTICE_KEY: NOTICE_KEY, MEDUSA_ADMIN_KEY: ADMIN_KEY, BACKEND_KEY, MEDUSA_URL: `http://127.0.0.1:${(pretend.address() as AddressInfo).port}` })
  const { makeApp } = await import("../src/app.js")
  const app = await makeApp(false)
  await app.listen(0, "127.0.0.1")
  const address = await app.getUrl()

  /** Sends a notice the way Medusa does. */
  const notice = (topic: string, order: string, o: { id?: string; key?: string; at?: number; channel?: string } = {}) => {
    const body = JSON.stringify({ id: o.id ?? randomUUID(), topic, occurred_at: new Date().toISOString(), order: { id: order, sales_channel_id: o.channel } }), time = String(Math.floor((o.at ?? Date.now()) / 1000))
    return fetch(`${address}/medusa/notices`, { method: "POST", body, headers: { "content-type": "application/json", "x-medusa-timestamp": time, "x-medusa-signature": createHmac("sha256", o.key ?? NOTICE_KEY).update(`${time}.${body}`).digest("base64") } })
  }
  const stop = async () => { await app.close(); pretend.close(); await database.drop() }
  return { app, address, medusa, notice, stop }
}

/** A payment as Medusa's admin lists it. When money comes or goes back, its time moves, and the order's own time does not. */
export const paymentOf = (id: string, order: string | null, updated_at: string) => ({ id, updated_at, data: { email: "somebody@example.com" }, payment_collection: { id: `paycol_${id}`, order: order ? { id: order } : null } })

/** An order as Medusa's admin sends it: two pieces of 50.00 with a tenth off, tax inside, and delivery. */
export const orderOf = (id: string, more: Record<string, unknown> = {}) => ({ id, display_id: 41, payment_status: "captured", sales_channel_id: "sc_one", created_at: "2026-12-20T10:00:00.000Z", updated_at: "2026-12-20T10:00:00.000Z", status: "pending", currency_code: "ghs",
  metadata: { storefront: "north", referral_code: "AMA12345", referral_at: "2026-12-19T08:00:00.000Z", campaign_source: "facebook", campaign_medium: "", campaign_name: "paint week", campaign_at: "2026-12-20T09:00:00.000Z" }, email: "somebody@example.com", item_total: 90, item_tax_total: 15, shipping_total: 24.6, shipping_tax_total: 4.1, tax_total: 19.1, discount_total: 10, total: 114.6,
  payment_collections: [{ captured_amount: 114.6, refunded_amount: 0 }], ...more })

type Part = { needs?: number; at?: Record<string, [stocked: number, reserved: number]> }
export type KindSent = { id: string; title?: string; sku?: string | null; counted?: boolean; backorder?: boolean; parts?: Part[] }
/** A product as Medusa's admin sends it. Unless told otherwise, a kind has 10 pieces at one place. */
export const productOf = (id: string, kinds: KindSent[] = [{ id: `${id}_one` }], more: Record<string, unknown> = {}) => ({ id, title: `Goods ${id}`, handle: id.replaceAll("_", "-"), status: "published", created_at: "2026-01-01T08:00:00.000Z", categories: [], sales_channels: [{ id: "sc_one" }],
  variants: kinds.map((k) => ({ id: k.id, title: k.title ?? "One", sku: k.sku ?? null, manage_inventory: k.counted ?? true, allow_backorder: k.backorder ?? false,
    inventory_items: (k.counted ?? true) || k.parts ? (k.parts ?? [{ at: { sloc_one: [10, 0] } }]).map((p, i) => ({ variant_id: k.id, inventory_item_id: `iitem_${k.id}_${i}`, required_quantity: p.needs ?? 1, inventory: { id: `iitem_${k.id}_${i}`, location_levels: Object.entries(p.at ?? {}).map(([location_id, [stocked_quantity, reserved_quantity]]) => ({ location_id, stocked_quantity, reserved_quantity })) } })) : [] })), ...more })
