// Where a business's money goes, and what a thief or a slip of the finger can't do.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { type BusinessId, Database, Events, type PlaceId, Rounds } from "../src/platform/index.js"
import { accountChanged, ReceivingAccounts } from "../src/receiving/index.js"
import { sameName } from "../src/receiving/names.js"
import { Registry } from "../src/registry/index.js"
import { PAYSTACK_KEY, pretendPaystack } from "./paystack.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, pay: Awaited<ReturnType<typeof pretendPaystack>>, db: Database, registry: Registry, accounts: ReceivingAccounts, heard: string[] = []
beforeAll(async () => {
  pay = await pretendPaystack(); on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); accounts = on.app.get(ReceivingAccounts)
  Object.assign(process.env, { RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: pay.url })
  on.app.get(Events).on(accountChanged, "receiving", "test", async (_, { place }) => { heard.push(place) })
})
beforeEach(() => { heard = []; pay.state.away = false; pay.state.refuses = false })
afterAll(async () => { for (const k of ["RECEIVING_KEY", "RECEIVING_URL", "RECEIVING_LIVE"]) delete process.env[k]; await on.stop(); await pay.stop() })

const by = "person-1", NUMBER = "0123456047123"
const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/receiving/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
let n = 0
async function trader(name = "Ama Clay Works", legalName: string | null = null) {
  const b = await registry.makeBusiness({ name, legalName, country: "GH", by }), s = await registry.makeStore({ business: b.id, key: `shop-${++n}`, name, by })
  return { business: b.id, store: s.id, place: s.own }
}
const add = (business: BusinessId, account = NUMBER, nameThere = "AMA CLAY WORKS LTD") => { pay.state.names.set(account, nameThere); return ask("add", { business, by, currency: "GHS", bank: "230100", account, nameThere }) }
const events = async () => { const e = on.app.get(Events); while (await e.runOne()); return heard }
/** As if so many days had gone by. */
const later = (place: PlaceId, days: number) => db.pool.query("update receiving.choices set counts_from = counts_from - make_interval(days => $2) where place = $1", [place, days])
const round = async () => { await db.pool.query("delete from platform.rounds"); await on.app.get(Rounds).due("receiving") }

it("answers only the dashboard", async () => {
  for (const what of ["banks", "look", "add", "list", "choose", "take-back", "main", "status", "waiting"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
})

it("shows the name on an account, adds it, and never keeps, logs or repeats the number", async () => {
  const said: string[] = [], log = vi.spyOn(console, "error").mockImplementation((x) => { said.push(String(x)) })
  const { business, place } = await trader()
  expect((await ask("banks", { currency: "GHS" })).body.banks).toEqual([{ code: "230100", name: "Hill Bank", way: "bank" }, { code: "MTN", name: "Yellow Money", way: "mobile_money" }])
  expect(await ask("look", { business, currency: "GHS", bank: "230100", account: "0999 999 999" })).toEqual({ status: 400, body: { error: expect.stringContaining("isn't known") } })
  pay.state.names.set(NUMBER, "AMA CLAY WORKS LTD")
  expect((await ask("look", { business, currency: "GHS", bank: "230100", account: "0123 4560-47123" })).body).toEqual({ nameThere: "AMA CLAY WORKS LTD", bank: "Hill Bank", way: "bank", same: true })
  // The bank gives another name by now than the one the person said yes to.
  expect((await ask("add", { business, by, currency: "GHS", bank: "230100", account: NUMBER, nameThere: "Somebody Else" })).status).toBe(409); expect(pay.state.made).toEqual([])
  const { status, body } = await add(business)
  expect(status).toBe(200); expect(body).toEqual({ id: expect.stringMatching(/^rcv_/), business, service: "paystack", way: "bank", bank: "Hill Bank", last: "7123", nameThere: "AMA CLAY WORKS LTD", currency: "GHS", test: true, status: "usable", madeAt: expect.any(String) })
  expect(pay.state.made).toEqual([{ business_name: "Ama Clay Works", settlement_bank: "230100", account_number: NUMBER, percentage_charge: 0, metadata: JSON.stringify({ core_business: business }) }])
  // A business may choose it at once, and money goes there from then on.
  expect(await accounts.accountFor(place)).toEqual({ why: "none" })
  expect((await ask("choose", { business, place, account: body.id, by })).body.waits).toBe(false); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toEqual({ id: body.id, business, code: "ACCT_made1", number: "1001", currency: "GHS", test: true, since: expect.any(Date) })
  pay.state.away = true; expect((await add(business, "0555555555")).status).toBe(503); pay.state.away = false; pay.state.refuses = true; expect((await add(business, "0555555555")).status).toBe(400)
  log.mockRestore()
  const kept = JSON.stringify([(await db.pool.query("select * from receiving.accounts")).rows, (await db.pool.query("select * from receiving.history")).rows, (await db.pool.query("select * from platform.jobs")).rows, said])
  expect(kept).not.toContain(NUMBER); expect(kept).not.toContain("0555555555"); expect(kept).not.toContain("0999999999")
})

it("lets a change wait, tells it only when it counts, and lets it be taken back", async () => {
  const { business, place } = await trader(), first = (await add(business)).body.id, second = (await add(business, "0244000111")).body.id
  await ask("choose", { business, place, account: first, by }); await events(); heard = []
  const asked = await ask("choose", { business, place, account: second, by: "thief" })
  expect(asked.body.waits).toBe(true); expect(Date.parse(asked.body.countsFrom) - Date.now()).toBeGreaterThan(2.9 * 86_400_000)
  await round(); expect(await events()).toEqual([]); expect(await accounts.accountFor(place)).toMatchObject({ id: first })
  // No second one beside it, and not the first again to hide it.
  expect((await ask("choose", { business, place, account: first, by })).status).toBe(409)
  expect((await ask("list", { business })).body.choices.map((c: { account: string; counts: boolean }) => [c.account, c.counts])).toEqual([[second, false], [first, true]])
  expect((await ask("take-back", { business, place, by })).status).toBe(200); expect((await ask("take-back", { business, place, by })).status).toBe(409)
  await ask("choose", { business, place, account: second, by }); const before = new Date()
  await later(place, 3); await round(); await round(); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toMatchObject({ id: second })
  // What was true then: a payout that is under way asks for its own moment.
  expect(await accounts.accountFor(place, new Date(before.getTime() - 86_400_000))).toMatchObject({ id: first })
})

it("holds an account under another name until the platform looked, and stops one at once", async () => {
  const { business, place } = await trader("Kofi Paints"), { body } = await add(business, NUMBER, "YAW STRANGER")
  expect(body.status).toBe("look"); expect((await ask("waiting", {})).body.accounts.map((a: { id: string }) => a.id)).toEqual([body.id])
  await ask("choose", { business, place, account: body.id, by }); await events(); expect(await accounts.accountFor(place)).toEqual({ why: "look" }); heard = []
  expect((await ask("status", { business, account: body.id, status: "usable", by: "platform-1" })).body.status).toBe("usable"); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toMatchObject({ id: body.id }); heard = []
  await ask("status", { business, account: body.id, status: "stopped", by: "platform-1" }); expect(await events()).toEqual([place]); expect(await accounts.accountFor(place)).toEqual({ why: "stopped" })
})

it("keeps businesses apart, and lets nobody try numbers for names", async () => {
  const mine = await trader(), other = await trader("Efua Books"), theirs = (await add(other.business, "0244999888", "EFUA BOOKS")).body.id
  expect((await ask("choose", { business: mine.business, place: mine.place, account: theirs, by })).status).toBe(404)
  expect((await ask("choose", { business: mine.business, place: other.place, account: theirs, by })).status).toBe(404)
  expect((await ask("status", { business: mine.business, account: theirs, status: "stopped", by })).status).toBe(404)
  expect((await ask("list", { business: mine.business })).body).toEqual({ accounts: [], choices: [], history: [] })
  expect(await db.within({ business: mine.business }, "receiving", (tx) => tx.query("select id from receiving.accounts"))).toEqual([])
  await expect(db.within({ business: mine.business }, "receiving", (tx) => tx.query("insert into receiving.choices (business, place, account, counts_from, asked_by) values ($1, $2, $3, now(), 'x')", [other.business, other.place, theirs]))).rejects.toThrow(/row-level security/)
  const tried = await Promise.all(Array.from({ length: 14 }, (_, i) => ask("look", { business: mine.business, currency: "GHS", bank: "MTN", account: `02440000${10 + i}` })))
  expect(tried.filter((t) => t.status === 429)).toHaveLength(4)
  await registry.changeBusiness(mine.business, { status: "suspended", by }); expect((await add(mine.business)).status).toBe(409)
})

it("gives our own companies the platform's account once, and does nothing without a key or with a real one by mistake", async () => {
  const { business, place } = await trader(), one = await ask("main", { business, currency: "GHS", by }), again = await ask("main", { business, currency: "GHS", by })
  expect(again.body.id).toBe(one.body.id); await ask("choose", { business, place, account: one.body.id, by }); expect(await accounts.accountFor(place)).toMatchObject({ code: "main", number: null })
  for (const key of ["", "pk_test_x", "sk_live_real"]) { process.env.RECEIVING_KEY = key; expect((await add(business)).status, key).toBe(503) }
  process.env.RECEIVING_KEY = PAYSTACK_KEY
})

it("knows a name again only when it is sure", () => {
  for (const [a, b] of [["AMA CLAY WORKS LTD", "Ama Clay Works"], ["Mensah Kofi", "Kofi Mensah"], ["KOFI A. MENSAH", "Kofi Mensah"], ["Zuri Ltd", "Zuri Enterprise"], ["Adjoá Séna", "Adjoa Sena"]]) expect(sameName(a!, [null, b!]), `${a} / ${b}`).toBe(true)
  for (const [a, b] of [["Kofi Mensah", "Kofi Paints"], ["Kofi", "Kofi Paints"], ["Ghana Enterprise", "Ghana Ltd"], ["", ""], ["Ltd", "Ama"]]) expect(sameName(a!, [b!]), `${a} / ${b}`).toBe(false)
})

it("tells every owner by email when a change is asked for, once, and only then", async () => {
  const mails = async () => (await db.pool.query("select key, shop, address, subject, words from messages.mails where shop = 'platform' order by id")).rows, said = vi.spyOn(console, "error").mockImplementation(() => {})
  const { business, place } = await trader(), one = (await add(business)).body.id, two = (await add(business, "0123456041111")).body.id, tell = { shop: "Ama's Clay", key: "ama-clay", emails: ["Ama@clay.test", "ama@clay.test", "kofi@clay.test"] }
  try {
    process.env.MAIL_SENDERS = JSON.stringify({ platform: { name: "The platform", address: "https://dashboard.test/", host: "localhost", port: 1, from: "help@platform.test" } }); process.env.MAIL_PASSWORDS = "platform=test-only"
    // The first account changes nothing that was agreed.
    expect((await ask("choose", { business, by, place, account: one, tell })).body.waits).toBe(false); expect(await mails()).toEqual([])
    const { body } = await ask("choose", { business, by, place, account: two, tell }), found = await mails(); expect(body.waits).toBe(true); expect(found.map((m) => m.address)).toEqual(["ama@clay.test", "kofi@clay.test"])
    expect(found[0].subject).toContain("Ama's Clay"); expect(found[0].words).toContain("ends in 1111"); expect(found[0].words).toContain("https://dashboard.test/admin/money?shop=ama-clay"); expect(JSON.stringify(found)).not.toContain("0123456041111")
    // A refused one tells nobody.
    expect((await ask("choose", { business, by, place, account: two, tell })).status).toBe(409); expect(await mails()).toHaveLength(2)
    // Without a sender the change goes on, nothing is kept to go out later, and the log says so.
    delete process.env.MAIL_SENDERS; await ask("take-back", { business, by, place }); expect((await ask("choose", { business, by, place, account: two, tell })).body.waits).toBe(true); expect(await mails()).toHaveLength(2); expect(said.mock.calls.flat().join()).toContain("account_change_not_told")
  } finally { delete process.env.MAIL_SENDERS; delete process.env.MAIL_PASSWORDS; said.mockRestore() }
})
