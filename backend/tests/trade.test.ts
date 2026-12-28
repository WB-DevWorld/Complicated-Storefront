// Businesses' requests for a trade account: kept once, given to ERPNext again and again, and stopped for a person. Made-up data only.
import { randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { z } from "zod"
import { Database, Rounds } from "../src/platform/index.js"
import { Registry } from "../src/registry/index.js"
import { tradeAskSchema, TradeRequests } from "../src/service/trade.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database, trade: TradeRequests
/** The pretend Bridge: it knows each request by its number, as the real one does. */
const bridge = { status: 200, words: "", deaf: false, got: [] as { path: string; key: string | undefined; body: Record<string, string> }[], leads: new Map<string, string>() }
const erpnext = createServer(async (request, response) => {
  let raw = ""; for await (const x of request) raw += x
  const body = JSON.parse(raw) as Record<string, string>
  bridge.got.push({ path: request.url!, key: request.headers.authorization, body })
  if (bridge.status !== 200) { response.writeHead(bridge.status); return response.end(JSON.stringify({ _server_messages: JSON.stringify([JSON.stringify({ message: bridge.words })]) })) }
  if (!bridge.leads.has(body.request_id!)) bridge.leads.set(body.request_id!, `CRM-LEAD-${bridge.leads.size + 1}`)
  if (bridge.deaf) return request.socket.destroy()
  response.end(JSON.stringify({ message: { received: true, reference: bridge.leads.get(body.request_id!) } }))
})
const said: string[] = []
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); trade = on.app.get(TradeRequests)
  await new Promise<void>((done) => erpnext.listen(0, "127.0.0.1", done))
  process.env.ERPNEXT_URL = `http://127.0.0.1:${(erpnext.address() as AddressInfo).port}`
})
beforeEach(async () => {
  process.env.TRADE_LOGINS = "north=key:secret south=other:secret"; Object.assign(bridge, { status: 200, words: "", deaf: false }); bridge.got.length = 0; bridge.leads.clear(); said.length = 0
  await db.pool.query("truncate service.trade_requests, service.history")
  vi.spyOn(console, "error").mockImplementation((line) => void said.push(String(line)))
})
afterEach(() => vi.restoreAllMocks())
afterAll(async () => { delete process.env.ERPNEXT_URL; delete process.env.TRADE_LOGINS; erpnext.close(); await on.stop() })

const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/service/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const asks = (more: object = {}) => ({ request_id: randomUUID() as string, business_name: "Secret Builders", contact_name: "Ama Secret", phone: "+233 20 000 0000", town: "Accra", region: "Greater Accra", tin: "C0000000000", registration_number: "", what_the_business_does: "Builds houses", what_and_how_much: "Paint, 200 tins a month", email: "ama@example.test", medusa_customer_id: "cus_1", ...more })
const keep = (request: object, shop = "north") => ask("trade/ask", { do: "keep", shop, request }), look = async (request_id: string, shop = "north") => (await ask("trade/ask", { do: "look", shop, request_id })).body.request
const due = () => db.pool.query("update service.trade_requests set try_after = now()"), kofi = { id: 7, name: "Kofi Helper" }, act = (id: string, what: string, shop = "north") => ask("trade/act", { shop, id, person: kofi, do: what })

it("takes exactly what the shop sends", async () => {
  const shop = await import(new URL("../../src/settings/trade.ts", import.meta.url).href) as { tradeAskSchema: z.ZodType }
  expect(z.toJSONSchema(tradeAskSchema)).toEqual(z.toJSONSchema(shop.tradeAskSchema))
})

it("answers only the dashboard, and repeats nothing of a request it can't read", async () => {
  for (const what of ["ask", "list", "one", "act", "all"]) expect((await post(`trade/${what}`, {}, "wrong")).status, what).toBe(401)
  const wrong = await keep(asks({ phone: "Ama Secret" })); expect(wrong.status).toBe(400); expect(JSON.stringify(wrong.body)).not.toContain("Secret")
})

it("keeps a request once, and gives it to ERPNext with the shop's own login and nothing of a sign-in", async () => {
  const one = asks()
  for (const a of await Promise.all(Array.from({ length: 6 }, () => keep(one)))) expect(a).toEqual({ status: 200, body: { request: { state: "received", reference: null } } })
  expect((await db.pool.query("select count(*)::int n from service.trade_requests")).rows[0].n).toBe(1)
  const rounds = on.app.get(Rounds); await Promise.all([rounds.due("service.trade"), rounds.due("service.trade")])
  expect(bridge.got).toEqual([{ path: "/api/method/cetech_commerce_bridge.trade_requests.receive", key: "token key:secret", body: one }])
  expect(await look(one.request_id)).toEqual({ state: "sent", reference: "CRM-LEAD-1" })
  // Sent by the customer again, with other words: nothing changes, and nothing goes out again.
  expect((await keep({ ...one, town: "Kumasi" })).body.request).toEqual({ state: "sent", reference: "CRM-LEAD-1" })
  await trade.sendDue(); expect(bridge.got).toHaveLength(1)
})

it("tries again with growing pauses while ERPNext is away, then waits for a person, who can send it", async () => {
  const one = asks(), pauses: number[] = []; bridge.status = 503; await keep(one)
  for (let i = 1; i <= 16; i++) {
    await trade.sendDue(); await trade.sendDue(); expect(bridge.got, "never before its time").toHaveLength(i)
    pauses.push((await db.pool.query("select extract(epoch from try_after - updated_at)::int s from service.trade_requests")).rows[0].s)
    expect((await look(one.request_id)).state).toBe(i < 16 ? "waiting" : "stopped"); await due()
  }
  expect(pauses.slice(0, 4)).toEqual([30, 60, 120, 240]); expect(Math.max(...pauses)).toBe(6 * 3600)
  await trade.sendDue(); expect(bridge.got).toHaveLength(16)
  expect(said.at(-1)).toContain("trade_request_stopped"); expect(said.join()).not.toMatch(/Secret|example/i)
  bridge.status = 200; expect((await act(one.request_id, "again")).status).toBe(200); await trade.sendDue()
  expect(await look(one.request_id)).toEqual({ state: "sent", reference: "CRM-LEAD-1" }); expect((await act(one.request_id, "again")).status).toBe(409)
  expect((await ask("history", {})).body.lines).toMatchObject([{ staff: 7, words: `Had trade request ${one.request_id.slice(0, 8)} sent to ERPNext again` }])
})

it("goes on after a restart in the middle, and makes no second Lead", async () => {
  const one = asks(); await keep(one); bridge.deaf = true; await trade.sendDue()
  expect(bridge.leads.size).toBe(1); expect((await look(one.request_id)).state).toBe("waiting")
  // Nothing of it stands in memory: another worker reads it from the database.
  bridge.deaf = false; await due(); await new TradeRequests(db, on.app.get(Rounds), on.app.get(Registry)).sendDue()
  expect(bridge.leads.size).toBe(1); expect(await look(one.request_id)).toEqual({ state: "sent", reference: "CRM-LEAD-1" })
})

it("stops soon when ERPNext refuses the request itself, and goes on with the others", async () => {
  const bad = asks(), good = asks({ medusa_customer_id: "cus_2" }); Object.assign(bridge, { status: 417, words: "tin is too long, <b>Ama Secret</b>" }); await keep(bad)
  // The first no may only be the same request arriving twice in one moment.
  await trade.sendDue(); expect((await look(bad.request_id)).state).toBe("waiting")
  for (let i = 0; i < 2; i++) { await due(); await trade.sendDue() }
  expect((await look(bad.request_id)).state).toBe("stopped"); expect((await ask("trade/one", { shop: "north", id: bad.request_id })).body.request.problem).toBe("tin is too long, Ama Secret"); expect(said.join()).not.toContain("Secret")
  bridge.status = 200; await keep(good); await trade.sendDue(); expect((await look(good.request_id)).state).toBe("sent")
})

it("doesn't let one shop's fault hold up another, and never says yes for a shop without a login", async () => {
  process.env.TRADE_LOGINS = "north=key:secret"
  expect(await keep(asks(), "south")).toEqual({ status: 404, body: { error: "Trade requests of this shop are not passed on from here" } })
  process.env.TRADE_LOGINS = "north=key:secret south=other:secret"
  const [a, b] = [asks(), asks()]; await keep(a); await keep(b, "south")
  // The login was taken away after the request came in.
  process.env.TRADE_LOGINS = "south=other:secret"; await trade.sendDue()
  expect((await look(a.request_id)).state).toBe("waiting"); expect((await look(b.request_id, "south")).state).toBe("sent"); expect(bridge.got.map((g) => g.key)).toEqual(["token other:secret"])
  expect((await ask("trade/one", { shop: "north", id: a.request_id })).body.request.problem).toContain("no login")
})

it("shows a request to nobody else: no other shop, customer or area", async () => {
  const one = asks(); await keep(one)
  expect(await look(one.request_id, "south")).toBeNull(); expect((await ask("trade/one", { shop: "south", id: one.request_id })).body.request).toBeNull()
  expect((await ask("trade/list", { shop: "south" })).body.list).toEqual([]); expect((await ask("trade/all", { shop: "south" })).body).toEqual([])
  for (const what of ["again", "remove"]) expect((await act(one.request_id, what, "south")).status).toBe(404)
  expect(await keep({ ...one, medusa_customer_id: "cus_2" })).toEqual({ status: 409, body: { error: "This number belongs to another request" } })
  for (const area of ["sales", "partners", "insight", "messages"] as const) await expect(db.as(area, (tx) => tx.query("select * from service.trade_requests"))).rejects.toThrow(/permission denied/)
  // The list names nobody; staff find somebody by what that person gives them.
  const { list } = (await ask("trade/list", { shop: "north", find: "AMA@example.test" })).body
  expect(list).toEqual([{ id: one.request_id, state: "received", reference: null, tries: 0, at: expect.any(String) }]); expect((await ask("trade/list", { shop: "north", find: "kofi@example.test" })).body.list).toEqual([])
})

it("deletes a request for good, also while it waits", async () => {
  const one = asks(); bridge.status = 503; await keep(one); await trade.sendDue()
  expect((await ask("trade/all", { shop: "north" })).body).toMatchObject([{ number: one.request_id, state: "waiting", tin: "C0000000000" }])
  expect((await act(one.request_id, "remove")).status).toBe(200); expect((await act(one.request_id, "remove")).status).toBe(404)
  bridge.status = 200; await due(); await trade.sendDue(); expect(bridge.got).toHaveLength(1); expect(await look(one.request_id)).toBeNull()
  const { lines } = (await ask("history", {})).body; expect(lines).toMatchObject([{ words: `Deleted trade request ${one.request_id.slice(0, 8)}` }]); expect(JSON.stringify(lines)).not.toMatch(/Secret|example/)
})
