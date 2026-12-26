// The first step of the whole cycle, with the dashboard's staff: two customers want a product the shop doesn't have, it is bought and
// published in ERPNext's practice system, and each hears of it once. Start that system first: tests/cycle/run.sh in the shop's folder.
import { type ChildProcess, execFile, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../../../tests/web/mail.mjs"
import { KEY, ORIGIN, startDashboard } from "../start"

const SHOP = 3392, MAIL = 9477, FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", MEDUSA = "http://localhost:9000", site = "http://company.localhost:4000"
let begin: () => ChildProcess, board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, mail: ReturnType<typeof mailbox>, staff: Awaited<ReturnType<typeof board.signIn>>, id = 0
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
  mail = mailbox(MAIL, FROM, PASSWORD); board = await startDashboard(); staff = await board.signIn(board.owner)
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
afterAll(async () => { shop?.kill(); mail?.server.close(); await board?.stop() })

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
