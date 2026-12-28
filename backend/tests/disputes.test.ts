// Quarrels about a seller's part of an order, and what buyers say about a seller.
import { createHash, randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { partHeld, partRefunded } from "../src/ledger/index.js"
import { Parts } from "../src/parts/index.js"
import { Database, Events } from "../src/platform/index.js"
import { type Place, Registry, type Right, Rights, type Store } from "../src/registry/index.js"
import { ratingChanged, Ratings, Sellers } from "../src/sellers/index.js"
import { Disputes } from "../src/sellers/disputes.service.js"
import { Ledger, payoutPaid } from "../src/ledger/index.js"
import { rulesShape } from "../src/ledger/shares.js"
import { changeAsked } from "../src/receiving/index.js"
import { Letters } from "../src/sellers/letters.js"
import { DisputePictures } from "../src/sellers/pictures.service.js"
import { Waiting } from "../src/sellers/waiting.js"
import { orderWith, pretendOrders } from "./medusa-orders.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, medusa: Awaited<ReturnType<typeof pretendOrders>>, db: Database, events: Events, parts: Parts, registry: Registry, market: Store, other: Store
const people: Record<"ama" | "kofi", { app: string; place: Place }> = {} as never, heard: [string, any][] = []
const efua = { id: 7, name: "Efua Staff", account: "acc-efua", platform: false }, boss = { id: 1, name: "Platform Boss", account: "acc-boss", platform: true }, buyer = "somebody@example.com", HERE = { country: "gh", lang: "en" }

/** A person's number at AccessLobby, always the same for one name. */
const pid = (who: string) => createHash("sha256").update(who).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, "$1-$2-$3-$4-$5")
const ask = async (what: string, body: object, key = BACKEND_KEY) => { const a = await fetch(`${on.address}/sellers/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const good = async (answer: ReturnType<typeof ask>) => { const a = await answer; expect(a.status, JSON.stringify(a.body)).toBe(200); return a.body }
const store = (what: string, body: object = {}, shop = "market") => ask(`store/${what}`, { shop, ...body }), customer = (what: string, body: object, email = buyer, shop = "market") => ask(`customer/${what}`, { shop, email, ...body })
const mine = (who: "ama" | "kofi", what: string, body: object = {}) => ask(`mine/${what}`, { person: { id: pid(who), name: `Person ${who}` }, id: people[who].app, ...body })

beforeAll(async () => {
  on = await startBackend(); medusa = await pretendOrders(); vi.spyOn(console, "error").mockImplementation(() => {})
  Object.assign(process.env, { MEDUSA_URL: medusa.url, PARTS_SECONDS: "300" })
  db = on.app.get(Database); events = on.app.get(Events); parts = on.app.get(Parts, { strict: false }); registry = on.app.get(Registry, { strict: false })
  for (const [name, e] of Object.entries({ held: partHeld, refunded: partRefunded, rated: ratingChanged })) events.on<object>(e, "sales", `disputes-${name}`, async (_, said) => { heard.push([name, said]) })
  const open = async (key: string) => {
    const host = await registry.makeBusiness({ name: `Host of ${key}`, country: "GH", by: "test" }), s = await registry.makeStore({ business: host.id, key, name: key, kind: "marketplace", by: "test" })
    await registry.changeStore(s.id, { status: "open", by: "test" }); await registry.name(s.id, { system: "medusa", kind: "sales_channel", theirs: `sc_${key}` }, "test")
    await good(store("settings", { person: boss, open: true, trial: true, commission: 1000 }, key)); await good(store("terms", { person: efua, words: "DRAFT", lawyer: false }, key))
    return s
  }
  market = await open("market"); other = await open("other")
  for (const who of ["ama", "kofi"] as const) {
    const person = { id: pid(who), name: `Person ${who}` }, { token } = await good(store("invite", { person: efua })), { id } = await good(ask("mine/accept", { person, token }))
    people[who] = { app: id, place: null as never }
    await good(mine(who, "save", { details: { name: who, country: "GH", address: "1 Road", contact: who, email: `${who}@example.com`, phone: "1", goods: "Pots" } })); await good(mine(who, "agree", { terms: (await good(mine(who, "one"))).terms.id }))
    await good(mine(who, "send", { offer: { commission: 1000, payout_days: 7, new_payout_days: 14, new_days: 90 } })); await good(store("decide", { person: efua, id, do: "approve" }))
    const place = (await registry.placesIn(market.id)).find((p) => p.name === who)!; people[who].place = place
    await db.pool.query("insert into engine.links (kind, id, business, medusa, version) values ('version', $1, $2, $3, 1), ('shipping-profile', $4, $2, $5, 1)", [randomUUID(), place.business, `variant_${who}`, place.id, `sp_${who}`])
  }
})
afterAll(async () => { await medusa.stop(); await on.stop() })

const work = async () => { for (let i = 0; i < 4; i++) { await db.pool.query("update platform.jobs set run_after = now() where done_at is null and gave_up_at is null"); while (await events.runOne()); } }
/** 100.00 of Ama's goods with 20.00 for delivery, and 50.00 with 10.00 of Kofi's. */
async function order({ delivered = true } = {}) {
  const id = `order_${randomUUID().slice(0, 8)}`
  medusa.orders.set(id, orderWith(id, { channel: "sc_market", lines: [{ id: `a_${id}`, variant: "variant_ama", pieces: 2, total: 100 }, { id: `k_${id}`, variant: "variant_kofi", pieces: 1, total: 50 }], deliveries: [{ id: `da_${id}`, profile: "sp_ama", total: 20 }, { id: `dk_${id}`, profile: "sp_kofi", total: 10 }] }))
  await db.as("parts", (tx) => events.say(tx, { name: "parts.look_again" }, { order: id })); await work()
  const of = async (who: "ama" | "kofi") => (await parts.ofOrder(id)).find((p) => p.place === people[who].place.id)!, a = await of("ama"), k = await of("kofi")
  if (delivered) {
    const whom = { business: a.business, place: a.place }, { parcel } = await parts.send(whom, a.id, null, { lines: [{ line: `a_${id}`, pieces: 2 }], carrier: null, tracking: null })
    await work(); await parts.arrived(whom, parcel, null); await work(); expect((await of("ama")).state).toBe("delivered")
  }
  return { id, a: a.id, k: k.id, now: () => of("ama") }
}
const held = async (part: string) => (await db.pool.query("select why from parts.holds where part = $1", [part])).rows.map((r) => r.why)
const quarrel = async (more: object = {}, how = {}) => { const o = await order(how), { id } = await good(customer("dispute/open", { ...HERE, part: o.a, about: "damaged", words: "Two pots are broken", ...more })); return { ...o, dispute: id as string } }
const seen = (id: string) => good(store("dispute", { id }))
const later = async (id: string, what: "answer_by" | "due_at") => { await db.pool.query(`update sellers.disputes set ${what} = now() - interval '1 minute' where id = $1`, [id]); await on.app.get(Disputes, { strict: false }).due() }

it("holds the money from the first word, and pays back what the seller agrees to", async () => {
  const { id, a, dispute, now } = await quarrel()
  expect(await held(a)).toEqual(["dispute"]); await work(); expect(heard.filter(([n, s]) => n === "held" && s.part === a)).toHaveLength(1)
  expect((await customer("dispute/open", { ...HERE, part: a, about: "other", words: "Again" })).status).toBe(409)
  const { parts: said } = await good(customer("order", { order: id }))
  expect(said.find((p: any) => p.part === a)).toMatchObject({ seller: { name: "ama", own: false }, mayOpen: false, most: 12000, mayRate: true, rating: null, disputes: [{ id: dispute, state: "answering", asked: 12000, steps: [{ side: "customer", what: "opened", words: "Two pots are broken" }] }] })
  expect((await good(mine("ama", "disputes"))).disputes[0]).toMatchObject({ id: dispute, number: 1, order_id: id })
  // Nothing that is kept says who the customer is.
  expect(JSON.stringify([(await db.pool.query("select * from sellers.disputes")).rows, (await db.pool.query("select * from sellers.dispute_steps")).rows])).not.toContain(buyer)
  expect((await mine("ama", "answer", { dispute, do: "offer", amount: 12001 })).status).toBe(400)
  await good(mine("ama", "answer", { dispute, do: "offer", amount: 3000, words: "One of them" })); await good(mine("ama", "answer", { dispute, do: "offer", amount: 6000 }))
  // The page showed the older offer.
  expect((await customer("dispute/act", { dispute, do: "accept", amount: 3000 })).status).toBe(409)
  await good(customer("dispute/act", { dispute, do: "accept", amount: 6000 })); await work()
  expect(await held(a)).toEqual([]); expect((await now()).refunded).toBe(6000); expect(medusa.refunds.at(-1)).toBe(60)
  expect(await seen(dispute)).toMatchObject({ state: "over", outcome: "agreed", amount: 6000, paid_back: 6000 })
  for (const what of ["accept", "withdraw", "say"]) expect((await customer("dispute/act", { dispute, do: what, words: "x", amount: 6000 })).status).toBe(409)
})

it("lets the store judge after the seller's answer or silence, and carries it out when nobody asks the platform", async () => {
  const { dispute, a, now } = await quarrel(), judge = (amount: number, person = efua) => store("judge", { person, id: dispute, amount, reason: "The pictures show it" })
  expect((await judge(5000)).body.error).toContain("still has time")
  await later(dispute, "answer_by"); expect(await seen(dispute)).toMatchObject({ state: "judging" })
  expect((await judge(12001)).status).toBe(400); expect((await store("judge", { person: efua, id: dispute, amount: 1, reason: " " })).status).toBe(400)
  await good(judge(5000)); expect((await judge(1)).status).toBe(409)
  await work(); expect((await now()).refunded).toBe(0); expect(await held(a)).toEqual(["dispute"])
  await later(dispute, "due_at"); await later(dispute, "due_at"); await work()
  expect((await now()).refunded).toBe(5000); expect(await held(a)).toEqual([]); expect(await seen(dispute)).toMatchObject({ outcome: "judged", decided_by: "store", paid_back: 5000 })
  // Both read the reason and which side decided, and not which person.
  const read = JSON.stringify(await good(mine("ama", "dispute", { dispute }))); expect(read).toContain("The pictures show it"); expect(read).not.toContain("Efua")
  expect((await good(ask("history", {}))).lines.map((l: any) => l.words)).toContain("Decided dispute 2")
})

it("gives the last word to the platform, also over the store", async () => {
  const { dispute, now } = await quarrel(), judge = (amount: number, person = efua) => store("judge", { person, id: dispute, amount, reason: "Looked at it" })
  await good(mine("ama", "answer", { dispute, do: "say", words: "They were whole" })); await good(judge(0))
  // The seller got all they wanted and has nothing to ask for.
  expect((await mine("ama", "answer", { dispute, do: "appeal", words: "More" })).status).toBe(409); expect((await customer("dispute/act", { dispute, do: "appeal" })).status).toBe(400)
  await good(customer("dispute/act", { dispute, do: "appeal", words: "Look again" })); expect((await judge(0)).status).toBe(403)
  await later(dispute, "due_at"); expect((await seen(dispute)).state).toBe("appealed")
  await good(judge(12000, boss)); await work(); expect(await seen(dispute)).toMatchObject({ state: "over", decided_by: "platform" }); expect((await now()).refunded).toBe(12000)
  // Where the platform alone judges, the store can't.
  await good(store("settings", { person: boss, judged_by: "platform" })); expect((await store("settings", { person: efua, judged_by: "store" })).status).toBe(403)
  const second = await quarrel(); await good(mine("ama", "answer", { dispute: second.dispute, do: "say", words: "No" }))
  expect((await store("judge", { person: efua, id: second.dispute, amount: 0, reason: "x" })).status).toBe(403); await good(store("settings", { person: boss, judged_by: "store" }))
  // Both are content: it ends at once.
  await good(store("judge", { person: efua, id: second.dispute, amount: 100, reason: "x" })); await good(mine("ama", "answer", { dispute: second.dispute, do: "accept" })); await good(customer("dispute/act", { dispute: second.dispute, do: "accept" }))
  expect(await seen(second.dispute)).toMatchObject({ state: "over", outcome: "judged", paid_back: 100 })
})

it("never pays back more than is left, and keeps everything open when paying back fails", async () => {
  const { dispute, a, now } = await quarrel(), whom = { business: people.ama.place.business, place: people.ama.place.id }
  await parts.refund(whom, a, null, { goods: 9000, delivery: 0 }); await work(); expect((await now()).refunded).toBe(9000)
  // Another refund is asked for and not there yet: the decision waits for it, together with the hold.
  medusa.away = true; await parts.refund(whom, a, null, { goods: 500, delivery: 0 })
  expect((await mine("ama", "answer", { dispute, do: "accept" })).status).toBe(409); expect((await held(a)).sort()).toEqual(["dispute", "refund"]); expect((await seen(dispute)).state).toBe("answering")
  medusa.away = false; await work(); await good(mine("ama", "answer", { dispute, do: "accept" })); await work()
  expect((await now()).refunded).toBe(12000); expect(await seen(dispute)).toMatchObject({ amount: 12000, paid_back: 2500 })
})

it("opens one only for a part that is paid, not closed and still young, and only for whoever bought it", async () => {
  const o = await order({ delivered: false }), open = (part: string, more: object = {}, email = buyer, shop = "market") => customer("dispute/open", { ...HERE, part, about: "damaged", words: "x", ...more }, email, shop)
  expect((await open(o.a)).body.error).toContain("wasn't sent"); expect((await open(o.a, {}, "else@example.com")).status).toBe(404); expect((await open(o.a, {}, buyer, "other")).status).toBe(404); expect((await open(`prt_${randomUUID()}`)).status).toBe(404)
  expect((await open(o.a, { about: "late", amount: 12001 })).status).toBe(400); expect(await held(o.a)).toEqual([])
  const two = await Promise.all([1, 2].map(() => open(o.a, { about: "late" }))); expect(two.map((x) => x.status).sort()).toEqual([200, 409])
  await good(customer("dispute/act", { dispute: two.find((x) => x.status === 200)!.body.id, do: "withdraw" })); expect(await held(o.a)).toEqual([]); await good(open(o.a, { about: "late" }))
  const old = await order(); await db.pool.query("update parts.parts set delivered_at = now() - interval '15 days' where id = $1", [old.a]); expect((await open(old.a)).body.error).toContain("days to open a dispute are over"); expect(await held(old.a)).toEqual([])
  expect((await customer("order", { order: o.id }, "else@example.com")).status).toBe(404); expect((await customer("order", { order: o.id }, buyer, "other")).status).toBe(404); expect((await customer("order", { order: "order_none" })).status).toBe(404)
})

it("keeps a dispute from other sellers, other buyers and other stores", async () => {
  const { dispute, a } = await quarrel(), none = { status: 404, body: { error: "There is no such dispute here." } }
  expect((await good(mine("kofi", "disputes"))).disputes).toEqual([]); expect(await mine("kofi", "dispute", { dispute })).toEqual(none)
  for (const what of ["say", "offer", "accept", "appeal"]) expect(await mine("kofi", "answer", { dispute, do: what, words: "x", amount: 1 }), what).toEqual(none)
  expect((await ask("mine/dispute", { person: { id: pid("kofi"), name: "K" }, id: people.ama.app, dispute })).status).toBe(404)
  for (const what of ["say", "withdraw", "accept", "appeal"]) expect((await customer("dispute/act", { dispute, do: what, words: "x" }, "else@example.com")).status, what).toBe(404)
  expect(await store("dispute", { id: dispute }, "other")).toEqual(none); expect(await store("judge", { person: boss, id: dispute, amount: 1, reason: "x" }, "other")).toEqual(none); expect(await store("say", { person: efua, id: dispute, words: "x" }, "other")).toEqual(none); expect((await good(store("disputes", {}, "other"))).disputes).toEqual([])
  for (const what of ["customer/order", "customer/dispute/open", "customer/dispute/act", "customer/rate", "customer/unrate", "customer/ratings", "store/judge", "mine/answer"]) expect((await ask(what, {}, "wrong")).status, what).toBe(401)
  await good(customer("rate", { part: a, stars: 1 }))
  const stranger = await registry.makeBusiness({ name: "Stranger", country: "GH", by: "test" })
  for (const t of ["disputes", "dispute_steps", "dispute_letters", "ratings"]) for (const whom of [{ business: stranger.id }, { business: other.business, store: other.id }]) expect([t, await db.within(whom, "sellers", (tx) => tx.query(`select 1 from sellers.${t}`))]).toEqual([t, []])
  await expect(db.as("sellers", (tx) => tx.query("update sellers.dispute_steps set words = 'other'"))).rejects.toThrow("permission denied")
  await good(customer("unrate", { part: a }))
  // The registry says who may answer, and who may also give money away.
  const at = { place: people.ama.place.id }, may = (...rights: Right[]) => on.app.get(Rights).give(pid("helper"), at, { rights }, pid("ama")), sees = () => ask("mine/disputes", { person: { id: pid("helper"), name: "Helper" }, id: people.ama.app })
  await may("orders.refund"); expect((await sees()).status).toBe(403); await may("seller.disputes"); expect((await sees()).status).toBe(200)
  const helper = (body: object) => ask("mine/answer", { person: { id: pid("helper"), name: "Helper" }, id: people.ama.app, dispute, ...body }); expect((await helper({ do: "accept" })).status).toBe(403); await good(helper({ do: "say", words: "We look at it" }))
})

it("counts every real buyer's stars, and shows words only after staff have read them", async () => {
  const { a, k, id } = await order(), place = people.ama.place.id, ratings = on.app.get(Ratings, { strict: false }), page = () => good(ask("customer/ratings", { shop: "market", place })), staff = (r: string, what: string, text: string, reason: string | null = null) => store("read", { person: efua, id: r, what, text, reason })
  expect((await customer("rate", { part: k, stars: 5 })).body.error).toContain("once everything has arrived"); expect((await customer("rate", { part: a, stars: 5 }, "else@example.com")).status).toBe(404); expect((await customer("rate", { part: a, stars: 6 })).status).toBe(400)
  await good(customer("rate", { part: a, stars: 2, words: "Slow, call me on 020" })); expect(await page()).toEqual({ count: 1, stars: 2, words: [] })
  // The same buyer again: still one rating.
  await good(customer("rate", { part: a, stars: 4, words: "Slow but good" })); const { ratings: [r] } = await good(store("ratings")); expect(r).toMatchObject({ stars: 4, words_state: "waiting", seller_name: "ama" })
  const own = async () => (await good(mine("ama", "ratings"))).ratings.find((x: any) => x.id === r.id)
  expect(await own()).toMatchObject({ stars: 4, words: null }); expect((await mine("ama", "reply", { rating: r.id, words: "Thanks" })).status).toBe(409)
  expect((await staff(r.id, "words", "Slow, call me on 020")).status).toBe(409); await good(staff(r.id, "words", "Slow but good")); expect((await page()).words).toMatchObject([{ stars: 4, words: "Slow but good", reply: null }])
  expect((await mine("kofi", "reply", { rating: r.id, words: "Ha" })).status).toBe(404); await good(mine("ama", "reply", { rating: r.id, words: "Thank you" })); expect((await page()).words[0].reply).toBeNull()
  await good(staff(r.id, "reply", "Thank you")); expect((await page()).words[0].reply).toBe("Thank you")
  // Refused words disappear, and the stars stay.
  await good(staff(r.id, "words", "Slow but good", "private")); expect(await page()).toEqual({ count: 1, stars: 4, words: [] }); expect((await staff(r.id, "words", "Slow but good", "few stars")).status).toBe(400)
  expect((await good(customer("order", { order: id }))).parts.find((p: any) => p.part === a).rating).toEqual({ stars: 4, words: "Slow but good", state: "refused", reason: "private", reply: "Thank you" })
  await good(customer("rate", { part: a, stars: 3, words: "Slow" })); expect(await own()).toMatchObject({ stars: 3, words: null, reply_state: null })
  expect((await staff(r.id, "words", "Slow", null)).status).toBe(200); expect((await store("read", { person: efua, id: r.id, what: "words", text: "Slow" }, "other")).status).toBe(404)
  expect(await ratings.of({ business: market.business, store: market.id }, [place, people.kofi.place.id])).toEqual({ [place]: { count: 1, stars: 3 } }); expect(await ratings.of({ business: other.business, store: other.id }, [place])).toEqual({})
  await good(customer("unrate", { part: a })); expect(await page()).toEqual({ count: 0, stars: 0, words: [] }); await work(); expect(heard.filter(([n, s]) => n === "rated" && s.place === place).length).toBeGreaterThan(3)
  // Paid back in full: nothing was bought.
  await parts.refund({ business: people.ama.place.business, place }, a, null, { goods: 10000, delivery: 2000 }); await work(); expect((await customer("rate", { part: a, stars: 1 })).body.error).toContain("paid back")
  expect(on.app.get(Sellers, { strict: false })).toBeDefined()
})

it("lets nobody of the staff judge, or read a buyer's words, about a seller that is their own", async () => {
  const { a, dispute } = await quarrel(), ama = { ...efua, account: pid("ama") }, own = { status: 403, body: { error: expect.stringContaining("Somebody else has to decide") } }; await good(mine("ama", "answer", { dispute, do: "say", words: "No" }))
  for (const person of [ama, { ...ama, platform: true }]) for (const [what, body] of [["judge", { amount: 0, reason: "x" }], ["say", { words: "The store says" }], ["letter", { key: "x", do: "told" }]] as const) expect(await store(what, { person, id: dispute, ...body }), what).toEqual(own)
  await good(customer("rate", { part: a, stars: 1, words: "Broken" })); const [r] = (await db.pool.query("select id from sellers.ratings where part = $1", [a])).rows
  expect(await store("read", { person: ama, id: r.id, what: "words", text: "Broken", reason: "fake" })).toEqual(own)
  // Somebody who sells here too judges about the others.
  await good(store("judge", { person: { ...efua, account: pid("kofi") }, id: dispute, amount: 0, reason: "x" })); await good(store("read", { person: { ...efua, account: pid("kofi") }, id: r.id, what: "words", text: "Broken" }))
})

it("shows pictures only to whoever answers or judges, and lets them go 90 days after the end", async () => {
  const DOT = "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA", { dispute, a } = await quarrel(), none = { status: 404, body: { error: "This picture isn't here any more." } }, count = async () => Number((await db.pool.query("select count(*) n from sellers.dispute_pictures where dispute = $1", [dispute])).rows[0].n)
  const add = (data = DOT, email = buyer, shop = "market") => customer("dispute/picture/add", { dispute, data }, email, shop), sees = (picture: string, email = buyer) => customer("dispute/picture", { dispute, picture }, email)
  const { id } = await good(add()), own = await good(mine("ama", "picture-add", { dispute, data: DOT })); expect(await good(sees(id))).toEqual({ data: DOT })
  // Both sides, and staff. Each reads whose it is.
  const both = [{ id, side: "customer" }, { id: own.id, side: "seller" }]; expect((await seen(dispute)).pictures).toMatchObject(both); expect((await good(mine("ama", "dispute", { dispute }))).pictures).toMatchObject(both)
  expect((await good(customer("order", { order: (await parts.part(a))!.order }))).parts.find((p: any) => p.part === a).disputes[0].pictures).toMatchObject(both); expect(await good(mine("ama", "picture", { dispute, picture: id }))).toEqual({ data: DOT }); expect(await good(store("picture", { id: dispute, picture: id }))).toEqual({ data: DOT })
  // Nobody else, and nobody through another dispute.
  expect((await sees(id, "else@example.com")).status).toBe(404); expect((await add(DOT, "else@example.com")).status).toBe(404); expect((await add(DOT, buyer, "other")).status).toBe(404); for (const what of ["picture", "picture-drop"]) expect((await mine("kofi", what, { dispute, picture: id })).status, what).toBe(404); expect((await mine("kofi", "picture-add", { dispute, data: DOT })).status).toBe(404)
  const second = await quarrel(); expect(await store("picture", { id: second.dispute, picture: id })).toEqual(none); expect(await customer("dispute/picture", { dispute: second.dispute, picture: id })).toEqual(none); expect((await store("picture", { id: dispute, picture: id }, "other")).status).toBe(404)
  const at = { place: people.ama.place.id }; await on.app.get(Rights).give(pid("packer"), at, { rights: ["orders.see"] }, pid("ama")); for (const [what, body] of [["picture", { picture: id }], ["picture-add", { data: DOT }], ["picture-drop", { picture: own.id }]] as const) expect((await ask(`mine/${what}`, { person: { id: pid("packer"), name: "Packer" }, id: people.ama.app, dispute, ...body })).status, what).toBe(403)
  // Only what the dashboard has drawn again, and not without end.
  for (const data of [Buffer.from("<svg onload=alert(1)>").toString("base64"), Buffer.from("RIFFxxxxWAVE").toString("base64"), "not base64!"]) expect((await add(data)).status).toBe(400)
  // Everybody takes away only their own, and only before the decision.
  expect(await mine("ama", "picture-drop", { dispute, picture: id })).toEqual(none); expect(await customer("dispute/picture/drop", { dispute, picture: own.id })).toEqual(none); await good(customer("dispute/picture/drop", { dispute, picture: id })); expect(await sees(id)).toEqual(none)
  const six = await Promise.all(Array.from({ length: 8 }, () => add())); expect(six.map((x) => x.status).sort()).toEqual([200, 200, 200, 200, 200, 200, 429, 429]); expect(await count()).toBe(7)
  await good(mine("ama", "answer", { dispute, do: "say", words: "No" })); await good(store("judge", { person: efua, id: dispute, amount: 5000, reason: "x" })); const [kept, bad] = six.filter((x) => x.status === 200).map((x) => x.body.id)
  expect((await customer("dispute/picture/drop", { dispute, picture: kept })).body.error).toContain("decided with this picture"); expect((await mine("ama", "picture-drop", { dispute, picture: own.id })).status).toBe(409)
  // Staff can take away what nobody may keep. That it was there stays.
  expect((await store("picture-drop", { person: { ...efua, account: pid("ama") }, id: dispute, picture: bad })).status).toBe(403); await good(store("picture-drop", { person: efua, id: dispute, picture: bad })); expect(await sees(bad)).toEqual(none)
  const steps = (await seen(dispute)).steps.map((s: any) => `${s.side} ${s.what}`); expect(steps.filter((s: string) => s === "customer pictured")).toHaveLength(7); expect(steps).toContain("customer unpictured"); expect(steps.at(-1)).toBe("store unpictured")
  await good(customer("dispute/act", { dispute, do: "accept" })); await good(mine("ama", "answer", { dispute, do: "accept" })); expect((await seen(dispute)).state).toBe("over"); expect((await add()).status).toBe(409); expect((await sees(kept)).status).toBe(200)
  const pictures = on.app.get(DisputePictures, { strict: false }), ended = (days: number) => db.pool.query("update sellers.disputes set ended_at = now() - make_interval(days => $2) where id = $1", [dispute, days]); await good(customer("dispute/picture/add", { dispute: second.dispute, data: DOT }))
  await ended(89); await pictures.clear(); expect(await count()).toBe(6); await ended(91); await pictures.clear(); expect(await count()).toBe(0); expect((await seen(dispute)).pictures).toEqual([]); expect((await seen(second.dispute)).pictures).toHaveLength(1)
})

it("tells each side by email, once, and lets days begin only when the letter was sent", async () => {
  Object.assign(process.env, { DASHBOARD_ORIGIN: "https://desk.example", MAIL_SENDERS: JSON.stringify({ market: { name: "The market", address: "https://market.example/shop", host: "127.0.0.1", port: 1, from: "help@market.example" } }), MAIL_PASSWORDS: "market=x" })
  const letters = on.app.get(Letters, { strict: false }), rows = async (d: string) => (await db.pool.query("select key, address, subject, words, state from messages.mails where key like $1 order by id", [`dispute|${d}|%`])).rows, went = (d: string, state = "sent") => db.pool.query("update messages.mails set state = $2, began_at = now(), done_at = now() where key like $1 and state = 'waiting'", [`dispute|${d}|%`, state])
  const days = async (d: string) => { const { answer_by, due_at, state } = await seen(d); return { answer_by, due_at, state } }, care = (d: string, key: string, how: string, shop = "market") => store("letter", { person: efua, id: d, key, do: how }, shop)
  try {
    // Numbers that no random id in a link can hold.
    const { dispute, id, a } = await quarrel({ words: "SECRET words, call 020-xy" }), [first] = await rows(dispute), number = (await seen(dispute)).order_number
    // In the queue with the change itself. It names the order and the step, and nothing about the customer.
    expect(first).toMatchObject({ address: "ama@example.com", subject: "Dispute " + (await seen(dispute)).number + " about order " + number, state: "waiting" }); expect(first.words).toContain(`https://desk.example/selling/${people.ama.app}?see=disputes&dispute=${dispute}`); for (const secret of ["SECRET", "020-xy", buyer]) expect(first.words + first.subject).not.toContain(secret)
    await letters.due(); expect(await days(dispute)).toEqual({ state: "answering", answer_by: null, due_at: null }); await on.app.get(Disputes, { strict: false }).due(); expect((await seen(dispute)).state).toBe("answering")
    // Not sent: the days still wait, and a person sees it.
    await went(dispute, "failed"); await letters.due(); expect(await days(dispute)).toMatchObject({ answer_by: null }); expect((await seen(dispute)).letters).toMatchObject([{ side: "seller", what: "opened", state: "failed" }])
    expect((await care(dispute, first.key, "again", "other")).status).toBe(404); await good(care(dispute, first.key, "again")); await letters.due(); expect(await rows(dispute)).toHaveLength(1); expect((await care(dispute, first.key, "again")).status).toBe(409); expect((await care(dispute, first.key, "told")).status).toBe(409)
    await went(dispute); await letters.due(); const by = Date.parse((await days(dispute)).answer_by); expect(by).toBeGreaterThan(Date.now() + 2.9 * 86_400_000); await letters.due(); expect(Date.parse((await days(dispute)).answer_by)).toBe(by)
    // The customer's address is asked for later, and waits while Medusa is away. No table of ours has it.
    medusa.away = true; await good(mine("ama", "answer", { dispute, do: "offer", amount: 6000, words: "Call me on 030-xy" })); await letters.due(); expect(await rows(dispute)).toHaveLength(1); expect((await seen(dispute)).letters[1]).toMatchObject({ side: "customer", state: "asking" })
    medusa.away = false; await letters.due(); await letters.due(); const all = await rows(dispute); expect(all).toHaveLength(2); expect(all[1]).toMatchObject({ address: buyer, subject: "Your dispute about order " + number }); expect(all[1].words).toContain(`https://market.example/shop/gh/en/account/orders/${id}/seller/${a}`); expect(all[1].words).toContain("ama offers to pay you back GHS\u00a060.00"); for (const secret of ["030-xy", "ama@example.com"]) expect(all[1].words).not.toContain(secret)
    expect(JSON.stringify([(await db.pool.query("select * from sellers.dispute_letters")).rows, (await db.pool.query("select * from sellers.disputes")).rows])).not.toContain(buyer)
    // Many remarks at once make one letter.
    for (const words of ["One", "Two"]) await good(customer("dispute/act", { dispute, do: "say", words })); expect((await rows(dispute)).filter((m) => m.key.includes("|said|"))).toHaveLength(1)
    // Decided: the days to ask again begin when both were told.
    await good(store("judge", { person: efua, id: dispute, amount: 5000, reason: "x" })); await letters.due(); await db.pool.query("update messages.mails set state = 'sent' where key like $1", [`dispute|${dispute}|%|decided|seller`]); await letters.due(); expect(await days(dispute)).toMatchObject({ state: "decided", due_at: null })
    await went(dispute); await letters.due(); expect((await days(dispute)).due_at).not.toBeNull(); await later(dispute, "due_at"); await letters.due(); expect((await rows(dispute)).filter((m) => m.key.includes("|over|")).map((m) => m.address).sort()).toEqual(["ama@example.com", buyer]); expect((await seen(dispute)).state).toBe("over")
    // In French, and told by a person after all.
    await good(mine("ama", "save", { details: { lang: "fr" } })); const fr = await quarrel({ lang: "fr" }); expect((await rows(fr.dispute))[0]).toMatchObject({ address: "ama@example.com", subject: expect.stringContaining("Litige ") }); await good(mine("ama", "save", { details: { lang: null } })); await db.pool.query("update messages.mails set state = 'sending', began_at = now() - interval '11 minutes' where key like $1", [`dispute|${fr.dispute}|%`]); const [l] = (await seen(fr.dispute)).letters; expect(l.state).toBe("unsure")
    await good(care(fr.dispute, l.key, "told")); expect((await days(fr.dispute)).answer_by).not.toBeNull(); expect((await seen(fr.dispute)).letters[0].state).toBe("told")
    await good(mine("ama", "answer", { dispute: fr.dispute, do: "accept" })); await letters.due(); expect((await rows(fr.dispute)).at(-1)).toMatchObject({ subject: `Votre litige sur la commande ${(await seen(fr.dispute)).order_number}` })
  } finally { for (const x of ["DASHBOARD_ORIGIN", "MAIL_SENDERS", "MAIL_PASSWORDS"]) delete process.env[x] }
  // Nobody can be told: only a trial takes disputes.
  const o = await order(), trial = (is: boolean) => db.pool.query("update sellers.stores set trial = $1 where store = $2", [is, market.id]); await trial(false)
  expect((await customer("dispute/open", { ...HERE, part: o.a, about: "damaged", words: "x" })).body.error).toContain("can't take disputes yet"); expect(await held(o.a)).toEqual([]); expect((await good(customer("order", { order: o.id }))).parts.find((p: any) => p.part === o.a).mayOpen).toBe(false); await trial(true)
})

it("reminds a seller once before their days end, and tells staff once a day how much waits for them", async () => {
  const letters = on.app.get(Letters, { strict: false }), disputes = on.app.get(Disputes, { strict: false }), waiting = on.app.get(Waiting, { strict: false }), sender = (name: string) => ({ name, address: "https://market.example/shop", host: "127.0.0.1", port: 1, from: "help@market.example" })
  const told = async () => (await db.pool.query("select shop, address, subject, words, automatic from messages.mails where key like 'staff|%' order by id")).rows, set = (body: object, person = boss) => store("settings", { person, ...body }), yesterday = () => db.pool.query("update sellers.stores set store_told_at = store_told_at - interval '25 hours', platform_told_at = platform_told_at - interval '25 hours'")
  // What earlier tests left open, so that the numbers below are this test's own.
  await db.pool.query("delete from sellers.disputes; update sellers.ratings set words_state = 'shown' where words is not null; update sellers.ratings set reply_state = 'shown' where reply is not null; delete from parts.holds where why = 'dispute'")
  expect((await set({ store_inbox: "team@example.com" }, efua)).body.error).toContain("no sender"); await waiting.due(); expect(await told()).toEqual([])
  Object.assign(process.env, { DASHBOARD_ORIGIN: "https://desk.example", MAIL_SENDERS: JSON.stringify({ market: sender("The market"), platform: sender("The platform") }), MAIL_PASSWORDS: "market=x platform=x" })
  try {
    const { dispute } = await quarrel({ words: "SECRET words" }), reminders = async () => (await db.pool.query("select address, subject, words from messages.mails where key like $1", [`dispute|${dispute}|%|reminder|%`])).rows
    await db.pool.query("update messages.mails set state = 'sent', began_at = now(), done_at = now() where key like $1", [`dispute|${dispute}|%`]); await letters.due(); expect((await seen(dispute)).answer_by).not.toBeNull()
    // Three days: nothing yet, and once when a day is left.
    await disputes.due(); expect(await reminders()).toEqual([]); await db.pool.query("update sellers.disputes set answer_by = now() + interval '23 hours' where id = $1", [dispute])
    await Promise.all([disputes.due(), disputes.due()]); await disputes.due(); const [r, ...more] = await reminders(); expect(more).toEqual([]); expect(r.address).toBe("ama@example.com"); expect(r.words).toMatch(/Please answer until \d+ \w+ \d{4}.*\d\d:\d\d \(UTC\)/); expect(r.words).not.toContain("SECRET")
    expect((await seen(dispute)).state).toBe("answering")
    // Whoever has answered hears nothing.
    const quick = await quarrel(); await good(mine("kofi", "disputes")); await good(mine("ama", "answer", { dispute: quick.dispute, do: "say", words: "No" })); await db.pool.query("update sellers.disputes set answer_by = now() + interval '1 hour' where id = $1", [quick.dispute]); await disputes.due(); expect((await db.pool.query("select 1 from sellers.dispute_letters where dispute = $1 and what = 'reminder'", [quick.dispute])).rows).toEqual([])

    // Nobody is told before somebody chose an address, and only the platform chooses its own.
    await waiting.due(); expect(await told()).toEqual([]); expect((await set({ platform_inbox: "boss@example.com" }, efua)).status).toBe(403); expect((await set({ store_inbox: "nowhere" }, efua)).body.error).toContain("no email address")
    await good(set({ store_inbox: " Team@example.com " }, efua)); await good(set({ platform_inbox: "boss@example.com" })); await Promise.all([waiting.due(), waiting.due()]); const [first, ...rest] = await told(); expect(rest).toEqual([])
    expect(first).toMatchObject({ shop: "market", address: "team@example.com", subject: "market: something waits for you", automatic: true }); expect(first.words).toContain("- 1 dispute waits for a decision\n"); expect(first.words).toContain("https://desk.example/admin/sellers?shop=market&see=disputes"); expect(first.words).not.toMatch(/SECRET|ama|somebody@/)
    // Not again today, whatever comes. Tomorrow with the numbers of tomorrow, also a dispute whose email never went out.
    await good(store("judge", { person: efua, id: quick.dispute, amount: 0, reason: "x" })); await good(customer("dispute/act", { dispute: quick.dispute, do: "appeal", words: "Look again" })); const third = await quarrel(); await db.pool.query("update sellers.dispute_letters set made_at = now() - interval '2 days' where dispute = $1", [third.dispute])
    await good(customer("rate", { part: third.a, stars: 3, words: "Fine" })); await waiting.due(); const now = await told(); expect(now.filter((m) => m.shop === "market")).toHaveLength(1); expect(now.find((m) => m.shop === "platform")).toMatchObject({ address: "boss@example.com", words: expect.stringContaining("- 1 dispute waits for a decision") })
    await yesterday(); await waiting.due(); const next = (await told()).filter((m) => m.shop === "market"); expect(next).toHaveLength(2); expect(next[1].words).toContain("- 1 dispute stands still"); expect(next[1].words).toContain("- 1 text of a buyer or a seller waits to be read"); expect(next[1].words).not.toContain("waits for a decision")
    // Where the platform judges, the store isn't told of it. And another store never hears of this one.
    await good(set({ judged_by: "platform" })); await good(mine("ama", "answer", { dispute: third.dispute, do: "say", words: "No" })); await yesterday(); await waiting.due(); const last = await told(); expect(last.at(-1)!.words + last.at(-2)!.words).toContain("- 2 disputes wait for a decision"); expect(last.filter((m) => m.shop === "market").at(-1)!.words).not.toContain("wait for a decision"); await good(set({ judged_by: "store" }))
    // An empty box ends it.
    const count = last.length; await good(set({ store_inbox: "", platform_inbox: "" })); await yesterday(); await waiting.due(); expect(await told()).toHaveLength(count); expect(last.every((m) => ["team@example.com", "boss@example.com"].includes(m.address))).toBe(true)
  } finally { for (const x of ["DASHBOARD_ORIGIN", "MAIL_SENDERS", "MAIL_PASSWORDS"]) delete process.env[x] }
})

it("tells a seller about a new order, its end, a return and a payout, once each, and nothing about the customer", async () => {
  const letters = async (about = "") => (await db.pool.query("select key, shop, address, subject, words, automatic, hours from messages.mails where key like $1 order by id", [`seller|${about}%`])).rows, on_ = (emails: boolean, person = boss) => store("settings", { person, emails })
  const early = await order({ delivered: false })
  expect((await on_(true)).body.error).toContain("no sender"); expect((await on_(true, efua)).status).toBe(403)
  Object.assign(process.env, { DASHBOARD_ORIGIN: "https://desk.example", MAIL_SENDERS: JSON.stringify({ market: { name: "The Market", address: "https://market.example/shop", host: "smtp.example.com", port: 465, from: "orders@example.com" } }), MAIL_PASSWORDS: "market=test-only" })
  try {
    // Off: nobody hears of anything, not even afterwards.
    await order({ delivered: false }); expect(await letters()).toEqual([]); await good(on_(true)); await db.as("parts", (tx) => events.say(tx, { name: "parts.changed" }, { part: early.a })); await work(); expect(await letters()).toEqual([])
    await good(mine("kofi", "save", { details: { lang: "fr" } })); expect((await mine("kofi", "save", { details: { lang: "de" } })).status).toBe(400)
    const o = await order({ delivered: false }), number = (await parts.part(o.a))!.number, [a, k, ...rest] = (await letters("order|")).toSorted((x, y) => x.address.localeCompare(y.address)); expect(rest).toEqual([])
    expect(a).toMatchObject({ key: `seller|order|${o.a}`, shop: "market", address: "ama@example.com", subject: `[Test] New order ${number}`, automatic: true, hours: 72 }); expect(a.words).toContain(`https://desk.example/business/${people.ama.place.id}/orders/${o.a}`); expect(a.words).toMatch(/Pieces: 2\nPrice of the goods: GHS\s100\.00/); expect(a.words).toContain("This is a test.")
    expect(k).toMatchObject({ address: "kofi@example.com", subject: `[Test] Nouvelle commande ${number}` }); expect(k.words).toMatch(/articles : 1\nPrix des articles : 50,00\sGHS/)
    // However often it is said, and by however many at once.
    for (let i = 0; i < 3; i++) await db.as("parts", (tx) => events.say(tx, { name: "parts.changed" }, { part: o.a })); await Promise.all([1, 2, 3].map(() => events.runOne())); await work(); expect(await letters("order|")).toHaveLength(2)
    const whom = (who: "ama" | "kofi") => ({ business: people[who].place.business, place: people[who].place.id })
    await parts.cancel(whom("kofi"), o.k, null); await work(); medusa.orders.get(o.id); await work()
    // Goods come back.
    const { parcel } = await parts.send(whom("ama"), o.a, null, { lines: [{ line: `a_${o.id}`, pieces: 2 }], carrier: null, tracking: null }); await work(); await parts.arrived(whom("ama"), parcel, null); await work()
    const { return: number_ } = await parts.askReturn(whom("ama"), o.a, "Customer", { lines: [{ line: `a_${o.id}`, pieces: 1 }], reason: "faulty", note: "Call me on 030" }); await work(); await work()
    const back = await letters("return|"); expect(back).toHaveLength(1); expect(back[0]).toMatchObject({ key: `seller|return|${number_}`, address: "ama@example.com" }); expect(back[0].subject).toContain("wants to send goods back")
    const cancelled = await letters("cancelled|"); expect(cancelled).toHaveLength(1); expect(cancelled[0]).toMatchObject({ key: `seller|cancelled|${o.k}`, subject: `[Test] La commande ${number} est annulée` })
    // Paid out. A missing setting loses nothing: the job waits.
    const paid = { payout: randomUUID(), place: people.ama.place.id, currency: "GHS", amount: 123456, test: false }, senders = process.env.MAIL_SENDERS; delete process.env.MAIL_SENDERS
    await db.as("ledger", (tx) => events.say(tx, payoutPaid, paid)); await work(); expect(await letters("payout|")).toEqual([]); process.env.MAIL_SENDERS = senders; await work()
    const [p, ...more] = await letters("payout|"); expect(more).toEqual([]); expect(p.subject).toMatch(/^You were paid GHS\s1,234\.56$/); expect(p.words).toContain(`/business/${people.ama.place.id}/money`)
    expect(JSON.stringify(await letters())).not.toMatch(/somebody@|030|Person/)
    // No address: written in the log, and nothing else stops.
    await db.pool.query("update sellers.applications set email = null where id = $1", [people.ama.app]); await order({ delivered: false }); expect(await letters("order|")).toHaveLength(3); await db.pool.query("update sellers.applications set email = 'ama@example.com' where id = $1", [people.ama.app])
    await good(on_(false)); await order({ delivered: false }); expect(await letters("order|")).toHaveLength(3)
  } finally { for (const x of ["DASHBOARD_ORIGIN", "MAIL_SENDERS", "MAIL_PASSWORDS"]) delete process.env[x] }
})

it("tells a seller of another account at once, whatever the store's setting, and the old address when the address changes", async () => {
  const place = people.ama.place, letters = async (what: string) => (await db.pool.query("select key, shop, address, subject, words, hours from messages.mails where key like $1 order by id", [`seller|${what}|%`])).rows, log = vi.spyOn(console, "error").mockImplementation(() => undefined)
  const asked = async (from: string) => { await db.as("receiving", (tx) => events.say(tx, changeAsked, { place: place.id, business: place.business, from })); await work() }
  try {
    // Without a sender nobody can be told. That stands in the log, and nothing waits to go out weeks later.
    await asked("2027-01-01T10:00:00.000Z"); expect(await letters("account")).toEqual([]); expect(log.mock.calls.flat().join()).toContain("seller_not_told")
    const sender = (name: string) => ({ name, address: "https://market.example/shop", host: "smtp.example.com", port: 465, from: "orders@example.com" })
    Object.assign(process.env, { DASHBOARD_ORIGIN: "https://desk.example", MAIL_SENDERS: JSON.stringify({ market: sender("The Market"), platform: sender("The platform") }), MAIL_PASSWORDS: "market=test-only platform=test-only" })
    await good(mine("ama", "save", { details: { lang: "fr" } })); for (let i = 0; i < 2; i++) await asked("2027-01-02T10:00:00.000Z")
    const [l, ...more] = await letters("account"); expect(more).toEqual([]); expect(l).toMatchObject({ shop: "platform", address: "ama@example.com", hours: 72 }); expect(l.subject).toContain("doit aller sur un autre compte"); expect(l.words).toContain("2 janvier 2027"); expect(l.words).toContain(`https://desk.example/business/${place.id}/account`)
    // The store's own account is told by the area that keeps it.
    const own = (await registry.place(place.id))!; await db.as("receiving", async (tx) => events.say(tx, changeAsked, { place: (await registry.store(own.store))!.own, business: own.host, from: "2027-01-03T10:00:00.000Z" })); await work(); expect(await letters("account")).toHaveLength(1)
    // A thief who changes the address first is seen at the old one. Another detail tells nobody.
    await good(mine("ama", "save", { details: { lang: null, phone: "+233200000099" } })); expect(await letters("address")).toEqual([])
    await good(mine("ama", "save", { details: { email: "thief@example.com" } })); const [old, ...rest] = await letters("address"); expect(rest).toEqual([]); expect(old).toMatchObject({ address: "ama@example.com", subject: "We write to another address from now on" }); expect(old.words).not.toContain("thief")
  } finally { log.mockRestore(); await mine("ama", "save", { details: { email: "ama@example.com" } }); for (const x of ["DASHBOARD_ORIGIN", "MAIL_SENDERS", "MAIL_PASSWORDS"]) delete process.env[x] }
})

it("says to a seller whether the store pays out later or Paystack divides each payment", async () => {
  expect(await good(mine("kofi", "one"))).toMatchObject({ later: false }); const { store } = (await registry.place(people.kofi.place.id))!, ledger = on.app.get(Ledger, { strict: false })
  await ledger.setRules(store, rulesShape.parse({ way: "later" }), "test"); expect(await good(mine("kofi", "one"))).toMatchObject({ later: true })
})
