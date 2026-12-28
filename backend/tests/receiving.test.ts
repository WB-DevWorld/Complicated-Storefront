// Where a business's money goes, and what a thief or a slip of the finger can't do.
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Database, Events, type PlaceId, Rounds } from "../src/platform/index.js"
import { accountChanged, ReceivingAccounts } from "../src/receiving/index.js"
import { sameName } from "../src/receiving/names.js"
import { Registry } from "../src/registry/index.js"
import { PAYSTACK_KEY, pretendPaystack } from "./paystack.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, pay: Awaited<ReturnType<typeof pretendPaystack>>, db: Database, registry: Registry, accounts: ReceivingAccounts, heard: string[] = []
beforeAll(async () => {
  pay = await pretendPaystack(); on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); accounts = on.app.get(ReceivingAccounts)
  Object.assign(process.env, { OWNER_PERSON_ID: boss, RECEIVING_KEY: PAYSTACK_KEY, RECEIVING_URL: pay.url })
  on.app.get(Events).on(accountChanged, "receiving", "test", async (_, { place }) => { heard.push(place) })
})
beforeEach(() => { heard = []; pay.state.away = false; pay.state.refuses = false })
afterAll(async () => { for (const k of ["OWNER_PERSON_ID", "RECEIVING_KEY", "RECEIVING_URL", "RECEIVING_LIVE"]) delete process.env[k]; await on.stop(); await pay.stop() })

const by = "test", boss = "00000000-0000-4000-8000-000000000001", NUMBER = "0123456047123"
const post = (what: string, body: object, key = BACKEND_KEY, person = boss, proven = new Date().toISOString()) => fetch(`${on.address}/receiving/${what}`, { method: "POST", headers: { "x-person": person, ...(proven ? { "x-person-proven-at": proven } : {}), authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
let n = 0
async function trader(name = "Ama Clay Works", legalName: string | null = null) {
  const b = await registry.makeBusiness({ name, legalName, country: "GH", by }), s = await registry.makeStore({ business: b.id, key: `shop-${++n}`, name, by })
  return { business: b.id, store: s.id, place: s.own }
}
const add = (place: PlaceId, account = NUMBER, nameThere = "AMA CLAY WORKS LTD") => { pay.state.names.set(account, nameThere); return ask("add", { place, currency: "GHS", bank: "230100", account, nameThere }) }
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
  expect(await ask("look", { place, currency: "GHS", bank: "230100", account: "0999 999 999" })).toEqual({ status: 400, body: { error: expect.stringContaining("isn't known") } })
  pay.state.names.set(NUMBER, "AMA CLAY WORKS LTD")
  expect((await ask("look", { place, currency: "GHS", bank: "230100", account: "0123 4560-47123" })).body).toEqual({ nameThere: "AMA CLAY WORKS LTD", bank: "Hill Bank", way: "bank", same: true })
  // The bank gives another name by now than the one the person said yes to.
  expect((await ask("add", { place, currency: "GHS", bank: "230100", account: NUMBER, nameThere: "Somebody Else" })).status).toBe(409); expect(pay.state.made).toEqual([])
  const { status, body } = await add(place)
  expect(status).toBe(200); expect(body).toEqual({ id: expect.stringMatching(/^rcv_/), business, service: "paystack", way: "bank", bank: "Hill Bank", last: "7123", nameThere: "AMA CLAY WORKS LTD", currency: "GHS", test: true, status: "usable", madeAt: expect.any(String) })
  expect(pay.state.made).toEqual([{ business_name: "Ama Clay Works", settlement_bank: "230100", account_number: NUMBER, percentage_charge: 0, metadata: JSON.stringify({ core_business: business }) }])
  // A business may choose it at once, and money goes there from then on.
  expect(await accounts.accountFor(place)).toEqual({ why: "none" })
  expect((await ask("choose", { place, account: body.id })).body.waits).toBe(false); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toEqual({ id: body.id, business, code: "ACCT_made1", number: "1001", currency: "GHS", test: true, since: expect.any(Date) })
  pay.state.away = true; expect((await add(place, "0555555555")).status).toBe(503); pay.state.away = false; pay.state.refuses = true; expect((await add(place, "0555555555")).status).toBe(400)
  log.mockRestore()
  const kept = JSON.stringify([(await db.pool.query("select * from receiving.accounts")).rows, (await db.pool.query("select * from receiving.history")).rows, (await db.pool.query("select * from platform.jobs")).rows, said])
  expect(kept).not.toContain(NUMBER); expect(kept).not.toContain("0555555555"); expect(kept).not.toContain("0999999999")
})

it("lets a change wait, tells it only when it counts, and lets it be taken back", async () => {
  const { business, place } = await trader(), first = (await add(place)).body.id, second = (await add(place, "0244000111")).body.id
  await ask("choose", { place, account: first }); await events(); heard = []
  const asked = await ask("choose", { place, account: second })
  expect(asked.body.waits).toBe(true); expect(Date.parse(asked.body.countsFrom) - Date.now()).toBeGreaterThan(2.9 * 86_400_000)
  await round(); expect(await events()).toEqual([]); expect(await accounts.accountFor(place)).toMatchObject({ id: first })
  // No second one beside it, and not the first again to hide it.
  expect((await ask("choose", { place, account: first })).status).toBe(409)
  expect((await ask("list", { place })).body.choices.map((c: { account: string; counts: boolean }) => [c.account, c.counts])).toEqual([[second, false], [first, true]])
  expect((await ask("take-back", { place })).status).toBe(200); expect((await ask("take-back", { place })).status).toBe(409)
  await ask("choose", { place, account: second }); const before = new Date()
  await later(place, 3); await round(); await round(); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toMatchObject({ id: second })
  // What was true then: a payout that is under way asks for its own moment.
  expect(await accounts.accountFor(place, new Date(before.getTime() - 86_400_000))).toMatchObject({ id: first })
})

it("holds an account under another name until the platform looked, and stops one at once", async () => {
  const { business, place } = await trader("Kofi Paints"), { body } = await add(place, NUMBER, "YAW STRANGER")
  expect(body.status).toBe("look"); expect((await ask("waiting", {})).body.accounts.map((a: { id: string }) => a.id)).toEqual([body.id])
  await ask("choose", { place, account: body.id }); await events(); expect(await accounts.accountFor(place)).toEqual({ why: "look" }); heard = []
  expect((await ask("status", { business, account: body.id, status: "usable" })).body.status).toBe("usable"); expect(await events()).toEqual([place])
  expect(await accounts.accountFor(place)).toMatchObject({ id: body.id }); heard = []
  await ask("status", { business, account: body.id, status: "stopped" }); expect(await events()).toEqual([place]); expect(await accounts.accountFor(place)).toEqual({ why: "stopped" })
})

it("keeps businesses apart, and lets nobody try numbers for names", async () => {
  const mine = await trader(), other = await trader("Efua Books"), theirs = (await add(other.place, "0244999888", "EFUA BOOKS")).body.id
  expect((await ask("choose", { place: mine.place, account: theirs })).status).toBe(404)
  // The platform's owner reaches both places, and still can't mix them. Who else may ask at a place: tests/own-store.test.ts.
  const ours = (await add(mine.place)).body.id; expect((await ask("choose", { place: other.place, account: ours })).status).toBe(404)
  expect((await ask("status", { business: mine.business, account: theirs, status: "stopped" })).status).toBe(404)
  expect((await ask("list", { place: mine.place })).body).toMatchObject({ accounts: [{ id: ours }], choices: [] })
  expect(await db.within({ business: mine.business }, "receiving", (tx) => tx.query("select id from receiving.accounts"))).toEqual([{ id: ours }])
  await expect(db.within({ business: mine.business }, "receiving", (tx) => tx.query("insert into receiving.choices (business, place, account, counts_from, asked_by) values ($1, $2, $3, now(), 'x')", [other.business, other.place, theirs]))).rejects.toThrow(/row-level security/)
  const tried = await Promise.all(Array.from({ length: 14 }, (_, i) => ask("look", { place: mine.place, currency: "GHS", bank: "MTN", account: `02440000${10 + i}` })))
  expect(tried.filter((t) => t.status === 429)).toHaveLength(5)
  await registry.changeBusiness(mine.business, { status: "suspended", by }); expect((await add(mine.place)).status).toBe(409)
})

it("gives our own companies the platform's account once, and does nothing without a key or with a real one by mistake", async () => {
  const { business, place } = await trader(), one = await ask("main", { business, currency: "GHS" }), again = await ask("main", { business, currency: "GHS" })
  expect(again.body.id).toBe(one.body.id); await ask("choose", { place, account: one.body.id }); expect(await accounts.accountFor(place)).toMatchObject({ code: "main", number: null })
  for (const key of ["", "pk_test_x", "sk_live_real"]) { process.env.RECEIVING_KEY = key; expect((await add(place)).status, key).toBe(503) }
  process.env.RECEIVING_KEY = PAYSTACK_KEY
})

it("knows a name again only when it is sure", () => {
  for (const [a, b] of [["AMA CLAY WORKS LTD", "Ama Clay Works"], ["Mensah Kofi", "Kofi Mensah"], ["KOFI A. MENSAH", "Kofi Mensah"], ["Zuri Ltd", "Zuri Enterprise"], ["Adjoá Séna", "Adjoa Sena"]]) expect(sameName(a!, [null, b!]), `${a} / ${b}`).toBe(true)
  for (const [a, b] of [["Kofi Mensah", "Kofi Paints"], ["Kofi", "Kofi Paints"], ["Ghana Enterprise", "Ghana Ltd"], ["", ""], ["Ltd", "Ama"]]) expect(sameName(a!, [b!]), `${a} / ${b}`).toBe(false)
})

it("asks for a fresh password before an account is added or chosen, and never before a change is taken back", async () => {
  const { place } = await trader(), first = (await add(place)).body.id, second = (await add(place, "0244000222")).body.id, ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString(); await ask("choose", { place, account: first })
  const as = async (proven: string, what: string, body: object) => { const a = await post(what, body, undefined, undefined, proven); return { status: a.status, text: await a.text() } }, made = pay.state.made.length
  for (const proven of ["", ago(16), ago(60 * 24)]) for (const [what, body] of [["choose", { place, account: second }], ["add", { place, currency: "GHS", bank: "230100", account: NUMBER, nameThere: "AMA CLAY WORKS LTD" }]] as const) { const a = await as(proven, what, body); expect(a.status, `${what} ${proven}`).toBe(409); expect(a.text).toContain("Confirm first that it is you") }
  expect(pay.state.made).toHaveLength(made); expect((await as("", "list", { place })).status).toBe(200)
  expect((await as(ago(14), "choose", { place, account: second })).status).toBe(200); expect((await as("", "take-back", { place })).status).toBe(200)
})

it("tells every owner by email when a change is asked for, once, and only then", async () => {
  const mails = async () => (await db.pool.query("select key, shop, address, subject, words from messages.mails where shop = 'platform' order by id")).rows, said = vi.spyOn(console, "error").mockImplementation(() => {})
  const { business, place } = await trader(), one = (await add(place)).body.id, two = (await add(place, "0123456041111")).body.id, tell = { shop: "Ama's Clay", key: "ama-clay", emails: ["Ama@clay.test", "ama@clay.test", "kofi@clay.test"] }
  try {
    process.env.MAIL_SENDERS = JSON.stringify({ platform: { name: "The platform", address: "https://dashboard.test/", host: "localhost", port: 1, from: "help@platform.test" } }); process.env.MAIL_PASSWORDS = "platform=test-only"
    // The first account changes nothing that was agreed.
    expect((await ask("choose", { place, account: one, tell })).body.waits).toBe(false); expect(await mails()).toEqual([])
    const { body } = await ask("choose", { place, account: two, tell }), found = await mails(); expect(body.waits).toBe(true); expect(found.map((m) => m.address)).toEqual(["ama@clay.test", "kofi@clay.test"])
    expect(found[0].subject).toContain("Ama's Clay"); expect(found[0].words).toContain("ends in 1111"); expect(found[0].words).toContain("https://dashboard.test/admin/money?shop=ama-clay"); expect(JSON.stringify(found)).not.toContain("0123456041111")
    // A refused one tells nobody.
    expect((await ask("choose", { place, account: two, tell })).status).toBe(409); expect(await mails()).toHaveLength(2)
    // Without a sender the change goes on, nothing is kept to go out later, and the log says so.
    delete process.env.MAIL_SENDERS; await ask("take-back", { place }); expect((await ask("choose", { place, account: two, tell })).body.waits).toBe(true); expect(await mails()).toHaveLength(2); expect(said.mock.calls.flat().join()).toContain("account_change_not_told")
  } finally { delete process.env.MAIL_SENDERS; delete process.env.MAIL_PASSWORDS; said.mockRestore() }
})
