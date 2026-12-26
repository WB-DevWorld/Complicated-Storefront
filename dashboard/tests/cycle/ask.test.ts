// The first step of the whole cycle, with the dashboard's staff: two customers want a product the shop doesn't have, it is bought and
// published in ERPNext's practice system, and each hears of it once. Start that system first: tests/cycle/run.sh in the shop's folder.
import { type ChildProcess, execFile, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { createServer, request, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../../../tests/web/mail.mjs"
import { KEY, ORIGIN, startDashboard } from "../start"

const SHOP = 3392, MAIL = 9477, FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", MEDUSA = "http://localhost:9000", site = "http://company.localhost:4000"
const extra: Record<string, string> = {}
let erpnext: Server | undefined, begin: () => ChildProcess, board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, mail: ReturnType<typeof mailbox>, staff: Awaited<ReturnType<typeof board.signIn>>, id = 0
let known: Record<string, string> = {}

const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/\s/g, " ").replaceAll("&#x27;", "'")
/** What is written in a mail, without the marks that mail programs put into it. */
const letter = (raw: string) => raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
const mailsTo = (to: string) => mail.state.mails.filter((m: { to: string[] }) => m.to.some((x) => x.includes(to))).map((m: { raw: string }) => letter(m.raw))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** The shop behind another website, as customers reach it. */
const go = (path: string, form?: Record<string, string>) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
  const data = form && new URLSearchParams(form).toString()
  const r = request({ host: "127.0.0.1", port: SHOP, path, method: form ? "POST" : "GET", headers: { host: "north-host.localhost:3100", "user-agent": "storefront-test", "x-edge-key": "edge", ...(data ? { origin: site, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let body = ""
    res.on("data", (part) => (body += part)); res.on("end", () => done({ status: res.statusCode!, to: (res.headers.location ?? "").replace(site, ""), body: plain(body) }))
  })
  r.on("error", fail); r.end(data)
})
const docker = (...args: string[]) => new Promise<{ failed: boolean; out: string; err: string }>((done) => execFile("docker", args, (failed, out, err) => done({ failed: !!failed, out, err })))
/** One part of tests/cycle/books.py: what staff do in ERPNext and the PIM. */
async function books(part: string, given: object = {}) {
  const run = await docker("exec", "-w", "/home/frappe/frappe-bench/sites", "journeys-bench", "../env/bin/python", "-W", "ignore", "/tmp/books.py", "journeys.localhost", part, JSON.stringify(given))
  const [lines, state] = run.out.split("STATE ")
  console.log(lines + (run.failed ? run.err.slice(-1500) : "")); expect(run.failed, part).toBe(false)
  known = JSON.parse(state!)
}

beforeAll(async () => {
  expect((await docker("cp", "-q", "../tests/cycle/books.py", "journeys-bench:/tmp/books.py")).failed, "the practice system is not running").toBe(false)
  await docker("exec", "journeys-bench", "rm", "-f", "/tmp/cycle.json")
  const keys = JSON.parse(readFileSync(process.env.CYCLE_KEYS ?? "/tmp/journeys/journeys.json", "utf8")) as { cetech: string }
  mail = mailbox(MAIL, FROM, PASSWORD); board = await startDashboard(extra); staff = await board.signIn(board.owner)
  const { token } = await (await fetch(`${MEDUSA}/auth/user/emailpass`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "ci@example.test", password: "ci-only-password-0001" }) })).json()
  const { sales_channels: [channel] } = await (await fetch(`${MEDUSA}/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`, { headers: { authorization: `Bearer ${token}` } })).json()
  const file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json"), shops = JSON.parse(readFileSync("../config/test.json", "utf8"))
  Object.assign(shops[0], { orderEmails: { host: "localhost", port: MAIL, from: FROM, passwordEnv: "MAIL_PASSWORD" }, medusa: { ...shops[0].medusa, salesChannelId: channel.id }, media: { ...shops[0].media, fieldPrefix: "cetech", salesChannelId: channel.id } })
  writeFileSync(file, JSON.stringify(shops))
  id = (await staff.call("GET", "/shops?draft=true&depth=0")).body.docs.find((s: { key: string }) => s.key === "north").id
  const on = await staff.call("PATCH", `/shops/${id}`, { selling: { ratesUrl: null }, look: { email: "help@north.test" }, support: { on: true, answerHours: 24, list: true, wanted: true }, _status: "published" })
  expect(on.status, JSON.stringify(on.body)).toBe(200)
  begin = () => spawn("node", ["../.next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca, BACK_SECONDS: "1", CATALOGUE_SECONDS: "1", MEDUSA_URL: MEDUSA, NORTH_KEY: keys.cetech, SOUTH_KEY: keys.cetech, NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: ORIGIN, SETTINGS_KEY: KEY } })
  shop = begin()
  for (let i = 0; i < 100; i++) { if ((await go("/shop/gh/en/wanted").catch(() => null))?.status === 200) return; await wait(300) }
  throw new Error("The shop did not start, or has no page to ask on")
}, 120_000)
afterAll(async () => { shop?.kill(); mail?.server.close(); erpnext?.close(); await board?.stop() })

it("asked for in the shop, bought in ERPNext, and heard of once by everybody who asked", async () => {
  const asked = `Cycle toothbrush ${Math.random().toString(36).slice(2, 7)}`, wants = `/shops/${id}/wants`
  const list = async (view = "open") => (await staff.call("GET", `${wants}?view=${view}`)).body.list
  const talk = (await go("/shop/gh/en/wanted/send", { missing: "new", what: asked, quantity: "30", name: "Esi", email: "esi@example.test" })).to.split("?")[0]!
  expect(talk).toContain("/help/talk/")
  // A second customer calls, and staff add the wish to the same line.
  const [line] = await list()
  expect((await staff.call("POST", wants, { into: line.id, quantity: 100, channel: "phone", name: "Hotel", email: "hotel@example.test" })).status).toBe(200)
  await books("wanted", { asked })
  expect((await staff.call("POST", `${wants}/${line.id}`, { do: "set", step: "buying", code: known.code, title: asked, material: known.request, expected: "2030-01-10" })).status).toBe(200)
  expect((await go(talk)).body).toContain("We are buying it")
  for (const part of ["bought", "received"]) await books(part)
  // On the shelf, and not in the shop yet: nobody hears a word.
  await wait(8000); expect(mailsTo("example.test")).toEqual([])
  await books("prepared")
  // The shop keeps its list of products for five minutes. A new process reads it at once.
  shop.kill(); await wait(1000); shop = begin()
  const heard = () => [mailsTo("esi@").length, mailsTo("hotel@").length]
  await expect.poll(heard, { timeout: 60_000 }).toEqual([1, 1])
  // Time enough for a second mail that must not come.
  await wait(17_000); expect(heard()).toEqual([1, 1])
  const seen = await go(mailsTo("esi@")[0]!.match(/http:\/\/company\.localhost:4000(\/shop\/gh\/en\/products\/\S+)/)![1]!)
  expect(seen.status).toBe(200); for (const word of [asked, "In stock"]) expect(seen.body.includes(word), word).toBe(true)
  expect(await list("over")).toMatchObject([{ step: "here" }])
}, 280_000)

type Line = { ref: string; status: string; quantity: number; material: string | null; problem: string | null }
const soon = { timeout: 20_000 }
const one = async (want: number) => (await staff.call("GET", `/shops/${id}/wants/${want}`)).body as { step: string; material: string | null; lines: Line[] }
const now = async (want: number) => (await one(want)).lines.map((l) => `${l.status} ${l.quantity}${l.problem ? ` ${l.problem}` : ""}`)
const find = async (title: string) => (await staff.call("GET", `/shops/${id}/wants?view=open`)).body.list.find((w: { title: string }) => w.title.includes(title)).id as number
const ask = async (who: string, quantity: string, what: object) => { const { to } = await go("/shop/gh/en/wanted/send", { quantity, name: who, email: `${who}@example.test`, ...what }); expect(to).toContain("/help/talk/"); return to.split("?")[0]! }
it("goes to ERPNext by itself, from the wish to the day everybody was told", async () => {
  const wants = `/shops/${id}/wants`, asked = `Cycle flask ${Math.random().toString(36).slice(2, 7)}`
  await books("door")
  // ERPNext's practice system is in a container without a door to this computer, and it knows its site by name.
  const { out } = await docker("inspect", "journeys-bench", "--format", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}")
  erpnext = createServer((req, res) => { req.pipe(request({ host: out.trim(), port: 8000, path: req.url, method: req.method, headers: { ...req.headers, host: "journeys.localhost" } }, (answer) => { res.writeHead(answer.statusCode!, answer.headers); answer.pipe(res) }).on("error", () => res.destroy())) })
  await new Promise<void>((done) => erpnext!.listen(9478, "127.0.0.1", done))
  Object.assign(extra, { ERPNEXT_URL: "http://127.0.0.1:9478", ERPNEXT_LOGINS: `north=${known.door}`, ERPNEXT_SECONDS: "1" }); await board.nextDay(); staff = await board.signIn(board.owner)
  const fresh = { missing: "new", what: asked }

  // Something new, in words. Then it has an item, and staff write its number on the wish.
  await ask("yaa", "30", fresh); const want = await find(asked)
  expect((await staff.call("POST", wants, { into: want, quantity: 100, channel: "phone", name: "Clinic", email: "clinic@example.test" })).status).toBe(200)
  await expect.poll(() => now(want), soon).toEqual(["waiting 130"])
  await books("known", { asked }); expect((await staff.call("POST", `${wants}/${want}`, { do: "set", step: "asked", code: known.code })).status).toBe(200)
  await expect.poll(() => now(want), soon).toEqual(["closed 0", "on_order 130"])
  await books("drafted"); expect(await one(want)).toMatchObject({ step: "buying", material: known.request })
  expect(plain(await (await staff.go(`/admin/wants?shop=north&want=${want}`)).text())).toContain(known.request)

  // One more customer after it was submitted, who then needs it no longer.
  const third = await ask("kofi", "20", fresh)
  const { list } = (await staff.call("GET", `${wants}?view=open`)).body, other = list.find((w: { title: string; id: number }) => w.title === asked && w.id !== want)
  if (other) expect((await staff.call("POST", `${wants}/${other.id}`, { do: "join", into: want })).status).toBe(200)
  const exact = async () => (await now(want)).filter((x) => !x.startsWith("closed"))
  await expect.poll(exact, soon).toEqual(["on_order 130", "on_order 20"]); await books("joined")
  await go(`${third}/leave`, { x: "" }); await expect.poll(exact, soon).toEqual(["on_order 130"]); await books("left")

  for (const part of ["bought", "received", "arrived"]) await books(part)
  await expect.poll(exact, soon).toEqual(["arrived 130"]); expect([...mailsTo("yaa@"), ...mailsTo("clinic@")]).toEqual([])
  await books("prepared"); shop.kill(); await wait(1000); shop = begin()
  await expect.poll(() => [mailsTo("yaa@").length, mailsTo("clinic@").length, mailsTo("kofi@").length], { timeout: 60_000 }).toEqual([1, 1, 0])
  await expect.poll(exact, soon).toEqual(["told 130"]); await books("told")

  // Sold out, in one colour of two: the shop's code leads to that colour's item.
  await books("versions"); const red = { missing: "back", product: known.glove!, variant: known.red! }
  const both = [await ask("adwoa", "2", red), await ask("kwame", "3", red)], glove = (await staff.call("GET", `${wants}?view=open`)).body.list.find((w: { title: string }) => w.title.includes(known.glove_title!)).id
  await expect.poll(() => now(glove), soon).toEqual(["on_order 5"]); await books("glove_asked")
  for (const talk of both) await go(`${talk}/leave`, { x: "" })
  await expect.poll(async () => (await now(glove)).every((x) => x.startsWith("closed")), soon).toBe(true)
}, 280_000)

it("is finished in ERPNext too when some ordered pieces came broken, and left to a person when none came", async () => {
  const wants = `/shops/${id}/wants`, asked = `Cycle lamp ${Math.random().toString(36).slice(2, 7)}`, exact = async (want: number) => (await now(want)).filter((x) => !x.startsWith("closed"))
  // 144 for two customers. Four of them come broken, and nobody sends others.
  await ask("abena", "44", { missing: "new", what: asked }); const want = await find(asked)
  expect((await staff.call("POST", wants, { into: want, quantity: 100, channel: "phone", name: "Hostel", email: "hostel@example.test" })).status).toBe(200)
  await books("known", { asked }); expect((await staff.call("POST", `${wants}/${want}`, { do: "set", step: "asked", code: known.code })).status).toBe(200)
  await expect.poll(() => exact(want), soon).toEqual(["on_order 144"]); await books("submitted_as_asked", { item: known.code, pieces: 144 })
  for (const part of ["bought", "received", "short", "prepared"]) await books(part)
  expect(await exact(want)).toEqual(["on_order 144"])
  shop.kill(); await wait(1000); shop = begin()
  await expect.poll(() => [mailsTo("abena@").length, mailsTo("hostel@").length], { timeout: 60_000 }).toEqual([1, 1])
  await expect.poll(() => exact(want), soon).toEqual(["told 144"]); await books("told")

  // The red glove again. Staff found it elsewhere and wrote to the customer, and nothing of the order came.
  await ask("serwaa", "3", { missing: "back", product: known.glove!, variant: known.red! })
  const glove = await find(known.glove_title!)
  await expect.poll(() => exact(glove), soon).toEqual(["on_order 3"]); await books("submitted_as_asked", { item: known.red_item, pieces: 3 })
  expect((await staff.call("POST", `${wants}/${glove}`, { do: "set", step: "here" })).status).toBe(200)
  expect((await staff.call("POST", `${wants}/${glove}`, { do: "tell", words: "We found one for you.", seen: Number.MAX_SAFE_INTEGER })).status).toBe(200)
  await expect.poll(() => exact(glove), soon).toEqual([expect.stringMatching(/^on_order 3 ./)]); console.log(await now(glove)); await books("not_told")
  expect(plain(await (await staff.go(`/admin/wants?shop=north&want=${glove}`)).text())).toContain("none of this order has come in there")
}, 200_000)
