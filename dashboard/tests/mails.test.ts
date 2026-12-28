// Order emails that a shop hands over: through the dashboard's door to the built back end, and out to a pretend mail service.
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../../tests/web/mail.mjs"
import { KEY, ORIGIN, startDashboard } from "./start"

const FROM = "orders@north.test", PASSWORD = "test-only-north", box = mailbox(0, FROM, PASSWORD)
const settings: Record<string, string> = { BACKEND_PARTS: "service", NODE_EXTRA_CA_CERTS: box.ca, MAIL_PASSWORDS: `north=${PASSWORD}` }
let board: Awaited<ReturnType<typeof startDashboard>>
const mail = (key: string, more: object = {}) => ({ key, shop: "north", address: "ama@example.com", subject: "North: Order number 41", text: "Thank you", html: "<p>Thank you</p>", since: new Date().toISOString(), ...more })
const hand = async (body: object, key = KEY) => { const a = await fetch(`${ORIGIN}/mails`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const kept = () => board.back!.sql("select count(*) from messages.mails")

beforeAll(async () => {
  if (!box.server.listening) await new Promise((r) => box.server.once("listening", r))
  settings.MAIL_SENDERS = JSON.stringify({ north: { name: "North", address: "https://north.test", host: "localhost", port: (box.server.address() as AddressInfo).port, from: FROM } })
  board = await startDashboard(settings, true)
})
afterAll(async () => { await board?.stop(); box.server.close() })

it("passes nothing on until it is told to", async () => {
  expect((await hand(mail("order_1"))).status).toBe(404); expect(kept()).toEqual(["0"])
  settings.BACKEND_PARTS = "service mail"; await board.nextDay()
})

it("passes an email on once however often it comes, and it goes out once", async () => {
  expect((await hand(mail("order_1"), "somebody else")).status).toBe(401)
  expect(await Promise.all([1, 2, 3].map(() => hand(mail("order_1"))))).toEqual([1, 2, 3].map(() => ({ status: 200, body: { kept: true } })))
  await expect.poll(() => board.back!.sql("select state, address is null from messages.mails"), { timeout: 10_000 }).toEqual(["sent|t"])
  expect(await hand(mail("order_1"))).toEqual({ status: 200, body: { kept: true } }); await new Promise((r) => setTimeout(r, 2500)); expect(box.state.mails.map((m: { to: string[] }) => m.to)).toEqual([["ama@example.com"]])
})

it("says clearly what was surely not kept, and only then", async () => {
  expect(await hand(mail("order_2", { shop: "south" }))).toEqual({ status: 409, body: { error: "The back end has no sender for this shop, so it sends nothing" } })
  expect((await hand(mail("order_2", { address: "nobody" }))).status).toBe(400); expect(kept()).toEqual(["1"])
  await board.back!.away(); expect(await hand(mail("order_2"))).toEqual({ status: 503, body: { error: "The back end didn't take it" } })
  await board.back!.starts(); expect((await hand(mail("order_2"))).status).toBe(200); await expect.poll(() => box.state.mails.length, { timeout: 10_000 }).toBe(2)
})
