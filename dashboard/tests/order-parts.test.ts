// What the shop's own server asks of an order with several sellers, through the dashboard, from the built back end.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

const settings: Record<string, string> = { BACKEND_PARTS: "service" }, uuid = (x: number) => `00000000-0000-4000-8000-${String(x).padStart(12, "0")}`
const host = `biz_${uuid(1)}`, seller = `biz_${uuid(2)}`, store = `sto_${uuid(1)}`, place = `plc_${uuid(2)}`, part = `prt_${uuid(3)}`
let board: Awaited<ReturnType<typeof startDashboard>>
const ask = async (what: string, body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/order-parts/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json().catch(() => null) } }
const order = { shop: "north", order: "order_1" }, back = (key = randomUUID()) => ({ ...order, part, lines: [{ line: "item_1", pieces: 1 }], reason: "faulty", condition: "opened", note: "It hums", key })

beforeAll(async () => {
  board = await startDashboard(settings, true)
  for (const line of [`insert into registry.businesses (id, name, country) values ('${host}', 'Host', 'GH'), ('${seller}', 'Kofi Pots', 'GH')`, `insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${host}', 'north', 'North', 'marketplace', 'open')`,
    `insert into registry.places (id, business, host, store, name, handle) values ('${place}', '${seller}', '${host}', '${store}', 'Kofi Pots', 'kofi-pots')`,
    `insert into parts.orders (id, number, business, store, currency, total, test, placed_at) values ('order_1', 1, '${host}', '${store}', 'GHS', 1000, true, now())`,
    `insert into parts.parts (id, business, host, store, place, order_id, currency, placed_at, test, goods, goods_tax, delivery, delivery_tax, state, return_days, delivery_name, delivered_at) values ('${part}', '${seller}', '${host}', '${store}', '${place}', 'order_1', 'GHS', now(), true, 1000, 0, 0, 0, 'delivered', 14, 'By Kofi', now())`,
    `insert into parts.lines (id, part, business, host, store, place, title, pieces, total, tax) values ('item_1', '${part}', '${seller}', '${host}', '${store}', '${place}', 'Clay pot', 2, 1000, 0)`,
    `insert into parts.parcels (id, part, business, host, store, place, lines, tracking, sent_at, delivered_at) values ('pcl_00000000-0000-4000-8000-000000000004', '${part}', '${seller}', '${host}', '${store}', '${place}', '[{"line":"item_1","pieces":2}]', 'T9', now(), now())`]) board.kept(line)
})
afterAll(() => board?.stop())

it("isn't there until it is switched on, and never for somebody without the key", async () => {
  expect((await ask("look", order)).status).toBe(404); expect((await ask("look", order, "wrong")).status).toBe(401)
  settings.BACKEND_PARTS = "service parts"; await board.nextDay()
  expect((await ask("look", order, "wrong")).status).toBe(401); expect((await ask("refund", order)).status).toBe(404); expect((await ask("look", { shop: "north" })).status).toBe(400)
})

it("shows a customer's order seller by seller, and only in its own shop", async () => {
  const { status, body } = await ask("look", order); expect(status).toBe(200)
  expect(body.parts).toEqual([expect.objectContaining({ id: part, seller: "Kofi Pots", state: "delivered", deliveryBy: "By Kofi", returnable: true, lines: [{ line: "item_1", pieces: 2, back: 2 }], parcels: [expect.objectContaining({ tracking: "T9", state: "delivered" })] })])
  for (const x of [{ ...order, shop: "south" }, { ...order, order: "order_2" }]) expect((await ask("look", x)).body).toEqual({ parts: [] })
})

it("asks the seller to take goods back once, however often the form comes, and hands on a refusal", async () => {
  const once = back(); for (let i = 0; i < 2; i++) expect((await ask("return", once)).status).toBe(200)
  expect(board.kept("select count(*), min(note), min(condition) from parts.returns")).toEqual(["1|It hums|opened"])
  expect((await ask("look", order)).body.parts[0]).toMatchObject({ lines: [{ back: 1 }], returns: [{ state: "asked", lines: [{ line: "item_1", pieces: 1 }] }] })
  expect((await ask("return", { ...back(), lines: [{ line: "item_1", pieces: 2 }] })).status).toBe(409); expect((await ask("return", { ...back(), shop: "south" })).status).toBe(409)
  board.kept("update parts.parts set delivered_at = now() - interval '15 days'"); expect((await ask("return", back())).status).toBe(409); expect((await ask("look", order)).body.parts[0].returnable).toBe(false)
})

it("says that nobody answered while the back end is away", async () => {
  await board.back!.away(); expect((await ask("look", order)).status).toBe(502); expect((await ask("return", back())).status).toBe(502); await board.back!.starts()
})
