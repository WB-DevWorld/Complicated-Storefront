// The Delivery Engine carries a seller's goods: what the seller and the store read of it on the order's page, and can press.
import { randomUUID } from "node:crypto"
import { type Browser, type BrowserContext, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { pretendHq } from "../../backend/tests/hq"
import { KEY, orderWith, pretendOrders } from "../../backend/tests/medusa-orders"
import { ORIGIN, startDashboard } from "./start"

type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
const settings: Record<string, string> = { BACKEND_PARTS: "registry parts delivery", PARTS_SECONDS: "1", DELIVERY_SECONDS: "1", MEDUSA_ADMIN_KEY: KEY }, open: BrowserContext[] = []
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`, store = `sto_${uuid(1)}`, pots = `plc_${uuid(1)}`, cloth = `plc_${uuid(2)}`, biz = (n: number) => `biz_${uuid(n)}`
let board: Awaited<ReturnType<typeof startDashboard>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, hq: Awaited<ReturnType<typeof pretendHq>>, browser: Browser, boss: Caller, ama: Caller, kofi: Caller, looker: Caller
const act = (c: Caller, what: string, body: object) => c.call("POST", `/trips/${what}`, body)
const read = async (c: Caller, path: string) => { const a = await c.go(path), html = await a.text(); return { status: a.status, words: html.replaceAll("<!-- -->", "").replace(/<script.*?<\/script>/gs, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ") } }
const show = async (c: Caller, more: object = {}) => { const x = await browser.newContext(more); open.push(x); await x.addCookies([...c.jar].map(([name, value]) => ({ name, value, url: ORIGIN }))); const p = await x.newPage(); p.setDefaultTimeout(15_000); p.on("dialog", (d) => void d.accept()); return p }
const picture = async (p: Page, name: string) => { if (process.env.PICTURES) await p.screenshot({ path: `${process.env.PICTURES}/trips-${name}.png`, fullPage: true }) }
const sql = (line: string) => board.back!.sql(line)
async function order(city = "Greater Accra") {
  const id = `order_${randomUUID().slice(0, 8)}`, made = orderWith(id, { channel: "sc_market", lines: [{ id: `a_${id}`, variant: "variant_pots", pieces: 2, total: 90 }, { id: `k_${id}`, variant: "variant_cloth", pieces: 1, total: 20 }], deliveries: [{ id: `da_${id}`, profile: "sp_pots", total: 10 }, { id: `dk_${id}`, profile: "sp_cloth", total: 5 }], payment: { data: { paystackTxRef: id, paystackTxData: { domain: "test" } } } })
  made.shipping_address.province = city; medusa.orders.set(id, made)
  // Nobody tells of it here, so the round finds it, and that leaves the last ten minutes alone.
  sql(`insert into sales.orders (id, channel, placed_at, currency, goods, delivery, tax, discount, total, paid, refunded, cancelled, read_at) values ('${id}', 'sc_market', now() - interval '11 minutes', 'GHS', 0, 0, 0, 0, 12500, 12500, 0, false, now())`)
  const part = (place: string) => vi.waitFor(() => { const [x] = sql(`select id from parts.parts where order_id = '${id}' and place = '${place}' and state = 'ready'`); expect(x).toMatch(/^prt_/); return x! }, { timeout: 15_000, interval: 200 })
  return { id, number: made.display_id as number, ama: await part(pots), kofi: await part(cloth) }
}
const record = (part: string) => vi.waitFor(() => { const [x] = sql(`select record from delivery.trips where part = '${part}' and state = 'booked' order by asked_at desc limit 1`); expect(x).toMatch(/^hqr_/); return x! }, { timeout: 15_000, interval: 200 })

beforeAll(async () => {
  medusa = await pretendOrders(); hq = await pretendHq(); Object.assign(settings, { MEDUSA_URL: medusa.url }, hq.env)
  await hq.masters("origins", [{ id: "one", company: "Ama", country: "GH" }]); await hq.masters("products", ["pots", "cloth"].map((x) => ({ product_code: `SKU-variant_${x}`, delivery_class: "small_parcel", packed_weight_kg: 1, fulfilment_availability: "in_store", pickup_allowed: true, origin_id: "one" })))
  board = await startDashboard(settings, true); browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox"] })
  const joins = async (name: string, business: string, place: string | null, rights: string[] | null) => {
    const person = board.lobby.person(name)
    sql(`insert into registry.people (person, name, business, place, owner, rights, given_by) values ('${person.id}', '${name}', '${business}', ${place ? `'${place}'` : "null"}, ${!rights}, '{${(rights ?? []).join(",")}}', 'test')`)
    return board.signIn(person)
  }
  sql(`insert into registry.businesses (id, name, country) values ('${biz(1)}', 'Host Ltd', 'GH'), ('${biz(2)}', 'Pots Ltd', 'GH'), ('${biz(3)}', 'Cloth Ltd', 'GH');
    insert into registry.stores (id, business, key, name, kind, status) values ('${store}', '${biz(1)}', 'host-market', 'Host market', 'marketplace', 'open');
    insert into registry.names (business, store, system, kind, theirs) values ('${biz(1)}', '${store}', 'medusa', 'sales_channel', 'sc_market');
    insert into registry.places (id, store, host, business, name, handle, status) values ('${pots}', '${store}', '${biz(1)}', '${biz(2)}', 'Clay Pots', 'clay-pots', 'active'), ('${cloth}', '${store}', '${biz(1)}', '${biz(3)}', 'Fine Cloth', 'fine-cloth', 'active');
    insert into registry.terms (place, business, host, store, first_day, commission, payout_days) values ('${pots}', '${biz(2)}', '${biz(1)}', '${store}', '2026-01-01', 1000, 7), ('${cloth}', '${biz(3)}', '${biz(1)}', '${store}', '2026-01-01', 1000, 7);
    insert into engine.links (kind, id, business, medusa, version) values ('version', '${randomUUID()}', '${biz(2)}', 'variant_pots', 1), ('version', '${randomUUID()}', '${biz(3)}', 'variant_cloth', 1), ('shipping-profile', '${pots}', '${biz(2)}', 'sp_pots', 1), ('shipping-profile', '${cloth}', '${biz(3)}', 'sp_cloth', 1)`)
  boss = await joins("Efua Boss", biz(1), null, null); ama = await joins("Ama Pots", biz(2), null, null); kofi = await joins("Kofi Cloth", biz(3), cloth, null); looker = await joins("Abena Looker", biz(2), pots, ["orders.see"])
}, 120_000)
afterAll(async () => { for (const c of open) await c.close(); await browser?.close(); await board?.stop(); await hq?.stop(); await medusa?.stop() })

it("shows a seller what the carrier does, from the booking to the door", async () => {
  // Before the store has said so, a seller sends the goods and reads nothing of a carrier.
  const early = await order(); expect((await read(ama, `/business/${pots}/orders/${early.ama}`)).words).not.toContain("The Delivery Engine")
  const b = await show(boss); await b.goto(`${ORIGIN}/business/${store}/orders`); await b.getByText("Every seller sends the goods themselves").waitFor(); await b.locator("summary", { hasText: "Let the Delivery Engine" }).click(); await b.getByLabel("Seller").selectOption({ label: "Clay Pots" }); await b.getByLabel(/calls this store/).fill("two words"); await b.getByRole("button", { name: "Let it carry" }).click(); await b.getByText("no spaces").waitFor()
  await b.getByLabel(/calls this store/).fill("market"); await b.getByRole("button", { name: "Let it carry" }).click(); await b.getByText("as market").waitFor(); await picture(b, "carriers")

  const o = await order(), a = await show(ama, { viewport: { width: 360, height: 740 } }), page = `${ORIGIN}/business/${pots}/orders/${o.ama}`, booked = await record(o.ama)
  await a.goto(page); await a.getByText("The Delivery Engine takes them").waitFor(); await a.getByText("Not fetched yet").waitFor(); expect(await a.getByRole("button", { name: "I have sent this" }).count()).toBe(0); await picture(a, "booked-phone"); expect(await a.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  // The other seller of the same order sends by hand, and reads nothing of this trip.
  const other = await read(kofi, `/business/${cloth}/orders/${o.kofi}`); expect(other.words).toContain("I have sent this"); expect(other.words).not.toContain("Delivery Engine")
  await hq.event(booked, "g1", "handed_to_courier", new Date(Date.now() - 60_000)); await expect.poll(async () => (await read(ama, `/business/${pots}/orders/${o.ama}`)).words, { timeout: 15_000 }).toContain("The carrier has it"); await expect.poll(() => sql(`select state from parts.parts where id = '${o.ama}'`), { timeout: 15_000 }).toEqual(["sent"])
  await a.reload(); await a.getByText("The Delivery Engine has it").waitFor(); expect(await a.getByRole("button", { name: "It arrived" }).count()).toBe(0)
  await hq.event(booked, "g1", "delivered"); await expect.poll(async () => (await read(ama, `/business/${pots}/orders/${o.ama}`)).words, { timeout: 15_000 }).toContain("Delivered"); await expect.poll(() => sql(`select state from parts.parts where id = '${o.ama}'`), { timeout: 15_000 }).toEqual(["delivered"])

  // The order from before is booked by a press, called off, and then sent by hand.
  await a.goto(`${ORIGIN}/business/${pots}/orders/${early.ama}`); await a.getByText("Only if you send it yourself").waitFor(); await a.getByRole("button", { name: "Book it" }).click(); await a.getByText("Not fetched yet").waitFor(); expect(await a.getByRole("button", { name: "I have sent this" }).count()).toBe(0)
  await a.getByRole("button", { name: "Call it off" }).click(); await a.getByRole("button", { name: "I have sent this" }).waitFor(); await a.getByRole("button", { name: "I have sent this" }).click(); await a.getByText("Everything has gone out").waitFor(); await a.getByRole("button", { name: "It arrived" }).waitFor(); await picture(a, "called-off-phone")
}, 120_000)

it("says in words what is wrong with a trip, and nobody else sees or moves it", async () => {
  const o = await order("Ashanti"), path = `/business/${pots}/orders/${o.ama}`, trip = await vi.waitFor(() => { const [x] = sql(`select id from delivery.trips where part = '${o.ama}' and trouble is not null`); expect(x).toMatch(/^dlv_/); return x! }, { timeout: 15_000, interval: 200 })
  const b = await show(boss); await b.goto(`${ORIGIN}/business/${store}/orders`); await b.getByRole("heading", { name: "Deliveries that need a person" }).waitFor(); await b.getByText("outside the area").waitFor(); await picture(b, "trouble"); await b.locator("section[data-tone=bad]").getByRole("link", { name: `Order ${o.number}` }).click()
  await b.getByText("The delivery needs your help").waitFor(); medusa.orders.get(o.id)!.shipping_address.province = "Greater Accra"; await b.getByRole("button", { name: "Try again" }).click(); await record(o.ama); await expect.poll(async () => (await read(boss, `/business/${store}/orders/${o.ama}`)).words).toContain("Not fetched yet"); expect((await read(boss, `/business/${store}/orders`)).words).not.toContain("Deliveries that need a person")
  const looks = await read(looker, path); expect(looks.words).toContain("Not fetched yet"); expect(looks.words).not.toMatch(/Call it off|Try again/)
  for (const what of ["again", "cancel"]) { expect((await act(looker, what, { at: pots, trip })).status, what).toBe(403); for (const at of [pots, cloth, store]) expect((await act(kofi, what, { at, trip })).status, what).toBe(404) }
  expect((await act(looker, "book", { at: pots, part: o.ama })).status).toBe(403); expect((await act(kofi, "book", { at: cloth, part: o.ama })).status).toBe(404); expect((await act(ama, "carrier", { at: store, seller: pots, channel: null })).status).toBe(404); expect((await act(ama, "carrier", { at: pots, seller: pots, channel: null })).status).toBe(404)
  expect((await ama.call("POST", "/trips/cancel", { at: pots, trip }, { origin: "https://evil.test" })).status).toBe(403)
  expect(sql(`select state from delivery.trips where id = '${trip}'`)).toEqual(["booked"])
}, 60_000)

it("leaves the orders as they were when deliveries are switched off", async () => {
  await browser.close(); open.length = 0; const o = await order(); await record(o.ama)
  settings.BACKEND_PARTS = "registry parts"; await board.nextDay(); const x = await read(ama, `/business/${pots}/orders/${o.ama}`); expect(x.status).toBe(200); expect(x.words).not.toContain("Delivery Engine"); expect((await act(ama, "book", { at: pots, part: o.ama })).status).toBe(404)
}, 60_000)
