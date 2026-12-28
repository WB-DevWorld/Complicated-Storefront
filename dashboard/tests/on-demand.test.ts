// The built dashboard, two built servers of the shop that load one shop at a time, and a cache between them: which changes are told, what each server has, and what staff read about it.
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { mkdtempSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { previewPass } from "@/lib/preview"
import type { ChangesAnswer, One, ShopsAnswer } from "@/settings/on-demand"
import { medusa } from "../../tests/web/medusa.mjs"
import { pretendRedis } from "../../tests/pretend-redis"
import type { Ready } from "../src/ready"
import { KEY, ORIGIN, published, startDashboard } from "./start"

const SHOPS = [3397, 3398], BACK = 4997, VAULT = "test-only-vault-test-only-vault-1234", ME = "a-test-server"
process.env.SETTINGS_KEY = KEY
type Caller = Awaited<ReturnType<Awaited<ReturnType<typeof startDashboard>>["signIn"]>>
let board: Awaited<ReturnType<typeof startDashboard>>, owner: Caller, back: ReturnType<typeof medusa>, redis: Awaited<ReturnType<typeof pretendRedis>>, north: number, south: number
const apps: (ChildProcess | undefined)[] = [], copies = SHOPS.map(() => join(mkdtempSync(join(tmpdir(), "each-")), "settings.json"))
const text = (t: string) => ({ root: { type: "root", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", textFormat: 0, children: [{ type: "text", text: t, format: 0, mode: "normal", style: "", detail: 0, version: 1 }] }] } })
const ok = (a: { status: number; body: unknown }) => { expect(a.status, JSON.stringify(a.body)).toBeLessThan(300); return a.body as any }
const ask = async (path: string, body: unknown, key = KEY) => fetch(`${ORIGIN}/published/${path}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const changes = async (since?: string) => (await ask("changes", { server: ME, since, holds: {}, refused: {} })).json() as Promise<ChangesAnswer>
const recordsOf = async (shops: string[], drafts: string[] = []) => ((await (await ask("shops", { shops: Object.fromEntries(shops.map((id) => [id, ""])), drafts: Object.fromEntries(drafts.map((id) => [id, ""])) })).json()) as ShopsAnswer).shops
const publish = async (id: number, data: object = {}) => ok(await owner.call("PATCH", `/shops/${id}`, { ...data, _status: "published" }))
const until = async <T>(what: string, look: () => Promise<T | false | undefined>, seconds = 40): Promise<T> => { for (let i = 0; i < seconds * 5; i++) { const x = await look().catch(() => undefined); if (x) return x; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never came: ${what}`) }
const get = (n: number, host: string, path: string, headers: Record<string, string> = {}) => new Promise<{ status: number; body: string; to?: string }>((done, fail) => {
  request({ host: "127.0.0.1", port: SHOPS[n], path, headers: { host, "x-edge-key": "edge", ...headers } }, (res) => { let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, body, to: res.headers.location })) }).on("error", fail).end()
})
const title = async (n: number, host = "south.localhost:3100", path = "/gh/en") => (await get(n, host, path)).body
const health = async (n: number, path = "") => (await fetch(`http://127.0.0.1:${SHOPS[n]}/healthz${path}`, { headers: { authorization: `Bearer ${KEY}` } })).json()
async function start(n: number) {
  apps[n] = spawn("node", ["../.next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOPS[n]), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: resolve("../config/test.json"), MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only",
    SETTINGS_URL: ORIGIN, SETTINGS_KEY: KEY, SETTINGS_COPY: copies[n], SETTINGS_MAY_SELL: "*", VAULT_KEY: VAULT, PREVIEW_ORIGIN: "http://preview.localhost:3390", SETTINGS_ON_DEMAND: "1", SETTINGS_CACHE_URL: redis.url } })
  await until("the shop", async () => (await fetch(`http://127.0.0.1:${SHOPS[n]}/healthz`)).ok)
}
const stop = (n: number) => new Promise<void>((done) => { const app = apps[n]; if (!app) return done(); apps[n] = undefined; app.once("exit", () => done()); app.kill() })

beforeAll(async () => {
  back = medusa(BACK, "http://pay.localhost:9922"); redis = await pretendRedis(); board = await startDashboard({ VAULT_KEY: VAULT }); owner = await board.signIn(board.owner)
  const shops = (await owner.call("GET", "/shops?draft=true&depth=0")).body.docs as { id: number; key: string }[]
  north = shops.find((s) => s.key === "north")!.id; south = shops.find((s) => s.key === "south")!.id
  for (const id of [north, south]) await publish(id, { selling: { ratesUrl: null } })
}, 120_000)
afterAll(async () => { for (const n of [0, 1]) await stop(n); back?.server.close(); await redis?.stop(); await board?.stop() })

describe("the two questions", () => {
  it("need the shared key and a question that can be read", async () => {
    for (const path of ["changes", "shops"]) { expect((await ask(path, {}, "wrong")).status).toBe(401); expect((await ask(path, "x")).status).toBe(400) }
    expect((await ask("shops", { shops: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`s-${i}`, ""])) })).status).toBe(400)
  })
  it("give each shop's record exactly as the old answer has it", async () => {
    const { storefronts, drafts } = (await published()).body, some = await recordsOf(["north", "south", "nobody"], ["north", "south"])
    const of = (id: string, draft = false) => some.find((x) => x.id === id && Boolean(x.draft) === draft) as One
    for (const r of storefronts) expect(of(r.id).record).toEqual(r); for (const r of drafts) expect(of(r.id, true).record).toEqual(r)
    expect(of("nobody").record).toBeNull(); expect(storefronts).toHaveLength(2)
    const again = (await (await ask("shops", { shops: { south: of("south").tag } })).json()) as ShopsAnswer; expect(again.shops[0]).toMatchObject({ same: true, record: null, print: of("south").print })
  })
  it("name whom an address and a key belong to, where a shop has to share", async () => {
    // The forms refuse such a clash, so the database makes it.
    board.sql(`update shops_address_hosts set host = 'north-host.localhost:3100' where _parent_id = ${south}`); board.sql(`update shops set address_public_path = '/shop', connection_publishable_key_env = 'NORTH_KEY' where id = ${south}`)
    const [n, s] = await recordsOf(["north", "south"]) as [One, One]
    expect(n.others).toEqual([]); expect(s.others.map((x) => x.id)).toEqual(["north"])
    board.sql(`update shops_address_hosts set host = 'south.localhost:3100' where _parent_id = ${south}`); board.sql(`update shops set address_public_path = null, connection_publishable_key_env = 'NORTH_MEDUSA_KEY' where id = ${south}`)
    expect((await recordsOf(["south"]))[0]).toMatchObject({ others: [], names: [["NORTH_MEDUSA_KEY", "north"]] })
    board.sql(`update shops set connection_publishable_key_env = 'SOUTH_KEY' where id = ${south}`); expect((await recordsOf(["south"]))[0]!.names).toEqual([])
  })
})

/** While any other transaction on this Postgres is open, such as another test's, a change may be told twice (changesSince). Once it is over, nothing more comes. */
async function quietAfter(mark: string) {
  let quiet = await changes(mark); for (let i = 0; i < 50 && quiet.shops.length; i++) { await new Promise((r) => setTimeout(r, 100)); quiet = await changes(quiet.mark) }
  return quiet
}
describe("every change is told, and of its own shop alone", () => {
  let page: number, brand: number, menu: number, key: number, rules: number, domain: number
  const steps: [string, () => Promise<unknown> | unknown, "none"?][] = [
    ["a page", async () => { page = ok(await owner.call("POST", "/pages", { shop: south, name: "about", title: "About", body: text("Us"), _status: "published" })).doc.id }],
    ["a page that was changed", () => owner.call("PATCH", `/pages/${page}`, { title: "About us", _status: "published" })], ["a page that was taken back", () => owner.call("PATCH", `/pages/${page}`, { _status: "draft" })], ["a page that was deleted", () => owner.call("DELETE", `/pages/${page}`)],
    ["an article", () => owner.call("POST", "/articles", { shop: south, name: "news", title: "News", description: "News", date: "2026-01-01T00:00:00Z", body: text("New"), _status: "published" })],
    ["a topic", () => owner.call("POST", "/topics", { shop: south, name: "tips", title: "Tips" })],
    ["a menu", async () => { menu = ok(await owner.call("POST", "/menus", { shop: south, name: "Main", place: "header", items: [{ label: { en: "All" }, to: "/products" }], _status: "published" })).doc.id }], ["a menu that was deleted", () => owner.call("DELETE", `/menus/${menu}`)],
    ["a customer key", async () => { key = ok(await owner.call("POST", "/keys", { shop: south, kind: "customer", make: true })).doc.id }], ["a key that was locked again", () => board.sql(`update keys set sealed = sealed where id = ${key}`)], ["a key that was removed", () => owner.call("DELETE", `/keys/${key}`)],
    ["rules for customers of other shops", async () => { rules = ok(await owner.call("POST", "/shop-access", { shop: south, found: true })).doc.id }], ["those rules changed", () => owner.call("PATCH", `/shop-access/${rules}`, { showsOthers: true })], ["those rules removed", () => owner.call("DELETE", `/shop-access/${rules}`)],
    ["a shop closed for now", () => owner.call("POST", `/shops/${south}/closing`, { closed: true })], ["and opened", () => owner.call("POST", `/shops/${south}/closing`, { closed: false })],
    ["a brand, chosen in a draft", async () => { brand = ok(await owner.call("POST", "/brands", { name: "Company" })).doc.id; ok(await owner.call("PATCH", `/shops/${south}?draft=true`, { brand, _status: "draft" })) }], ["a brand that is suspended", () => owner.call("PATCH", `/brands/${brand}`, { status: "suspended" })], ["and active again", () => owner.call("PATCH", `/brands/${brand}`, { status: "active" })],
    ["a brand's phone", () => owner.call("PATCH", `/brands/${brand}`, { contactPhone: "+233200000000" }), "none"],
    ["a domain", async () => { domain = ok(await owner.call("POST", "/domains", { shop: south, host: "www.south-brand.com" })).doc.id }], ["a domain that works, by a step that passes no form", () => board.sql(`update domains set status = 'live', was_live = true where id = ${domain}`)], ["a look at a domain", () => board.sql(`update domains set checked_at = now() where id = ${domain}`), "none"], ["a domain that is gone", () => board.sql(`update domains set status = 'removed', was_live = false where id = ${domain}`)],
    ["the shop", () => publish(south, { name: "South Garden" })],
  ]
  it("whatever it is", async () => {
    let { mark, whole, shops, line } = await changes(); expect(whole).toBe(true); expect(shops.map((s) => s.id)).toEqual(["north", "south"])
    for (const [what, make, none] of steps) {
      const quiet = await quietAfter(mark)
      expect([quiet.whole, quiet.shops, quiet.gone], `before ${what}`).toEqual([false, [], []])
      const a = await make() as { status?: number; body?: unknown } | undefined; if (a?.status) expect(a.status, `${what}: ${JSON.stringify(a.body)}`).toBeLessThan(300)
      const told = await changes(quiet.mark); mark = told.mark
      expect(told.line).toBe(line); expect(told.shops.map((s) => s.id), what).toEqual(none ? [] : ["south"])
      const { storefronts } = (await published()).body, [mine] = await recordsOf(["south"]); expect(mine!.record, what).toEqual(storefronts.find((r: { id: string }) => r.id === "south"))
      if (what.startsWith("a brand that") || what === "a shop closed for now") expect(told.shops[0]!.closed).toBe(true)
      if (what.startsWith("a domain that works")) expect(told.shops[0]!.formerHosts).toContain("www.south-brand.com")
    }
  }, 120_000)
  it("a shop that is taken back is named by its number", async () => {
    const { mark } = await changes(); ok(await owner.call("PATCH", `/shops/${north}`, { _status: "draft" }))
    expect(await changes(mark)).toMatchObject({ whole: false, shops: [], gone: [north] }); await publish(north)
    expect((await changes(mark)).shops.map((s) => s.id)).toEqual(["north"])
  })
  it("one that was begun before the last question and ended after it", async () => {
    const url = new URL(process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/postgres"); url.pathname = `/${board.sql("select current_database()")[0]}`
    const { mark } = await quietAfter((await changes()).mark)
    const slow = spawn("psql", [url.href, "-qAt"], { stdio: ["pipe", "pipe", "inherit"] }), said = new Promise<void>((done) => slow.stdout!.once("data", () => done()))
    slow.stdin!.write(`begin; update shops set updated_at = updated_at where id = ${north}; select 'begun';\n`); await said
    board.sql(`update shops set updated_at = updated_at where id = ${south}`)
    const during = await changes(mark); expect(during.shops.map((s) => s.id)).not.toContain("north")
    const ended = new Promise((done) => slow.once("exit", done)); slow.stdin!.end("commit;\n"); await ended
    expect((await changes(during.mark)).shops.map((s) => s.id)).toContain("north")
  })
  it("counts everything as changed when the mark is of another database, or no mark at all", async () => {
    const { mark } = await changes(); for (const since of ["nonsense", `x${mark}`, mark.replace(/\d+$/, "1000")]) expect((await changes(since)).whole, since).toBe(true)
  })
})

const stands = async (id = south) => { await new Promise((r) => setTimeout(r, 3100)); return ((await owner.call("GET", `/shops/${id}/ready`)).body as Ready).standing }
describe("two servers beside it", () => {
  it("open with what is published, and the second finds the first one's record in the cache", async () => {
    await publish(south, { name: "Published Garden" }); await start(0)
    expect(await title(0)).toContain("Published Garden"); expect(redis.kept.size).toBeGreaterThanOrEqual(3)
    await start(1); expect(await title(1)).toContain("Published Garden")
    expect(await health(0)).toMatchObject({ ok: true, storefronts: 2, settings: "dashboard" }); expect((await health(0, "/shops")).shops.map((s: { id: string; from: string }) => [s.id, s.from]).sort()).toEqual([["north", "dashboard"], ["south", "dashboard"]])
    for (const value of redis.kept.values()) expect(value).not.toContain("pk_south")
  }, 60_000)
  it("both show what is published next, and only then is the shop said to be open", async () => {
    await until("open", async () => (await stands()).state === "open")
    await publish(south, { name: "Second Garden" }); expect((await stands()).state).toMatch(/waiting|open/)
    for (const n of [0, 1]) await until(`the new name on ${n}`, async () => (await title(n)).includes("Second Garden"))
    await until("open again", async () => (await stands()).state === "open"); expect(await title(0, "north-host.localhost:3100", "/shop/gh/en")).toContain("North Tools")
  }, 120_000)
  it("open a shop that no file knows, with its locked key, and lose it when it is taken back", async () => {
    const made = ok(await owner.call("POST", `/shops/${south}/duplicate`, { _status: "draft" })).doc.id
    ok(await owner.call("PATCH", `/shops/${made}?draft=true`, { name: "Blue Door", key: "blue", _status: "draft" })); ok(await owner.call("POST", "/keys", { shop: made, kind: "medusa", value: "pk_blue_only_blue_only_blue" }))
    expect((await get(0, "blue.localhost:3100", "/gh/en")).status).toBe(404)
    await publish(made, { address: { publicOrigin: "http://blue.localhost:3100", hosts: [{ host: "blue.localhost:3100" }], ours: true }, selling: { languages: ["en"], defaultLanguage: "en", indexedCountries: ["gh"] } })
    for (const n of [0, 1]) await until("the new shop", async () => (await title(n, "blue.localhost:3100")).includes("Blue Door"))
    for (const value of redis.kept.values()) expect(value).not.toContain("pk_blue")
    await until("open", async () => (await stands(made)).state === "open")
    ok(await owner.call("PATCH", `/shops/${made}`, { _status: "draft" })); for (const n of [0, 1]) await until("gone", async () => (await get(n, "blue.localhost:3100", "/gh/en")).status === 404)
  }, 120_000)
  it("say why a record can't be used, and go on with the last good one", async () => {
    board.sql(`update shops set address_public_path = 'broken', name = 'Broken Garden' where id = ${south}`)
    const said = await until("the refusal", async () => { const s = await stands(); return s.state === "refused" && s }); expect(said.say).toContain("publicPath")
    for (const n of [0, 1]) expect(await title(n)).toContain("Second Garden")
    expect((await health(0, "/shops")).shops.find((s: { id: string }) => s.id === "south").refused).toContain("publicPath")
    // A server that starts now has never seen the good one itself.
    await stop(1); await start(1); expect(await title(1)).toContain("Second Garden")
    board.sql(`update shops set address_public_path = null, name = 'Third Garden' where id = ${south}`); await until("the good one", async () => (await title(1)).includes("Third Garden"))
  }, 120_000)
  it("show a draft as it is now, to whoever has a pass", async () => {
    const host = "preview.localhost:3390", cookie = `sf_south--draft_preview=${previewPass("south--draft", Date.now() + 60_000)}`
    expect((await get(0, host, "/south/gh/en")).status).toBe(403); expect((await get(0, host, "/made-up/gh/en")).status).toBe(403)
    for (const name of ["Draft Garden", "Saved Just Now"]) { ok(await owner.call("PATCH", `/shops/${south}?draft=true`, { name, _status: "draft" })); expect((await get(0, host, "/south/gh/en", { cookie })).body).toContain(name) }
    expect(await title(0)).toContain("Third Garden")
  }, 60_000)
  it("go on without the cache", async () => {
    redis.state.mode = "hangs"; await publish(south, { name: "Fourth Garden" }); await until("the new name", async () => (await title(0)).includes("Fourth Garden")); redis.state.mode = "works"
  }, 60_000)
  it("go on without the dashboard, also after a start, and tell a new one what they have", async () => {
    const calm = () => new Promise((r) => setTimeout(r, 500)); await until("both", async () => (await title(1)).includes("Fourth Garden")); await calm()
    await board.nextDay(); owner = await board.signIn(board.owner)
    await until("open", async () => (await stands()).state === "open")
    expect(await title(0)).toContain("Fourth Garden")
  }, 90_000)
})
