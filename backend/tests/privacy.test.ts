// Finding, copying and erasing what is kept of one person, over all areas. Everybody here is made up.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { Events, type Held } from "../src/platform/index.js"
import { People } from "../src/registry/index.js"
import { KEEPERS, waysOf } from "../src/privacy/privacy.service.js"
import { ratingChanged } from "../src/sellers/index.js"
import { twoShops } from "./two-shops.js"

let two: Awaited<ReturnType<typeof twoShops>>
const boss = randomUUID(), by = { id: 7, name: "Efua Helper" }
type Of = { shop?: string | null; emails?: string[]; phones?: string[]; person?: string | null }
const whole = (of: Of) => ({ shop: null, emails: [], phones: [], person: null, ...of })
const post = async (what: string, body: object, as: string | undefined = boss) => { const a = await two.post(`privacy/${what}`, body, undefined, as); return { status: a.status, body: a.text ? JSON.parse(a.text) : null } }
const find = async (of: Of) => { const a = await post("find", { of: whole(of) }); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body as { areas: Record<string, { print: string; held: Held[] }>; orders: { number: number }[] } }
const printsOf = (f: Awaited<ReturnType<typeof find>>) => Object.fromEntries(KEEPERS.map((k) => [k, f.areas[k]!.print]))
const erase = async (of: Of, seen?: Awaited<ReturnType<typeof find>>) => { const a = await post("erase", { of: whole(of), by, prints: printsOf(seen ?? await find(of)) }); expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body as Record<string, { gone: number; stays: Held[]; failed?: string }> }
const rows = async (sql: string, values: unknown[] = []) => (await two.db.pool.query(sql, values)).rows
const said = (f: Awaited<ReturnType<typeof find>>, area: string) => f.areas[area]!.held.map((h) => [h.what, h.shop, h.stays === null])

beforeAll(async () => { two = await twoShops(); process.env.OWNER_PERSON_ID = boss })
afterAll(async () => { delete process.env.OWNER_PERSON_ID; await two.on.stop() })

it("answers only the platform's owner, who has to name somebody", async () => {
  for (const who of [two.owners.north, randomUUID()]) for (const what of ["find", "erase"]) expect((await post(what, { of: whole({ emails: ["kofi@example.com"] }), ...(what === "erase" ? { by, prints: Object.fromEntries(KEEPERS.map((k) => [k, "0".repeat(64)])) } : {}) }, who)).status).toBe(404)
  expect((await two.post("privacy/find", { of: whole({ emails: ["kofi@example.com"] }) })).status).toBe(401)
  for (const of of [{}, { emails: ["%"] }, { phones: ["none"] }, { person: "7" }]) expect((await post("find", { of: whole(of) })).status, JSON.stringify(of)).toBe(400)
  // A shop that this service never heard of has nothing here, and never everything.
  for (const { held } of Object.values((await find({ shop: "nowhere", emails: ["kofi@example.com", "somebody@example.com", "seller@example.com"], person: two.owners.south })).areas)) expect(held).toEqual([])
})

it("compares a phone number whole, however it was typed", () => {
  expect(waysOf("020 000 0000")).toEqual(expect.arrayContaining(waysOf("+233 20 000 0000"))); expect(waysOf("+44 20 0000 0000")).toEqual(["442000000000", "00442000000000"])
  expect(waysOf("0200000000")).not.toEqual(expect.arrayContaining(["200000000"]))
})

it("finds and erases questions in one shop, and nobody else's", async () => {
  const before = await rows("select id from service.requests"), both = await find({ emails: ["Kofi@Example.com "].map((e) => e.trim()) })
  expect(said(both, "service")).toEqual([["A question, return or wish", "north", true], ["A question, return or wish", "south", true]])
  expect(both.areas.service!.held[0]!.facts).toMatchObject({ name: "Hello", email: "kofi@example.com", messages: [{ from: "you", words: "Hello" }, { from: "the shop" }] })
  // Whoever answered isn't part of the person's own data.
  expect(JSON.stringify(both)).not.toContain("Efua Helper")
  expect((await erase({ shop: "north", emails: ["kofi@example.com"] })).service).toEqual({ gone: 1, stays: [] })
  expect(said(await find({ emails: ["kofi@example.com"] }), "service")).toEqual([["A question, return or wish", "south", true]])
  expect((await rows("select id from service.requests")).length).toBe(before.length - 1)
  expect((await rows("select who, words from service.history where words like 'Deleted%'")).at(-1)).toEqual({ who: "Efua Helper", words: `Deleted request ${two.made.north.ref} with all its messages` })
  // By phone, typed another way. How many want the thing stays, without the person.
  expect((await erase({ phones: ["020 000 0000"] })).service!.gone).toBe(2); expect((await rows("select count(*)::int n from service.wants"))[0].n).toBe(2)
})

it("takes nothing that came after the owner looked", async () => {
  const of = { emails: ["kofi@example.com"] }, seen = await find(of)
  await two.ask("service/ask", { do: "write", shop: "south", ref: two.made.south.ref, same: "x".repeat(43), words: "One more thing" })
  expect((await erase(of, seen)).service!.failed).toContain("Look again"); expect(said(await find(of), "service")).toHaveLength(1)
  expect((await erase(of)).service!.gone).toBe(1); expect((await erase(of)).service!.gone).toBe(0)
})

it("finds and erases what a business typed that asked to join, in every state", async () => {
  const of = { emails: ["asks@example.com"] }, f = await find(of); expect(said(f, "joining")).toEqual([["A request to sell in a shop", "north", true], ["A request to sell in a shop", "south", true]]); expect(f.areas.joining!.held[0]!.facts).toMatchObject({ business: "Hello", email: "asks@example.com", sells: "Hello" })
  expect((await erase({ ...of, shop: "north" })).joining).toEqual({ gone: 1, stays: [] }); expect(await rows("select shop from joining.requests")).toEqual([{ shop: "south" }]); expect((await erase(of)).joining).toEqual({ gone: 1, stays: [] })
})

it("keeps a return until it is over", async () => {
  const of = { emails: ["return@example.com"] }, { ref } = (await two.ask("service/ask", { do: "new", shop: "north", same: "r".repeat(43), kind: "return", topic: "return", name: "Yaw", email: "return@example.com", words: "It is broken", lang: "en", country: "gh", order: { number: "41", own: true } })).talk
  await two.ask("service/requests/act", { shop: "north", ref, person: by, body: { do: "stage", to: "agreed", by: "brought" } })
  expect((await erase(of)).service).toMatchObject({ gone: 0, stays: [{ stays: { again: true } }] })
  for (const body of [{ do: "stage", to: "refunded" }, { do: "close" }]) await two.ask("service/requests/act", { shop: "north", ref, person: by, body })
  expect((await erase(of)).service).toEqual({ gone: 1, stays: [] })
})

it("empties emails that went out, and leaves those on their way", async () => {
  const of = { emails: ["a@example.com"] }
  await two.db.pool.query("update messages.mails set state = 'sent', began_at = now(), done_at = now() where key = 'k|north'")
  // One was given to ERPNext already, and the other is still on its way there.
  await two.db.pool.query("update service.trade_requests set state = 'sent', reference = 'LEAD-1' where shop = 'north'")
  const f = await find(of); expect(said(f, "messages")).toEqual([["An email to them", "north", true], ["An email to them", "south", false]]); expect(said(f, "service").map(([what]) => what)).toEqual(["A request for a trade account", "A request for a trade account"])
  const done = await erase(of); expect(done.messages).toMatchObject({ gone: 1, stays: [{ shop: "south" }] }); expect(done.service).toMatchObject({ gone: 1, stays: [{ shop: "south", stays: { again: true } }] }); expect(f.areas.service!.held[0]!.facts).toMatchObject({ inErpnext: "LEAD-1" })
  expect(await rows("select key, address, subject, words, state from messages.mails where key like 'k|%' order by key")).toEqual([{ key: "k|north", address: null, subject: null, words: null, state: "sent" }, expect.objectContaining({ key: "k|south", address: "a@example.com" })])
})

it("lets a partner go only before anything was earned", async () => {
  await two.ask("partners/make", { shop: "north", person: by, name: "Adwoa", email: "Adwoa@example.com", code: "ADWOA222" }); await two.ask("partners/change", { shop: "north", person: by, code: two.made.north.code, email: "earner@example.com" })
  expect((await erase({ emails: ["adwoa@example.com"] })).partners).toEqual({ gone: 1, stays: [] })
  expect((await erase({ emails: ["earner@example.com"] })).partners).toMatchObject({ gone: 0, stays: [{ what: "A referral partner", stays: { again: false }, facts: { earned: [{ amount: 50 }], paid: [{ amount: 50 }] } }] })
  expect(await rows("select name from partners.partners where code = $1", [two.made.north.code])).toEqual([{ name: "Hello" }])
})

it("finds a customer's orders by their email, and takes only the words that are over", async () => {
  // Somebody whose email only contains it isn't the same person.
  const other = two.on.medusa.orders.get("order-south")!; two.on.medusa.orders.set("order-south", { ...other, email: "not.somebody@example.com" })
  const of = { emails: ["somebody@example.com"] }, { part, dispute, rating, back, parcel } = two.made.north
  await two.db.pool.query("update parts.returns set note = 'I live by the church', answer = 'We know your house' where id = $1", [back]); await two.db.pool.query("update parts.parcels set carrier = 'Bus', back_why = 'Nobody at 12 Hill Road' where id = $1", [parcel])
  const heard: unknown[] = []; two.on.app.get(Events).on(ratingChanged, "search", "privacy-test", async (_, said) => { heard.push(said) })
  const f = await find(of), open = [["A parcel's way", null, false], ["What was bought", null, false], ["Words about a return", null, false]]
  expect(f.orders.length).toBeGreaterThan(0); expect(said(f, "parts").sort()).toEqual(open); expect(said(f, "sellers").sort()).toEqual([["A dispute", null, false], ["A rating of a seller", null, true], ["Their pictures in a dispute", null, false], ["Their words in a dispute", null, false]])
  // What the seller pays the store is no business of the customer's.
  expect(JSON.stringify(f.areas.parts)).not.toMatch(/commission|division|terms/)
  const first = await erase(of); expect(first.parts!.gone).toBe(0); expect(first.sellers!.gone).toBe(1); expect(await rows("select id from sellers.ratings order by id")).toEqual([{ id: two.made.south.rating }]); expect(rating).not.toBe(two.made.south.rating)
  // Whoever shows the stars hears that they are other ones now.
  await two.work(); expect(heard).toEqual([{ place: two.made.north.seller }])
  // An open dispute holds the rest, also of an order that is closed.
  await two.db.pool.query("update parts.parts set state = 'closed' where id = $1", [part]); await two.db.pool.query("update parts.returns set state = 'settled', ended_at = now() where id = $1", [back])
  await two.db.pool.query("insert into parts.holds (part, business, host, store, place, why) select id, business, host, store, place, 'dispute' from parts.parts where id = $1", [part]); expect((await erase(of)).parts!.gone).toBe(0)
  await two.db.pool.query("delete from parts.holds where part = $1", [part]); await two.db.pool.query("update sellers.disputes set state = 'over', outcome = 'withdrawn', ended_at = now() where id = $1", [dispute])
  const last = await erase(of); expect(last.parts!.gone).toBe(2); expect(last.sellers!.gone).toBe(2); expect(await rows("select id from sellers.dispute_pictures")).toEqual([{ id: two.made.south.picture }])
  expect(await rows("select note, answer, state from parts.returns where id = $1", [back])).toEqual([{ note: null, answer: null, state: "settled" }]); expect(await rows("select carrier, tracking, back_why from parts.parcels where id = $1", [parcel])).toEqual([{ carrier: null, tracking: null, back_why: null }])
  expect(await rows("select side, words from sellers.dispute_steps where dispute = $1", [dispute])).toEqual([{ side: "customer", words: null }]); expect((await rows("select asked from sellers.disputes where id = $1", [dispute]))[0].asked).toBe("1000")
  // The other customer's stay as they were.
  expect((await rows("select words from sellers.dispute_steps where dispute = $1", [two.made.south.dispute]))[0].words).toBe("Southern secret"); expect((await rows("select tracking from parts.parcels where id = $1", [two.made.south.parcel]))[0].tracking).toBe("Southern secret")
  expect((await erase(of)).parts!.gone).toBe(0)
})

it("keeps a seller for the books, and lets an application go that came to nothing", async () => {
  const of = { emails: ["seller@example.com"], shop: "north" }
  expect((await erase(of)).sellers).toMatchObject({ gone: 0, stays: [{ what: "An application to sell", stays: { again: true }, facts: { address: "Hello", agreed: [{ version: 1 }] } }] })
  await two.db.pool.query("update sellers.applications set status = 'withdrawn' where id = $1", [two.made.north.app])
  expect((await erase(of)).sellers).toEqual({ gone: 1, stays: [] }); expect(await rows("select id from sellers.applications")).toEqual([{ id: two.made.south.app }]); expect((await rows("select 1 from sellers.agreed")).length).toBe(1)
  // An address where staff are told what waits can be somebody's own.
  await two.db.pool.query("update sellers.stores set store_inbox = 'esi@example.com', platform_inbox = 'team@example.com'"); const esi = { emails: ["esi@example.com"], shop: "north" }
  expect(said(await find(esi), "sellers")).toEqual([["Where emails to staff go", null, true]]); expect((await erase(esi)).sellers).toEqual({ gone: 1, stays: [] })
  expect(await rows("select store_inbox, platform_inbox from sellers.stores order by store_inbox nulls first")).toEqual([{ store_inbox: null, platform_inbox: "team@example.com" }, { store_inbox: "esi@example.com", platform_inbox: "team@example.com" }])
})

it("never takes somebody's access away, and drops their invitations once they have none", async () => {
  const person = two.owners.south, held = said(await find({ person }), "registry")
  expect(held).toEqual([["Works for a business", null, false], ["An invitation they wrote", "south", false]]); expect((await erase({ person })).registry!.gone).toBe(0)
  // Whoever may open stores for a business is named there, and the brand's list in the dashboard decides it.
  expect(said(await find({ person }), "opening")).toEqual([["May open stores for a business", null, false]]); expect((await erase({ person })).opening).toMatchObject({ gone: 0, stays: [{ stays: { again: true } }] })
  await two.on.app.get(People).invite({ id: two.owners.north, name: "Owner" }, { store: two.whom.north.store }, { rights: ["sellers.see"] }, "For Kojo")
  await two.db.pool.query("delete from registry.people where person = $1", [person])
  expect((await erase({ person })).registry).toEqual({ gone: 1, stays: [] }); expect((await rows("select by_person from registry.invitations"))).toEqual([{ by_person: two.owners.north }])
})

it("says nothing at all when Medusa can't say whose the orders are", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {}); two.on.medusa.away = true
  expect((await post("find", { of: whole({ emails: ["kofi@example.com"] }) }))).toEqual({ status: 503, body: { error: expect.stringContaining("would not be whole") } }); expect(JSON.stringify(log.mock.calls)).not.toContain("kofi")
  two.on.medusa.away = false; log.mockRestore()
})
