// Every email once. The mail service is a pretend one, and the letter is compared with the shop's own.
import { execFile, spawn } from "node:child_process"
import { createDecipheriv, createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import type { AddressInfo } from "node:net"
import tls from "node:tls"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { LATE_HOURS, Sending } from "../src/messages/sending.js"
import { mails } from "../src/messages/index.js"
import { post } from "../src/messages/post.js"
import { sendersNow } from "../src/messages/senders.js"
import { Database, Rounds } from "../src/platform/index.js"
import { answerLetter, Answers } from "../src/service/answers.js"
import { BACKEND_KEY, startBackend } from "./start.js"

// The shop's letter doesn't need to know what is in stock.
vi.mock("@/lib/back", () => ({ backIn: () => [] }))

const other = (path: string) => import(new URL(path, import.meta.url).href) as Promise<Record<string, any>>
const PASSWORDS = { north: "test-only-north", south: "test-only-south" }, SESSION = "test-only-session", LINK_KEY = createHash("sha256").update(`typed|${SESSION}`).digest("hex")
type Box = { server: tls.Server; ca: string; state: { how: string; mails: { to: string[]; from: string; raw: string }[]; tries: number } }
type Name = keyof typeof PASSWORDS
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, sending: Sending, answers: Answers, logged: string[]
const box = {} as Record<Name, Box>
const settings = (...shops: Name[]) => { process.env.MAIL_SENDERS = JSON.stringify(Object.fromEntries(shops.map((s) => [s, senders()[s]]))); process.env.MAIL_PASSWORDS = shops.map((s) => `${s}=${PASSWORDS[s]}`).join(" "); process.env.HELP_LINK_KEY = LINK_KEY }
const at = (s: Name) => ({ host: "localhost", port: (box[s].server.address() as AddressInfo).port, from: `help@${s}.test` })
const senders = () => ({ north: { name: "North & Söhne", address: "https://company.test/shop", ...at("north"), answerTo: "desk@north.test" }, south: { name: "South", address: "https://south.test", ...at("south") } })

beforeAll(async () => {
  const { mailbox } = await other("../../tests/web/mail.mjs")
  for (const s of ["north", "south"] as const) box[s] = mailbox(0, `help@${s}.test`, PASSWORDS[s])
  tls.setDefaultCACertificates([...tls.getCACertificates("default"), ...Object.values(box).map((b) => readFileSync(b.ca, "utf8"))])
  on = await startBackend(); db = on.app.get(Database); sending = on.app.get(Sending); answers = on.app.get(Answers)
})
afterAll(async () => { for (const b of Object.values(box)) b.server.close(); for (const x of ["MAIL_SENDERS", "MAIL_PASSWORDS", "HELP_LINK_KEY"]) delete process.env[x]; await on.stop() })
beforeEach(() => {
  settings("north", "south"); logged = []
  for (const b of Object.values(box)) Object.assign(b.state, { how: "take", mails: [], tries: 0 })
  for (const to of ["log", "error"] as const) vi.spyOn(console, to).mockImplementation((...x) => void logged.push(x.join(" ")))
})

const ask = async (what: string, body: object) => { const a = await fetch(`${on.address}/service/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const kofi = { id: 7, name: "Kofi Helper" }
let n = 0
/** A customer asks and staff answer. */
async function answered(shop: Name = "north", words = "It weighs four kilos.") {
  const who = `customer${++n}`, { talk: { ref } } = (await ask("ask", { do: "new", shop, same: createHash("sha256").update(who).digest("base64url"), kind: "question", topic: "product", name: "Ama Secret", email: `${who}@example.test`, words: "Is it heavy?", lang: n % 2 ? "en" : "fr", country: "gh" })).body
  const act = (body: object) => ask("requests/act", { shop, ref, person: kofi, body }), one = async () => (await ask("requests/one", { shop, ref })).body.request.list.at(-1) as { id: number; mail: string }
  expect((await act({ do: "answer", words, seen: (await one()).id })).status).toBe(200)
  return { ref, to: `${who}@example.test`, act, one, message: (await one()).id }
}
const offered = async (shop: Name = "north") => (await ask("mails", { shops: [shop] })).body.mails.map((m: { message: number }) => m.message) as number[]
const send = async () => { while (await sending.next()); }
const row = async (shop: Name, message: number) => (await db.pool.query("select * from messages.mails where key = $1", [`answer|${shop}|${message}`])).rows[0]
const late = (message: number) => db.pool.query("update messages.mails set began_at = now() - interval '11 minutes' where key like $1", [`%|${message}`])

it("sends an answer once, though six workers look and the message is handed over again", async () => {
  const x = await answered()
  expect((await x.one()).mail).toBe("waiting"); expect(await offered()).toEqual([])
  await Promise.all(Array.from({ length: 6 }, () => answers.handOver())); expect((await x.one()).mail).toBe("waiting")
  await Promise.all(Array.from({ length: 6 }, () => sending.next())); await answers.handOver(); await send()
  expect(box.north.state.mails.map((m) => m.to)).toEqual([[x.to]]); expect((await x.one()).mail).toBe("sent")
  // The shop's server that comes late hears no, and so does whoever presses "again".
  expect((await ask("ask", { do: "take", shop: "north", message: x.message })).body.yes).toBe(false); expect((await x.act({ do: "again", message: x.message })).status).toBe(409)
  await db.as("service", (tx) => mails.add(tx, { key: `answer|north|${x.message}`, shop: "north", address: x.to, subject: "x", words: "x" })); await send(); expect(box.north.state.mails).toHaveLength(1)
})

it("sends exactly what the shop's server would, from each shop's own address, with a link that only the shop opens", async () => {
  Object.assign(process.env, { SESSION_SECRET: SESSION, SHOP_MAIL: PASSWORDS.north })
  const shops = await other("../../src/lib/requests.ts"), theirs = await other("../../src/order-email/post.ts"), all = senders()
  const linkIn = (x: string) => /\/help\/talk\/([\w-]+)/.exec(x)![1]!
  for (const lang of ["en", "fr"]) for (const name of ["north", "south"] as const) {
    process.env.SHOP_MAIL = PASSWORDS[name]
    const s: { name: string; address: string; host: string; port: number; from: string; answerTo?: string } = all[name], m = { message: 1, shop: name, ref: "ABCD2345", to: "ama@example.test", name: "Ama Élan", lang, country: "gh", words: "Line one.\n.\n$& $1 “quoted” " + "long ".repeat(40) }
    const shop = { id: name, name: s.name, publicOrigin: new URL(s.address).origin, publicPath: new URL(s.address).pathname.replace(/\/$/, ""), brand: { email: s.answerTo ?? null }, keys: {} }
    const a = shops.answerLetter(shop, m), b = answerLetter(sendersNow().get(name)!, m, Buffer.from(LINK_KEY, "hex"))
    // The link is locked with chance in it, so both are opened, by the shop.
    expect(shops.openTalk(shop, linkIn(b.words))).toBe(m.ref); expect(shops.openTalk({ ...shop, id: "another" }, linkIn(b.words))).toBeNull()
    expect({ subject: b.subject, text: b.words.replace(linkIn(b.words), "LINK") }).toEqual({ subject: a.subject, text: a.text.replace(linkIn(a.text), "LINK") })
    // The same letter through both ways to the mail service, as it arrives there.
    const letter = { subject: a.subject, text: a.text }, key = `answer|${name}|1`
    await theirs.post(shop, { host: s.host, port: s.port, from: s.from, passwordEnv: "SHOP_MAIL" }, key, m.to, letter, { person: true }); await post(sendersNow().get(name)!, key, m.to, letter)
    const [one, two] = box[name].state.mails.splice(0).map((x) => ({ ...x, raw: x.raw.replace(/^Date: .*$/m, "") })); expect(two).toEqual(one); expect(one!.from).toBe(s.from)
    expect(/^Reply-To: (.*?)\r?$/mi.exec(one!.raw)?.[1]).toBe(s.answerTo)
  }
  const { notSent } = await import("../src/messages/post.js")
  for (const fault of [{ responseCode: 550 }, { code: "EAUTH" }, { code: "ECONNREFUSED" }, { code: "ETIMEDOUT", timeoutType: "GREETING_TIMEOUT" }, { code: "ETIMEDOUT" }, { code: "ESOCKET" }, {}]) expect(notSent(fault)).toBe(theirs.notSent(fault))
})

it("keeps two shops apart: each email goes through its own shop's sender, and one that is broken doesn't stop the other", async () => {
  const [a, b] = [await answered("north"), await answered("south")]; box.north.state.how = "refuse"
  await answers.handOver(); await send()
  expect(box.south.state.mails.map((m) => [m.from, ...m.to])).toEqual([["help@south.test", b.to]]); expect(box.north.state.mails).toEqual([])
  expect([(await a.one()).mail, (await b.one()).mail]).toEqual(["failed", "sent"])
})

it("tells staff that the mail service said no, and sends it again when they ask, once however often they press", async () => {
  box.north.state.how = "refuse"; const x = await answered(); await answers.handOver(); await send(); await answers.handOver(); await send()
  expect((await x.one()).mail).toBe("failed"); expect(box.north.state.tries).toBe(1); expect((await row("north", x.message)).problem).toBe("EENVELOPE 550")
  box.north.state.how = "take"
  expect((await Promise.all([1, 2, 3].map(() => x.act({ do: "again", message: x.message })))).map((r) => r.status).sort()).toEqual([200, 409, 409])
  expect((await x.one()).mail).toBe("waiting"); await answers.handOver(); await send()
  expect(box.north.state.mails).toHaveLength(1); expect((await x.one()).mail).toBe("sent")
})

it("never repeats by itself what got no answer: staff hear after ten minutes that nobody knows", async () => {
  for (const how of ["cut", "silent"]) {
    box.north.state.how = how; box.north.state.mails = []; const x = await answered(); await answers.handOver(); await send()
    expect((await x.one()).mail, how).toBe("sending"); expect((await x.act({ do: "again", message: x.message })).status).toBe(409)
    await late(x.message); await answers.handOver(); await send(); expect((await x.one()).mail).toBe("unsure"); expect(box.north.state.mails).toHaveLength(1)
    box.north.state.how = "take"; expect((await x.act({ do: "again", message: x.message })).status).toBe(200); await answers.handOver(); await send(); expect(box.north.state.mails).toHaveLength(2); expect((await x.one()).mail).toBe("sent")
  }
})

it("a worker that is killed in the middle leaves “nobody knows”, and the next workers don't send it again", async () => {
  const folder = fileURLToPath(new URL("..", import.meta.url)); await promisify(execFile)("pnpm", ["build"], { cwd: folder })
  const worker = () => { const p = spawn("node", ["dist/worker.js"], { cwd: folder, env: { ...process.env, NODE_EXTRA_CA_CERTS: box.north.ca } }); let said = ""; for (const from of [p.stdout, p.stderr]) from.on("data", (x) => (said += x)); return { p, said: () => said, over: new Promise((done) => p.once("exit", done)) } }
  box.north.state.how = "silent"; const x = await answered(), first = worker()
  await vi.waitFor(() => expect(box.north.state.mails).toHaveLength(1), 15_000); first.p.kill("SIGKILL"); await first.over
  box.north.state.how = "take"; const y = await answered(), next = [worker(), worker()]
  await vi.waitFor(async () => expect((await y.one()).mail).toBe("sent"), 15_000)
  await late(x.message); await new Promise((r) => setTimeout(r, 3000)); for (const w of next) { w.p.kill(); await w.over; expect(w.said()).not.toMatch(/Secret|example\.test|kilos/) }
  expect((await x.one()).mail).toBe("unsure"); expect(box.north.state.mails.map((m) => m.to[0])).toEqual([x.to, y.to])
}, 60_000)

it("an answer of ours that got lost on the way is given again to the same server, and to no other", async () => {
  delete process.env.MAIL_SENDERS; const x = await answered(), print = (w: string) => createHash("sha256").update(w).digest("base64url"), by = print(`try ${x.ref}`), other = print(`other ${x.ref}`), say = async (what: object) => (await ask("ask", { shop: "north", message: x.message, ...what })).body.yes as boolean
  const lost = async () => (await ask("requests/pulse", { shop: "north", hours: null })).body.lost.includes(x.ref) as boolean
  expect([await say({ do: "take", by }), await say({ do: "take", by }), await say({ do: "take", by: other }), await say({ do: "take" })]).toEqual([true, true, false, false]); expect(await lost()).toBe(false)
  await db.pool.query("update service.request_messages set updated_at = now() - interval '11 minutes' where id = $1", [x.message]); expect((await x.one()).mail).toBe("unsure"); expect(await lost()).toBe(true)
  // Staff send it again, and only then the news comes that it did arrive.
  expect((await x.act({ do: "again", message: x.message })).status).toBe(200); expect(await say({ do: "mailed", sent: true, by: other })).toBe(false); expect(await offered()).toContain(x.message)
  expect(await say({ do: "mailed", sent: true, by })).toBe(true); expect(await offered()).not.toContain(x.message); expect((await x.one()).mail).toBe("sent"); expect(await lost()).toBe(false)
  // One that failed is shown until somebody has written since.
  const y = await answered(); await ask("ask", { do: "take", shop: "north", message: y.message }); await ask("ask", { do: "mailed", shop: "north", message: y.message, sent: false })
  const shown = async () => (await ask("requests/pulse", { shop: "north", hours: null })).body.lost.includes(y.ref) as boolean; expect(await shown()).toBe(true); await y.act({ do: "note", words: "Called them." }); expect(await shown()).toBe(false)
})

it("switched off, the shop's server sends as before, and without one of the settings nothing is switched on", async () => {
  delete process.env.MAIL_SENDERS; const x = await answered(); await answers.handOver(); await send(); expect(await offered()).toEqual([x.message])
  expect((await ask("ask", { do: "take", shop: "north", message: x.message })).body.yes).toBe(true); expect((await ask("ask", { do: "mailed", shop: "north", message: x.message, sent: true })).body.yes).toBe(true); expect((await x.one()).mail).toBe("sent")
  const y = await answered()
  settings("north"); process.env.HELP_LINK_KEY = "short"; await answers.handOver(); expect(await offered()).toEqual([y.message])
  settings("north"); process.env.MAIL_PASSWORDS = ""; await answers.handOver(); expect(await offered()).toEqual([y.message])
  settings("north"); process.env.MAIL_SENDERS = "{ not json"; await answers.handOver(); expect(await offered()).toEqual([y.message])
  settings("south"); await answers.handOver(); expect(await offered()).toEqual([y.message])
  // An address that isn't locked on its way is no address for a private link, and the other shop's entry still counts.
  settings("north", "south"); process.env.MAIL_SENDERS = JSON.stringify({ ...senders(), north: { ...senders().north, address: "http://company.test" } }); await answers.handOver(); expect(await offered()).toEqual([y.message]); expect(logged.join()).toContain("Not usable: address")
  await send(); expect(box.north.state.tries + box.south.state.tries).toBe(0); expect((await ask("ask", { do: "take", shop: "north", message: y.message })).body.yes).toBe(true)
})

it("while it is being switched, each answer is sent by one side only", async () => {
  // Both sides reach for the same ones in the same moment, and the setting goes back and forth.
  const all: Awaited<ReturnType<typeof answered>>[] = []; for (let i = 0; i < 8; i++) all.push(await answered())
  const shop: number[] = [], takes = async () => { for (const m of all) if ((await ask("ask", { do: "take", shop: "north", message: m.message })).body.yes) shop.push(m.message) }
  const here = async () => { for (let i = 0; i < 6; i++) { if (i % 2) delete process.env.MAIL_SENDERS; else settings("north"); await answers.handOver(); await sending.next() } settings("north") }
  await Promise.all([takes(), here(), here()]); await answers.handOver(); await send()
  const byUs = box.north.state.mails.map((m) => m.to[0]!), byShop = all.filter((x) => shop.includes(x.message)).map((x) => x.to)
  expect([...byUs, ...byShop].sort()).toEqual(all.map((x) => x.to).sort())
  // Switched off again: what nobody began goes back to the shop's server, and what was sent doesn't.
  const x = await answered(); await answers.handOver(); expect(await row("north", x.message)).toBeTruthy()
  delete process.env.MAIL_SENDERS; await answers.handOver(); expect(await offered()).toEqual([x.message]); expect(await row("north", x.message)).toBeUndefined()
  expect((await ask("ask", { do: "take", shop: "north", message: x.message })).body.yes).toBe(true)
})

it("forgets address and words a week after an email went out, and all of it with the customer", async () => {
  const x = await answered(), full = { address: x.to, words: expect.stringContaining("Ama Secret") }; await answers.handOver(); await send()
  const days = (d: number) => db.pool.query("update messages.mails set began_at = now() - make_interval(days => $1), done_at = now() - make_interval(days => $1) where key = $2", [d, `answer|north|${x.message}`])
  await days(6); await sending.empty(); expect(await row("north", x.message)).toMatchObject(full)
  await days(8); await sending.empty(); expect(await row("north", x.message)).toMatchObject({ state: "sent", address: null, subject: null, words: null }); expect((await x.one()).mail).toBe("sent")
  // One that failed long ago can still be sent again: `service` has the answer.
  box.north.state.how = "refuse"; const y = await answered(); await answers.handOver(); await send(); await db.pool.query("update messages.mails set done_at = now() - interval '8 days' where key = $1", [`answer|north|${y.message}`]); await sending.empty(); expect((await row("north", y.message)).words).toBeNull()
  box.north.state.how = "take"; await y.act({ do: "again", message: y.message }); await answers.handOver(); await send(); expect(box.north.state.mails.at(-1)!.to).toEqual([y.to])
  const z = await answered(); await answers.handOver(); await z.act({ do: "remove" }); expect(await row("north", z.message)).toBeUndefined(); box.north.state.mails = []; await send(); expect(box.north.state.mails).toEqual([])
})

it("writes no address and no words in a log, and lets no other area read or send", async () => {
  for (const how of ["refuse", "busy", "cut"]) { box.north.state.how = how; await answered(); await answers.handOver(); await send() }
  expect(logged.filter((l) => l.includes("message_not_sent"))).toHaveLength(3); expect(logged.join("\n")).not.toMatch(/example\.test|Secret|kilos|test-only/)
  expect((await db.pool.query("select string_agg(said::text, ' ') said from platform.jobs")).rows[0].said ?? "").not.toMatch(/example/)
  for (const area of ["sales", "measuring", "marketing", "insight"] as const) for (const sql of ["select * from messages.mails", "select messages.add_mail('a','b','c','d','e')"]) await expect(db.as(area, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/)
  await expect(db.as("service", (tx) => tx.query("select * from messages.mails"))).rejects.toThrow(/permission denied/)
})

it("does its rounds by itself, and an answer doesn't wait for another round", async () => {
  const x = await answered(), rounds = on.app.get(Rounds); expect(rounds.names()).toEqual(expect.arrayContaining(["service.answers", "messages.send", "messages.empty"]))
  // The workers of the test above had their round a moment ago.
  await db.pool.query("delete from platform.rounds")
  await rounds.due("messages.empty"); expect((await x.one()).mail).toBe("waiting"); expect(await row("north", x.message)).toBeUndefined()
  await Promise.all([rounds.due("service.answers"), rounds.due("service.answers")]); await Promise.all([rounds.due("messages.send"), rounds.due("messages.send")]); expect(box.north.state.mails).toHaveLength(1)
})

// ---- What a shop hands over: it wrote the email, and it goes out from here ----
const LINK = "https://company.test/shop/gh/en/order/private-link"
const order = (more: object = {}) => ({ key: `order_${++n}`, shop: "north", address: "ama@example.com", subject: "North & Söhne: Order number 41", text: `Thank you “Ama”\n.\nFollow your order: ${LINK}\n${"long ".repeat(40)}`, html: `<!doctype html><html lang="en"><body><p>Thank you “Ama” ${"wide ".repeat(300)}</p><a href="${LINK}">Follow</a></body></html>`, since: new Date().toISOString(), ...more })
const hand = async (body: object, key = BACKEND_KEY) => { const a = await fetch(`${on.address}/messages/add`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, body: await a.json() } }
const lies = async (m: { key: string; shop: string }) => (await db.pool.query("select * from messages.mails where key = $1", [`shop|${m.shop}|${m.key}`])).rows[0]
const GONE = { address: null, subject: null, words: null, html: null }
const soon = () => db.pool.query("update messages.mails set try_at = now() where try_at is not null")

it("sends an order email once, though it is handed over again and again and two workers look, and keeps only the fact", async () => {
  const m = order(); expect(await Promise.all([1, 2, 3].map(() => hand(m)))).toEqual([1, 2, 3].map(() => ({ status: 200, body: { kept: true } })))
  const second = new Sending(db, on.app.get(Rounds)); await Promise.all([sending.next(), second.next(), sending.next(), second.next()])
  expect(box.north.state.mails.map((x) => x.to)).toEqual([[m.address]]); expect(await lies(m)).toMatchObject({ state: "sent", automatic: true, ...GONE })
  expect(await hand(m)).toEqual({ status: 200, body: { kept: true } }); await send(); expect(box.north.state.mails).toHaveLength(1); expect(await lies(m)).toMatchObject({ state: "sent", ...GONE })
  // The same key of another shop, and an answer to a customer, are other messages.
  await hand({ ...m, shop: "south" }); await send(); expect(box.south.state.mails).toHaveLength(1)
})

it("sends the bytes that the shop's server would: both parts, the mark for automatic mail and the same number", async () => {
  const theirs = await other("../../src/order-email/post.ts"), m = order(), s = senders().north; process.env.SHOP_MAIL = PASSWORDS.north
  await theirs.post({ id: "north", name: s.name, brand: { email: s.answerTo }, keys: {} }, { host: s.host, port: s.port, from: s.from, passwordEnv: "SHOP_MAIL" }, m.key, m.address, { subject: m.subject, text: m.text, html: m.html })
  await hand(m); await send()
  // Only the time and the line between the parts, which is made by chance, may differ.
  const [one, two] = box.north.state.mails.map(({ raw, ...x }) => ({ ...x, raw: raw.replace(/^Date: .*$/m, "").replaceAll(/boundary="(.*?)"/.exec(raw)![1]!, "LINE") })); expect(two).toEqual(one)
  for (const line of [/^Auto-Submitted: auto-generated\r?$/m, /^Content-Type: text\/html/m, /^Content-Type: text\/plain/m, /^Reply-To: desk@north\.test\r?$/m]) expect(two!.raw).toMatch(line)
})

it("tries again when the mail service says later or doesn't take the password, a little later each time", async () => {
  const m = order(), wait = async () => (await db.pool.query("select round(extract(epoch from try_at - began_at) / 60)::int m from messages.mails where key = $1", [`shop|north|${m.key}`])).rows[0].m
  box.north.state.how = "busy"; await hand(m); await send(); expect(await lies(m)).toMatchObject({ state: "waiting", problem: "EMESSAGE 451", tries: 1, address: m.address }); expect(await wait()).toBe(2)
  expect(await sending.next()).toBe(false); expect(box.north.state.tries).toBe(1)
  await soon(); await send(); expect(await wait()).toBe(4); for (let i = 0; i < 6; i++) { await soon(); await send() } expect(await wait()).toBe(60)
  // Meanwhile another shop's goes out.
  const y = order({ shop: "south" }); await hand(y); await send(); expect((await lies(y)).state).toBe("sent")
  box.north.state.how = "take"; process.env.MAIL_PASSWORDS = "north=wrong south=wrong"; await soon(); await send(); expect(await lies(m)).toMatchObject({ state: "waiting", problem: "EAUTH 535" })
  settings("north"); await soon(); await send(); expect(await lies(m)).toMatchObject({ state: "sent", ...GONE }); expect(box.north.state.mails).toHaveLength(1)
})

it("stops when the mail service says never, and when nobody knows whether it went out", async () => {
  const m = order(); box.north.state.how = "refuse"; await hand(m); await send(); expect(await lies(m)).toMatchObject({ state: "refused", problem: "EENVELOPE 550", ...GONE })
  box.north.state.how = "take"; await hand(m); await soon(); await send(); expect(box.north.state.mails).toEqual([])
  for (const how of ["cut", "silent"]) {
    const x = order(); box.north.state.how = how; box.north.state.mails = []; await hand(x); await send(); expect(await lies(x), how).toMatchObject({ state: "sending", ...GONE })
    box.north.state.how = "take"; await hand(x); await soon(); await send(); expect(box.north.state.mails).toHaveLength(1)
  }
})

it("lets no old one go out, and forgets it, also while the shop has no sender any more", async () => {
  const old = (m: { key: string }, hours: number) => db.pool.query("update messages.mails set made_at = now() - make_interval(mins => $2) where key like $1", [`%|${m.key}`, hours * 60])
  const a = order(), b = order(), c = order(); for (const m of [a, b, c]) await hand(m)
  await old(a, LATE_HOURS - 0.1); await old(b, LATE_HOURS + 0.1); await old(c, 72); await send(); expect(box.north.state.mails).toHaveLength(1); expect((await lies(a)).state).toBe("sent"); expect((await lies(b)).address).toBe(b.address)
  delete process.env.MAIL_SENDERS; await sending.empty(); for (const m of [b, c]) expect(await lies(m)).toMatchObject({ state: "late", ...GONE }); expect(logged.filter((l) => l.includes("message_too_old"))).toHaveLength(2)
  settings("north"); await hand(b); await send(); expect(box.north.state.mails).toHaveLength(1)
  // Another area may give its email more time.
  const words = { shop: "north", address: "seller@example.com", subject: "New order", words: "Hello" }, [slow, usual] = [{ ...words, key: `t|slow|${a.key}`, hours: 72 }, { ...words, key: `t|usual|${a.key}`, hours: LATE_HOURS }]
  for (const x of [slow, usual, slow]) await db.as("sellers", (tx) => mails.notice(tx, x))
  await db.pool.query("update messages.mails set made_at = now() - interval '71 hours' where key = any($1)", [[slow.key, usual.key]]); await sending.empty(); expect((await db.pool.query("select state from messages.mails where key = any($1) order by key", [[slow.key, usual.key]])).rows).toEqual([{ state: "waiting" }, { state: "late" }])
  await db.pool.query("update messages.mails set made_at = now() - interval '73 hours' where key = $1", [slow.key]); await sending.empty(); expect((await db.pool.query("select state, address from messages.mails where key = $1", [slow.key])).rows).toEqual([{ state: "late", address: null }])
  // An answer that staff wrote is never too old.
  const x = await answered(); await answers.handOver(); await db.pool.query("update messages.mails set made_at = now() - interval '3 days' where key = $1", [`answer|north|${x.message}`]); await sending.empty(); await send(); expect(box.north.state.mails).toHaveLength(2)
  // One from a worker that stopped in the middle.
  const y = order(); await hand(y); await db.pool.query("update messages.mails set state = 'sending', began_at = now() - interval '11 minutes' where key = $1", [`shop|north|${y.key}`]); await sending.empty(); expect(await lies(y)).toMatchObject({ state: "sending", ...GONE })
})

it("lets the shops take turns, and counts the hours from when an email was due", async () => {
  for (let i = 0; i < 4; i++) await hand(order()); const y = order({ shop: "south" }); await hand(y)
  await sending.next(); await sending.next(); expect(box.north.state.mails).toHaveLength(1); expect((await lies(y)).state).toBe("sent"); await send(); expect(box.north.state.mails).toHaveLength(4)
  const late = order({ since: new Date(Date.now() - (LATE_HOURS + 0.1) * 3_600_000).toISOString() }); expect((await hand(late)).body).toEqual({ kept: true }); await send(); expect(box.north.state.mails).toHaveLength(4); await sending.empty(); expect(await lies(late)).toMatchObject({ state: "late", ...GONE })
  // A shop whose clock is ahead gains nothing.
  const ahead = order({ since: new Date(Date.now() + 9e7).toISOString() }); await hand(ahead); expect((await lies(ahead)).made_at.getTime()).toBeLessThanOrEqual(Date.now() + 1000); await send()
})

it("keeps nothing for a shop without a sender and says so, and believes only the dashboard", async () => {
  const m = order({ shop: "west" }); expect(await hand(m)).toEqual({ status: 409, body: { error: "The back end has no sender for this shop, so it sends nothing" } }); expect(await lies(m)).toBeUndefined()
  const x = order(); expect((await hand(x, "somebody else")).status).toBe(401)
  for (const wrong of [{ address: "nobody" }, { address: "a@example.com, b@example.com" }, { key: "" }, { html: "" }, { more: 1 }]) { const a = await hand({ ...x, ...wrong }); expect(a.status).toBe(400); expect(JSON.stringify(a.body)).not.toMatch(/example|private/) }
  expect(await lies(x)).toBeUndefined(); box.north.state.how = "refuse"; await hand(x); await send(); box.north.state.how = "busy"; await hand(order()); await send()
  expect(logged.filter((l) => l.includes("message_not_sent"))).toHaveLength(2); expect(logged.join("\n")).not.toMatch(/example\.com|private-link|Ama|test-only/)
})
