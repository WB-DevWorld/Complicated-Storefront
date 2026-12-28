// A business's request for trade prices in a shop whose requests our back end keeps (`tradeRequests.keep`). The way without it: account.test.ts. Made-up data only.
import { type ChildProcess, spawn } from "node:child_process"
import { generateKeyPairSync } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import http, { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { accessLobby } from "./accesslobby.mjs"
import { board, KEY } from "./board.mjs"
import { customers } from "./customers.mjs"
import { edge } from "./edge.mjs"
import { medusa } from "./medusa.mjs"

const APP = 3110, FRONT = 4010, BACK = 4901, CUSTOMERS = 4902, LOBBY = 4910, BOARD = 4912, ERP = 4920
const site = "https://company.example.test", page = "/shop/gh/en/account/trade"
let app: ChildProcess, front: { close(): void }, back: ReturnType<typeof medusa>, buyers: ReturnType<typeof customers>, lobby: Awaited<ReturnType<typeof accessLobby>>, desk: ReturnType<typeof board>, erp: http.Server
/** The pretend ERPNext, for what the shop sends itself. */
const leads: Record<string, string>[] = [], bridge = { status: 200 }
const asks = { business_name: "Test Builders", contact_name: "Ama Test", phone: "+233 20 000 0000", town: "Accra", region: "Greater Accra", tin: "C0000000000", registration_number: "", what_the_business_does: "Builds houses", what_and_how_much: "Paint, 200 tins a month" }

function browser() {
  const jar = new Map<string, string>(), set: string[] = []
  const go = (path: string, form?: Record<string, string>, origin = site) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
    const url = new URL(path, site), data = form && new URLSearchParams(form).toString()
    const r = request({ host: "127.0.0.1", port: FRONT, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), ...(data !== undefined ? { origin, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      for (const c of res.headers["set-cookie"] ?? []) {
        set.push(c)
        const [pair = ""] = c.split(";"), cut = pair.indexOf("=")
        if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1))
      }
      let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "", body: body.replaceAll("<!-- -->", "") }))
    })
    r.on("error", fail); r.end(data)
  })
  return { go, jar, set }
}
type Browser = ReturnType<typeof browser>
const signIn = async (b: Browser) => b.go(lobby.approve((await b.go("/shop/account/sign-in?returnTo=/shop/gh/en/account")).to))
const formId = (page: string) => page.match(/name="request_id"[^>]*value="([^"]+)"/)![1]!
/** A signed-in person with the form open. */
async function open() { const b = browser(); await signIn(b); return { b, request_id: formId((await b.go(page)).body) } }

beforeAll(async () => {
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" }), list = JSON.parse(readFileSync("config/test-accounts.json", "utf8")), file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json")
  list[0].tradeRequests.keep = true; writeFileSync(file, JSON.stringify(list))
  back = medusa(BACK, "http://pay.localhost:9922"); buyers = customers(CUSTOMERS, BACK, key.publicKey); lobby = await accessLobby(LOBBY, "east-shop"); desk = board(BOARD)
  erp = http.createServer(async (req, res) => { let raw = ""; for await (const x of req) raw += x; leads.push(JSON.parse(raw)); res.writeHead(bridge.status); res.end(JSON.stringify({ message: { received: bridge.status === 200, reference: "CRM-LEAD-0007" } })) }).listen(ERP)
  front = edge({ port: FRONT, to: APP, host: "east-host.localhost:3110", path: "/shop", key: "test-only-edge-key" })
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file,
    MEDUSA_URL: `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: "pk_east", SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY, EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", EAST_ERP_URL: `http://127.0.0.1:${ERP}`, EAST_TRADE_KEY: "test-only:trade", EAST_CUSTOMER_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
})
afterAll(() => { app?.kill(); front?.close(); back?.server.close(); buyers?.server.close(); lobby?.server.close(); erp?.close(); desk?.server.close() })
beforeEach(() => { leads.length = 0; bridge.status = 200; Object.assign(desk.state, { trade: new Map(), tradeAsks: [], deaf: false, down: false }); lobby.state.person = lobby.person(`P${Math.random().toString(36).slice(2, 8)} Test`) })

it("gives it to the back end alone, and tells the customer truly how far it is", async () => {
  const { b, request_id } = await open()
  const done = await b.go(`${page}/send`, { ...asks, request_id, email: "typed@example.test", medusa_customer_id: "cus_of_somebody_else" })
  expect(done.to).toContain("kept="); expect(leads).toEqual([])
  expect(desk.state.tradeAsks).toEqual([{ do: "keep", shop: "east", request: { ...asks, request_id, email: lobby.state.person.email, medusa_customer_id: buyers.state.customers.get(lobby.state.person.id)!.id } }])
  const kept = desk.state.trade!.get(request_id), says = async (words: string) => { const { body } = await b.go(done.to); expect(body).toContain(words); return body }
  expect(await says("We are passing it on to our sales team")).toContain("We have your request")
  kept.state = "waiting"; await says("We keep it and try again by ourselves")
  kept.state = "stopped"; await says("one of us has to look at it")
  desk.state.down = true; await says("We can’t see right now how far it is"); desk.state.down = false
  Object.assign(kept, { state: "sent", reference: "CRM-LEAD-0009" }); expect(await says("CRM-LEAD-0009")).toContain("Our sales team will contact you")
  desk.state.trade!.clear(); expect(await says("We no longer keep this request")).not.toContain("We have your request")
  // The link shows nothing to anybody else, and one with a made-up number shows nothing at all.
  desk.state.trade!.set(request_id, kept); lobby.state.person = lobby.person("Other Person"); const other = browser(); await signIn(other)
  for (const link of [done.to, `${page}?kept=${request_id}`]) expect((await other.go(link)).body).not.toContain("CRM-LEAD-0009")
  expect(formId((await b.go(page)).body)).not.toBe(request_id)
})

it("sends it itself, as before, when the dashboard is away or has no door", async () => {
  for (const wrong of [{ down: true }, { trade: null }]) {
    Object.assign(desk.state, { down: false, trade: new Map() }, wrong); leads.length = 0
    const { b, request_id } = await open(), done = await b.go(`${page}/send`, { ...asks, request_id })
    expect(done.to).toContain("sent="); expect(leads).toMatchObject([{ request_id }]); expect((await b.go(done.to)).body).toContain("CRM-LEAD-0007")
  }
})

it("sends the same number when nobody can tell whether it was kept, so ERPNext has it once", async () => {
  const { b, request_id } = await open(); desk.state.deaf = true
  expect((await b.go(`${page}/send`, { ...asks, request_id })).to).toContain("sent=")
  expect([...desk.state.trade!.keys()]).toEqual([request_id]); expect(leads).toEqual([desk.state.trade!.get(request_id).request])
})

it("says that it was not sent when neither way works, keeps what was typed, and tries again with the same number", async () => {
  const { b, request_id } = await open(); desk.state.down = true; bridge.status = 500
  const { to } = await b.go(`${page}/send`, { ...asks, request_id }); expect(to).toContain("error=not_sent")
  const { body } = await b.go(to); expect(body).toContain("was not sent"); expect(body).toContain("Paint, 200 tins a month"); expect(formId(body)).toBe(request_id)
  desk.state.down = false
  expect((await b.go(`${page}/send`, { ...asks, request_id })).to).toContain("kept="); expect((await b.go(`${page}/send`, { ...asks, request_id })).to).toContain("kept="); expect([...desk.state.trade!.keys()]).toEqual([request_id])
})
