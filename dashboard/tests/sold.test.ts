// Orders for those who sell: one order of two sellers, each with a page of its own part, and nobody reaches the other's.
import { randomUUID } from "node:crypto"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { KEY, orderWith, pretendOrders } from "../../backend/tests/medusa-orders"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry parts", PARTS_SECONDS: "1", ENGINE_SECONDS: "1", MEDUSA_ADMIN_KEY: KEY }, open: BrowserContext[] = []
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, store = `sto_${uuid(1)}`, elsewhere = `sto_${uuid(2)}`, pots = `plc_${uuid(1)}`, cloth = `plc_${uuid(2)}`, biz = (n: number) => `biz_${uuid(n)}`
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, browser: Browser, boss: Caller, ama: Caller, kofi: Caller, packer: Caller, looker: Caller, clerk: Caller, stranger: Caller
const act = (c: Caller, what: string, body: object) => c.call("POST", `/sold/${what}`, body)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, html, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ") } }
const said = (a: { body: any }) => a.body?.errors?.[0]?.message as string
const show = async (c: Caller, more: object = {}) => { const x = await browser.newContext(more); open.push(x); await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage(); p.setDefaultTimeout(15_000); p.on("dialog", (d) => void d.accept()); return p }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/sold-${name}.png`, fullPage: true }) }
const sql = (line: string) => board.back!.sql(line)

/** Two pots of Ama's and three cloths of Kofi's in one order, paid with one payment: GHS 99.98 and 37.50, and 30 and 17 for delivery. */
async function order(way?: string) {
  const id = `order_${randomUUID().slice(0, 8)}`
  medusa.orders.set(id, orderWith(id, { channel: "sc_market", lines: [{ id: `a_${id}`, variant: "variant_pots", pieces: 2, total: 99.98, tax: 13.04 }, { id: `k_${id}`, variant: "variant_cloth", pieces: 3, total: 37.5, tax: 4.89 }], deliveries: [{ id: `da_${id}`, profile: "sp_pots", total: 30, tax: 3.91 }, { id: `dk_${id}`, profile: "sp_cloth", total: 17, tax: 2.22 }], payment: { data: { paystackTxRef: id, paystackTxData: { domain: "test" } } } }))
  if (way) medusa.orders.get(id)!.shipping_methods[0].name = way
  // Nobody tells of it here, so the round finds it, and that leaves the last ten minutes alone.
  sql(`insert into sales.orders (id, channel, placed_at, currency, goods, delivery, tax, discount, total, paid, refunded, cancelled, read_at) values ('${id}', 'sc_market', now() - interval '11 minutes', 'GHS', 0, 0, 0, 0, 18448, 18448, 0, false, now())`)
  const part = (place: string) => vi.waitFor(() => { const [x] = sql(`select id from parts.parts where order_id = '${id}' and place = '${place}' and state = 'ready'`); expect(x).toMatch(/^prt_/); return x! }, { timeout: 15_000, interval: 200 })
  return { id, number: medusa.orders.get(id)!.display_id as number, ama: await part(pots), kofi: await part(cloth) }
}
const stateOf = (part: string) => sql(`select state from parts.parts where id = '${part}'`)[0]
const becomes = (part: string, state: string) => expect.poll(() => stateOf(part), { timeout: 15_000 }).toBe(state)

beforeAll(async () => {
  medusa = await pretendOrders(); settings.MEDUSA_URL = medusa.url
  board = await startDashboard(settings, true); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const joins = async (name: string, business: string, at: { store?: string; place?: string }, rights: string[] | null) => {
    const person = board.lobby.person(name)
    sql(`insert into registry.people (person, name, business, store, place, owner, rights, given_by) values ('${person.id}', '${name}', '${business}', ${at.store ? `'${at.store}'` : "null"}, ${at.place ? `'${at.place}'` : "null"}, ${!rights}, '{${(rights ?? []).join(",")}}', 'test')`)
    return board.signIn(person)
  }
  sql(`insert into registry.businesses (id, name, country) values ('${biz(1)}', 'Host Ltd', 'GH'), ('${biz(2)}', 'Pots Ltd', 'GH'), ('${biz(3)}', 'Cloth Ltd', 'GH'), ('${biz(4)}', 'Far Ltd', 'GH');
    insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${biz(1)}', 'host-market', 'Host market', 'marketplace', 'open'), ('${elsewhere}', '${biz(4)}', 'far-market', 'Far market', 'marketplace', 'open');
    insert into registry.names (business, store, system, kind, theirs) values ('${biz(1)}', '${store}', 'medusa', 'sales_channel', 'sc_market');
    insert into registry.places (id, store, host, business, name, handle, status) values ('${pots}', '${store}', '${biz(1)}', '${biz(2)}', 'Clay Pots', 'clay-pots', 'active'), ('${cloth}', '${store}', '${biz(1)}', '${biz(3)}', 'Fine Cloth', 'fine-cloth', 'active');
    insert into registry.terms (place, business, host, store, first_day, commission, payout_days) values ('${pots}', '${biz(2)}', '${biz(1)}', '${store}', '2026-01-01', 1000, 7), ('${cloth}', '${biz(3)}', '${biz(1)}', '${store}', '2026-01-01', 1000, 7);
    insert into engine.links (kind, id, business, medusa, version) values ('version', '${randomUUID()}', '${biz(2)}', 'variant_pots', 1), ('version', '${randomUUID()}', '${biz(3)}', 'variant_cloth', 1), ('shipping-profile', '${pots}', '${biz(2)}', 'sp_pots', 1), ('shipping-profile', '${cloth}', '${biz(3)}', 'sp_cloth', 1)`)
  boss = await joins("Efua Boss", biz(1), {}, null); clerk = await joins("Yaw Clerk", biz(1), { store }, ["sellers.see"]); ama = await joins("Ama Pots", biz(2), {}, null); kofi = await joins("Kofi Cloth", biz(3), { place: cloth }, null)
  packer = await joins("Esi Packer", biz(2), { place: pots }, ["orders.see", "orders.send"]); looker = await joins("Abena Looker", biz(2), { place: pots }, ["orders.see"]); stranger = await joins("Far Owner", biz(4), {}, null)
}, 120_000)
afterAll(async () => { for (const c of open) await c.close(); await browser?.close(); await board?.stop(); await medusa?.stop() })

it("takes one order of two sellers through both hands, in the browser", async () => {
  const o = await order(), a = await show(ama, { viewport: { width: 360, height: 740 } }), k = await show(kofi)
  // Ama comes from where they work, packs and sends, on a phone.
  await a.goto(`${ORIGIN}/business/${pots}`); await a.getByRole("link", { name: "Orders" }).click(); await a.getByRole("heading", { name: "Your orders in Host market" }).waitFor(); await a.getByRole("link", { name: /To send \(1\)/ }).waitFor(); await picture(a, "list-phone")
  await a.getByRole("link", { name: `Order ${o.number}` }).click(); await a.getByText("Pack these goods").waitFor(); await a.getByText("Ama Test").waitFor(); await a.getByText("0200000000").waitFor(); await picture(a, "to-send-phone")
  expect(await a.content()).not.toMatch(/variant_cloth|Fine Cloth|37\.50|184\.48|somebody@example/); expect(await a.content()).not.toContain(", variant_pots"); expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await a.emulateMedia({ media: "print" }); expect(await a.getByRole("button", { name: "I have sent this" }).isVisible()).toBe(false); expect(await a.getByText("Ama Test").isVisible()).toBe(true); await picture(a, "slip"); await a.emulateMedia({ media: null })
  await a.getByLabel("Who takes it").fill("Rider Joe"); await a.getByLabel("Tracking number").fill("T-1"); await a.getByRole("button", { name: "I have sent this" }).click()
  await a.getByText("Everything has gone out").waitFor(); await a.getByText(/with Rider Joe, number T-1/).waitFor(); await becomes(o.ama, "sent"); await picture(a, "sent-phone")
  expect(stateOf(o.kofi)).toBe("ready"); expect(medusa.orders.get(o.id)!.fulfillments).toMatchObject([{ option: "so_sp_pots", items: [{ line_item_id: `a_${o.id}`, quantity: 2 }] }])

  // Kofi sends one of three, and can't send the others: the customer gets their price back. The delivery stays paid.
  await k.goto(`${ORIGIN}/business/${cloth}/orders/${o.kofi}`); expect(await k.content()).not.toMatch(/variant_pots|Clay Pots|99\.98/); await k.getByLabel(/variant_cloth/).first().fill("1"); await k.getByRole("button", { name: "I have sent this" }).click()
  await k.getByText("Some of it has gone out").waitFor(); await k.getByText("2 pieces to send still").waitFor(); await expect.poll(() => medusa.orders.get(o.id)!.fulfillments.length).toBe(2)
  await k.locator("summary", { hasText: "Cancel goods" }).click(); await k.locator("details[open] input[type=number]").fill("2"); await picture(k, "cancel"); await k.getByRole("button", { name: "Cancel and pay back" }).click()
  await k.getByText("Everything has gone out").waitFor(); await expect.poll(() => medusa.refunds).toEqual([25]); await becomes(o.kofi, "sent"); await k.getByText("Paid back", { exact: true }).first().waitFor(); await k.getByText(/For goods that weren’t sent, 2 × /).waitFor()

  // It arrives, and one of Ama's pots comes back.
  await a.getByRole("button", { name: "It arrived" }).click(); await a.getByText("The customer has it").waitFor(); await becomes(o.ama, "delivered"); expect(stateOf(o.kofi)).toBe("sent")
  await a.locator("summary", { hasText: "Write down that a customer" }).click(); await a.locator("details[open] input[type=number]").fill("1"); await a.getByLabel("Why").selectOption({ label: "Damaged on the way" }); await a.getByRole("button", { name: "Write it down" }).click()
  // What a customer writes themselves stands beside it.
  await expect.poll(() => sql(`select count(*) from parts.returns where part = '${o.ama}'`)[0], { timeout: 15_000 }).toBe("1")
  sql(`update parts.returns set note = 'The rim is broken', condition = 'opened' where part = '${o.ama}'`); await a.reload(); await a.getByText("The customer writes: “The rim is broken”").waitFor(); await a.getByText("Damaged on the way. Opened.").waitFor();
  await a.getByText("Say yes or no below").waitFor(); await a.getByText("waits until the return is settled").waitFor(); await a.getByRole("button", { name: "Agree" }).click(); await a.getByText("Something is coming back").waitFor(); await picture(a, "return-phone")
  await a.getByLabel("Also pay back the delivery").check(); await a.getByRole("button", { name: "They are here, pay back" }).click(); await a.getByText("For goods that came back").waitFor(); await expect.poll(() => medusa.refunds).toEqual([25, 79.99])
  await expect.poll(() => a.getByText("Paid back", { exact: true }).count(), { timeout: 15_000 }).toBeGreaterThan(1)

  // The store sees both parts, by seller, and finds the order by its number.
  const b = await show(boss); await b.goto(`${ORIGIN}/business`); await b.getByRole("link", { name: "Host Ltd" }).waitFor(); await b.goto(`${ORIGIN}/business/${store}`); await b.getByRole("link", { name: "Orders" }).click(); await b.getByLabel("Order number").fill(`#${o.number}`); await b.getByRole("button", { name: "Find" }).click()
  await b.getByText(/Clay Pots/).waitFor(); await b.getByText(/Fine Cloth/).waitFor(); expect(await b.getByRole("link", { name: `Order ${o.number}` }).count()).toBe(2); await picture(b, "store")
}, 120_000)

it("says ready to collect for goods that the customer picks up", async () => {
  const o = await order("Pick up at Clay Pots"), a = await show(ama); await a.goto(`${ORIGIN}/business/${pots}/orders/${o.ama}`)
  await a.getByText("The customer comes for them").waitFor(); expect(await a.getByLabel("Who takes it").count()).toBe(0); expect(await a.getByRole("button", { name: "I have sent this" }).count()).toBe(0)
  await a.getByRole("button", { name: "Ready to collect" }).click(); await a.getByText("can be collected. Say below").waitFor(); await becomes(o.ama, "sent"); await picture(a, "collect")
  await a.getByRole("button", { name: "It was collected" }).click(); await a.getByText("The customer has it").waitFor(); await becomes(o.ama, "delivered")
}, 60_000)

it("sends a parcel again that came back, and pays some of the price back once", async () => {
  const o = await order(), a = await show(ama); await a.goto(`${ORIGIN}/business/${pots}/orders/${o.ama}`)
  await a.getByRole("button", { name: "I have sent this" }).click(); await becomes(o.ama, "sent"); await a.locator("summary", { hasText: "It came back" }).click(); await a.getByLabel("Why?").fill("Nobody was there"); await a.getByRole("button", { name: "It came back" }).click()
  await a.getByText("A parcel came back.").waitFor(); await a.getByText("Nobody was there").waitFor(); expect(await a.getByRole("heading", { name: "Send it", exact: true }).count()).toBe(0); await picture(a, "came-back")
  await a.locator("summary", { hasText: "Send it again" }).click(); await a.getByRole("button", { name: "I have sent it again" }).click(); await a.getByText("Everything has gone out").waitFor(); await becomes(o.ama, "sent"); expect(medusa.orders.get(o.id)!.fulfillments).toHaveLength(1)
  // The answer to the first press is lost on the way. The second press asks for the same refund.
  medusa.refunds.length = 0; let lost = 0; await a.route("**/api/sold/refund", async (r) => { if (lost++) return r.continue(); await r.fetch(); await r.abort() })
  await a.locator("summary", { hasText: "Pay back part of the price" }).click(); await a.getByLabel(/Of the price/).fill("5.50"); const pay = a.getByRole("button", { name: "Pay it back" }); await pay.click(); await a.getByText("No connection").waitFor(); await pay.click(); await a.getByText(/: Part of the price/).waitFor(); expect(await a.getByLabel(/Of the price/).inputValue()).toBe("")
  await expect.poll(() => medusa.refunds).toEqual([5.5]); expect(sql(`select count(*) from parts.refunds where part = '${o.ama}'`)).toEqual(["1"]); await a.getByLabel(/Of the price/).fill("500"); await pay.click(); await a.getByText("That is more than is left to pay back").waitFor()
}, 90_000)

it("lets the store say whose money was paid back in Medusa, and set the days for returns", async () => {
  const o = await order(), b = await show(boss), pay = medusa.orders.get(o.id)!.payment_collections[0].payments[0]
  pay.refunds.push({ id: "ref_hand", amount: 5, idempotency_key: null, status: "succeeded", created_at: new Date().toISOString() })
  await vi.waitFor(() => expect(sql(`select count(*) from parts.loose_refunds where order_id = '${o.id}'`)).toEqual(["1"]), { timeout: 20_000, interval: 300 })
  await b.goto(`${ORIGIN}/business/${store}/orders`); await b.getByText("Whose goods was it for?").waitFor(); expect(await b.getByRole("heading", { name: "Orders that need a person" }).count()).toBe(0); await picture(b, "whose"); await b.getByRole("button", { name: "Fine Cloth" }).click(); await b.getByText("Whose goods was it for?").waitFor({ state: "detached" })
  expect(sql(`select part, goods + delivery from parts.refunds where part in ('${o.ama}', '${o.kofi}')`)).toEqual([`${o.kofi}|500`])
  await b.getByText("for 14 days after delivery").waitFor(); await b.locator("summary", { hasText: "Change it" }).click(); await b.getByLabel("Days after delivery").fill("30"); await b.getByRole("button", { name: "Save" }).click(); await b.getByText("for 30 days after delivery").waitFor()
  expect((await act(ama, "days", { at: store, days: "1" })).status).toBe(404); expect((await act(ama, "claim", { at: store, part: o.ama, refund: "ref_x" })).status).toBe(404); expect((await read(ama, `/business/${pots}/orders`)).words).not.toContain("days after delivery")
}, 60_000)

it("shows nobody another's order, and does nothing for whoever may not", async () => {
  const o = await order(), pieces = { [`a_${o.id}`]: 1 }, secret = /Ama Test|0200000000|1 Road/
  for (const [c, path] of [[kofi, `${pots}/orders`], [kofi, `${pots}/orders/${o.ama}`], [kofi, `${cloth}/orders/${o.ama}`], [ama, `${pots}/orders/${o.kofi}`], [ama, `${store}/orders`], [ama, `${store}/orders/${o.ama}`], [stranger, `${store}/orders`], [stranger, `${elsewhere}/orders/${o.ama}`], [boss, `${pots}/orders`], [boss, `${biz(1)}/orders`], [ama, `${pots}/orders/prt_x`]] as const) { const x = await read(c, `/business/${path}`); expect(x.status, path).toBe(404); expect(x.html, path).not.toMatch(secret) }
  const none = await read(clerk, `/business/${store}/orders/${o.ama}`); expect(none.words).toContain("You may not do this"); expect(none.html).not.toMatch(secret); expect((await read(clerk, "/business")).words).not.toContain("Orders")
  // Who only looks has nothing to press, and who packs pays nothing back.
  const looks = await read(looker, `/business/${pots}/orders/${o.ama}`), packs = await read(packer, `/business/${pots}/orders/${o.ama}`)
  expect(looks.words).toContain("Somebody who may send orders goes on"); expect(looks.words).not.toMatch(/I have sent this|Pay back part|Cancel goods/); expect(packs.words).toContain("I have sent this"); expect(packs.words).not.toMatch(/Pay back part|Cancel goods/)
  const at = pots, part = o.ama, key = randomUUID()
  expect((await act(looker, "send", { at, part, key, pieces })).status).toBe(403); for (const [what, body] of [["refund", { part, goods: "1", currency: "GHS" }], ["cancel", { part, pieces }], ["return", { part, pieces, reason: "mind" }]] as const) expect((await act(packer, what, { at, key, ...body })).status, what).toBe(403)
  for (const x of [{ at: pots }, { at: cloth }, { at: store }]) expect((await act(kofi, "send", { ...x, part, key, pieces })).status).toBe(404)
  // A name for somebody else in the request, a line of the other seller, and nonsense.
  expect((await act(kofi, "send", { at, part, key, pieces, who: "x", person: "x" })).status).toBe(404); expect((await act(ama, "send", { at, part, key, pieces: { [`k_${o.id}`]: 1 } })).status).toBe(404)
  for (const bad of [{}, { [`a_${o.id}`]: 0 }, { [`a_${o.id}`]: -1 }, { [`a_${o.id}`]: "x" }, { [`a_${o.id}`]: 1.5 }]) expect((await act(ama, "send", { at, part, key, pieces: bad })).status).toBeGreaterThanOrEqual(400)
  expect(said(await act(ama, "send", { at, part, key, pieces: { [`a_${o.id}`]: 3 } }))).toContain("Only 2 pieces"); expect((await act(ama, "nothing", { at })).status).toBe(404)
  expect((await ama.call("POST", "/sold/send", { at, part, key, pieces }, { origin: "https://evil.test" })).status).toBe(403)
  const out = await fetch(`${ORIGIN}/api/sold/send`, { method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ at, part, key, pieces }) }); expect(out.status).toBe(401); expect(await (await fetch(`${ORIGIN}/business/${pots}/orders/${o.ama}`)).text()).not.toMatch(secret)
  expect(sql(`select count(*) from parts.parcels where part = '${o.ama}'`)).toEqual(["0"])
}, 60_000)

it("shows no address once an order is over, and says so while Medusa or the back end is away", async () => {
  const o = await order(), path = `/business/${pots}/orders/${o.ama}`
  medusa.away = true; expect((await read(ama, path)).words).toContain("The address can’t be shown right now"); medusa.away = false; expect((await read(ama, path)).words).toContain("1 Road")
  sql(`update parts.parts set state = 'closed', closed_at = now() where id = '${o.ama}'`); const over = await read(ama, path); expect(over.words).toContain("This order is finished"); expect(over.html).not.toMatch(/Ama Test|1 Road/)
  // The seller's money may be paid out by now, so only the store pays back.
  expect(over.words).toContain("ask the store to pay it"); expect(over.words).not.toContain("Pay back part of the price"); expect((await act(ama, "refund", { at: pots, part: o.ama, key: randomUUID(), currency: "GHS", goods: "1", delivery: "" })).status).toBe(409)
  expect((await read(boss, `/business/${store}/orders/${o.ama}`)).words).toContain("Pay back part of the price")
  // An open connection of the browser would keep the servers from stopping.
  await browser.close(); open.length = 0
  await board.back!.away(); expect((await read(ama, path)).words).toContain("be reached right now"); expect((await act(ama, "send", { at: pots, part: o.ama, pieces: { x: 1 } })).status).toBe(503)
  await board.back!.starts(); settings.BACKEND_PARTS = "registry"; await board.nextDay()
  for (const p of [`${pots}/orders`, `${store}/orders`, `${pots}/orders/${o.ama}`]) expect((await read(ama, `/business/${p}`)).status, p).toBe(404)
  expect((await read(ama, "/business")).words).not.toContain("Orders"); expect((await act(ama, "send", { at: pots })).status).toBe(404)
}, 60_000)
