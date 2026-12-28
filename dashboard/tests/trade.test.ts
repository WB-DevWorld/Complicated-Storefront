// Businesses' requests for a trade account, from the shop's door to ERPNext, with the built dashboard and the built back end. Made-up data only.
import { randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { KEY, ORIGIN, startDashboard } from "./start"

const settings: Record<string, string> = { BACKEND_PARTS: "trade", TRADE_LOGINS: "north=key:secret" }, bridge = { status: 503, got: [] as Record<string, string>[] }
const erpnext = createServer(async (req, res) => { let raw = ""; for await (const x of req) raw += x; bridge.got.push(JSON.parse(raw)); res.writeHead(bridge.status); res.end(JSON.stringify(bridge.status === 200 ? { message: { received: true, reference: "CRM-LEAD-0007" } } : {})) })
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Awaited<ReturnType<typeof board.signIn>>, helper: typeof owner, stranger: typeof owner, north: number
const one = { request_id: randomUUID() as string, business_name: "Secret Builders", contact_name: "Ama Secret", phone: "+233 20 000 0000", town: "Accra", region: "Greater Accra", tin: "C0000000000", registration_number: "", what_the_business_does: "Builds houses", what_and_how_much: "Paint", email: "ama@example.test", medusa_customer_id: "cus_1" }
const door = async (body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/trade`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const keep = (shop = "north") => door({ do: "keep", shop, request: one }), look = async (shop = "north") => (await door({ do: "look", shop, request_id: one.request_id })).body.request
const page = async (who: typeof owner, path = "/admin/requests?shop=north") => (await (await who.go(path)).text()).replace(/<script.*?<\/script>/gs, "")
const until = async (state: string) => { for (let i = 0; i < 100; i++) { if ((await look())?.state === state) return; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never ${state}`) }
const act = (who: typeof owner, what: string) => who.call("POST", `/shops/${north}/trade/${one.request_id}`, { do: what })

beforeAll(async () => {
  await new Promise<void>((done) => erpnext.listen(0, "127.0.0.1", done)); settings.ERPNEXT_URL = `http://127.0.0.1:${(erpnext.address() as AddressInfo).port}`
  board = await startDashboard(settings, true); owner = await board.signIn(board.owner)
  north = (await owner.call("GET", "/shops?where[key][equals]=north&draft=true&depth=0")).body.docs[0].id
  expect((await owner.call("PATCH", `/shops/${north}`, { selling: { ratesUrl: null }, support: { on: true, list: true }, _status: "published" })).status).toBe(200)
  for (const [name, role] of [["Kofi Helper", "support"], ["Esi Writer", "content"]] as const) {
    const person = board.lobby.person(name)
    expect((await owner.call("POST", "/staff", { name, person: person.id, shops: [{ shop: north, role }] })).status, name).toBe(201)
    const who = await board.signIn(person); if (role === "support") helper = who; else stranger = who
  }
})
afterAll(async () => { await board?.stop(); erpnext.close() })

it("takes a request only from the shop's server, for a shop it knows, and keeps nothing itself", async () => {
  expect((await door({ do: "look", shop: "north", request_id: one.request_id }, "wrong")).status).toBe(401)
  expect((await door({ do: "keep", shop: "north", request: { ...one, phone: "Ama Secret" } })).status).toBe(400); expect((await keep("nowhere")).status).toBe(404)
  expect(await keep()).toMatchObject({ status: 200, body: { request: { reference: null } } }); expect((await keep()).status).toBe(200)
  expect(board.kept("select count(*) from trade_requests")).toEqual(["1"]); await until("waiting")
})

it("shows staff how far it is, names nobody in the list, and writes down who looked", async () => {
  const list = await page(helper); expect(list).toContain("Requests for trade prices"); expect(list).toContain(one.request_id.slice(0, 8)); expect(list).toContain("Waiting, tried again by itself"); expect(list).not.toContain("Secret")
  const its = await page(helper, `/admin/requests?shop=north&trade=${one.request_id}`); expect(its).toContain("Secret Builders"); expect(its).toContain("ERPNext answered 503"); expect(its).not.toContain(">Delete<")
  expect(await page(stranger, `/admin/requests?shop=north&trade=${one.request_id}`)).not.toContain("Secret"); expect((await act(stranger, "again")).status).toBe(403); expect((await act(helper, "remove")).status).toBe(403)
  bridge.status = 200; expect((await act(helper, "again")).status).toBe(200); await until("sent"); expect(await look()).toEqual({ state: "sent", reference: "CRM-LEAD-0007" })
  expect(await page(helper)).toContain("CRM-LEAD-0007"); expect(new Set(bridge.got.map((g) => g.request_id))).toEqual(new Set([one.request_id]))
  const words = (await owner.call("GET", `/history?limit=500&depth=0&where[shop][equals]=${north}`)).body.docs.map((l: { words: string }) => l.words), called = one.request_id.slice(0, 8)
  expect(words).toContain(`Looked at trade request ${called}`); expect(words).toContain(`Had trade request ${called} sent to ERPNext again`); expect(words.join()).not.toContain("Secret")
  expect((await (await owner.go(`/api/shops/${north}/export`)).json()).tradeRequests).toMatchObject([{ number: one.request_id, business_name: "Secret Builders", state: "sent" }])
})

it("says no at the door while the back end is away, so that the shop sends it itself", async () => {
  await board.back!.away(); expect((await keep()).status).toBe(503)
  expect(await page(helper)).toContain("can&#x27;t be reached right now"); expect(await page(helper)).toContain("Nobody waits for an answer")
  await board.back!.starts(); expect((await look()).state).toBe("sent")
})

it("is deleted by the shop's owner, and has no door without its word", async () => {
  expect((await act(owner, "remove")).status).toBe(200); expect(await look()).toBeNull(); expect(board.kept("select count(*) from trade_requests")).toEqual(["0"])
  settings.BACKEND_PARTS = ""; await board.nextDay()
  expect((await keep()).status).toBe(404); expect(await page(owner)).not.toContain("Requests for trade prices"); expect((await act(owner, "again")).status).toBe(404)
})
