import "reflect-metadata"
import { createHmac, randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { NestFactory } from "@nestjs/core"
import pg from "pg"
import { AREAS, roleOf } from "../src/platform/database.js"
import { migrate } from "../src/migrate.js"

const server = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5432/postgres"
export const NOTICE_KEY = "test-only-test-only-test-only-test-only", ADMIN_KEY = "test-only-admin"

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

/** The whole service with a pretend Medusa, whose orders a test may change. */
export async function startBackend() {
  const database = await freshDatabase()
  const medusa = { orders: new Map<string, Record<string, unknown>>(), away: false, asked: [] as string[] }
  const pretend = createServer((request, response) => {
    medusa.asked.push(request.url ?? "")
    const id = /^\/admin\/orders\/(\w+)\?/.exec(request.url ?? "")?.[1], order = medusa.orders.get(id ?? "")
    const good = request.headers.authorization === `Basic ${Buffer.from(`${ADMIN_KEY}:`).toString("base64")}`
    response.statusCode = medusa.away ? 503 : !good ? 401 : order ? 200 : 404
    response.end(JSON.stringify(response.statusCode === 200 ? { order } : {}))
  })
  await new Promise<void>((done) => pretend.listen(0, "127.0.0.1", done))
  Object.assign(process.env, { DATABASE_URL: database.url, MEDUSA_NOTICE_KEY: NOTICE_KEY, MEDUSA_ADMIN_KEY: ADMIN_KEY, MEDUSA_URL: `http://127.0.0.1:${(pretend.address() as AddressInfo).port}` })
  const { AppModule } = await import("../src/app.module.js")
  const app = await NestFactory.create(AppModule, { rawBody: true, logger: false })
  await app.listen(0, "127.0.0.1")
  const address = await app.getUrl()

  /** Sends a notice the way Medusa does. */
  const notice = (topic: string, order: string, o: { id?: string; key?: string; at?: number } = {}) => {
    const body = JSON.stringify({ id: o.id ?? randomUUID(), topic, occurred_at: new Date().toISOString(), order: { id: order } }), time = String(Math.floor((o.at ?? Date.now()) / 1000))
    return fetch(`${address}/medusa/notices`, { method: "POST", body, headers: { "content-type": "application/json", "x-medusa-timestamp": time, "x-medusa-signature": createHmac("sha256", o.key ?? NOTICE_KEY).update(`${time}.${body}`).digest("base64") } })
  }
  const stop = async () => { await app.close(); pretend.close(); await database.drop() }
  return { app, address, medusa, notice, stop }
}

/** An order as Medusa's admin sends it: two pieces of 50.00 with a tenth off, tax inside, and delivery. */
export const orderOf = (id: string, more: Record<string, unknown> = {}) => ({ id, sales_channel_id: "sc_one", created_at: "2026-12-20T10:00:00.000Z", status: "pending", currency_code: "ghs",
  metadata: { storefront: "north", referral_code: "AMA12345", referral_at: "2026-12-19T08:00:00.000Z", campaign_source: "facebook", campaign_medium: "", campaign_name: "paint week", campaign_at: "2026-12-20T09:00:00.000Z" }, email: "somebody@example.com", item_total: 90, item_tax_total: 15, shipping_total: 24.6, shipping_tax_total: 4.1, tax_total: 19.1, discount_total: 10, total: 114.6,
  payment_collections: [{ captured_amount: 114.6, refunded_amount: 0 }], ...more })
