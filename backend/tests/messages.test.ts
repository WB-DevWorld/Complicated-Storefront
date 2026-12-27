// Every email once. The mail service is a pretend one, and the letter is compared with the shop's own.
import { execFile, spawn } from "node:child_process"
import { createDecipheriv, createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import type { AddressInfo } from "node:net"
import tls from "node:tls"
import { fileURLToPath } from "node:url"
import { promisify } from "node:util"
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest"
import { Sending } from "../src/messages/sending.js"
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
