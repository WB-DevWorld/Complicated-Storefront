// One account across several shops of the platform, each with its own rules: through the built app, with a pretend AccessLobby and Medusa.
import { type ChildProcess, spawn } from "node:child_process"
import { generateKeyPairSync } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { accessLobby } from "./accesslobby.mjs"
import { customers } from "./customers.mjs"
import { medusa } from "./medusa.mjs"

const APP = 3130, BACK = 4931, CUSTOMERS = 4932, LOBBY = 4930, host = "platform.localhost:3130", site = "https://platform.example.test"
const [east] = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))
const shop = (id: string, access?: object, more: object = {}) => {
  const { edgeKeyEnv: _, earlierShop: __, reviews: ___, ...rest } = east
  return { ...rest, id, name: `${id} shop`, publicOrigin: site, publicPath: `/${id}`, hosts: [host], signIn: { issuer: `http://127.0.0.1:${LOBBY}/realms/one`, api: `http://127.0.0.1:${LOBBY}`, website: `http://127.0.0.1:${LOBBY}`, clientId: `${id}-app` }, ...(access ? { access } : {}), ...more }
}
const all = { found: true, showsOthers: true, sharedSignIn: true }
const shops = [
  shop("open", all),
  shop("careful", { ...all, visitors: { buy: false, trade: false } }, { signals: { business: true } }),
  shop("shut", { ...all, visitors: { join: false } }),
  shop("alone", { found: false, showsOthers: false, sharedSignIn: false }),
  shop("plain"),
  shop("resting", all, { closed: true }),
]
const dir = mkdtempSync(join(tmpdir(), "shared-"))
let app: ChildProcess, back: ReturnType<typeof medusa>, buyers: ReturnType<typeof customers>, lobby: Awaited<ReturnType<typeof accessLobby>>, log = ""

function browser() {
  const jar = new Map<string, string>()
  const go = (path: string, form?: Record<string, string>) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
    const url = new URL(path, site), data = form && new URLSearchParams(form).toString()
    const mine = [...jar].filter(([k]) => url.pathname.startsWith(`/${/^(?:__Secure-)?sf_([a-z]+)_/.exec(k)?.[1]}`))
    const r = request({ host: "127.0.0.1", port: APP, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { host, cookie: mine.map(([k, v]) => `${k}=${v}`).join("; "), ...(data !== undefined ? { origin: site, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      for (const c of res.headers["set-cookie"] ?? []) {
        const [pair = ""] = c.split(";"), cut = pair.indexOf("=")
        if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1))
      }
      let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "", body: body.replaceAll("<!-- -->", "").replaceAll("&#x27;", "'") }))
    })
    r.on("error", fail); r.end(data)
  })
  return { go, jar }
}
type Browser = ReturnType<typeof browser>
/** Presses "Sign in" and comes back from AccessLobby. Without a password, unless the shop asks for one. */
async function signIn(b: Browser, id: string, more = "") {
  const away = await b.go(`/${id}/account/sign-in?returnTo=${encodeURIComponent(`/${id}/gh/en/account`)}${more}`)
  return { asked: lobby.asked(away.to), back: await b.go(lobby.approve(away.to)) }
}
const page = async (b: Browser, id: string, tail = "account") => (await b.go(`/${id}/gh/en/${tail}`)).body
const mine = () => buyers.state.customers.get(lobby.state.person.id)
const JOIN = "Use my account here", OWN = "Please sign in to this shop itself", LEAVE = "Stop using my account in this shop"
const address = { email: "typed@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
const fill = (b: Browser, id: string) => b.go(`/${id}/gh/en/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
async function pay(b: Browser, id: string) {
  await b.go(`/${id}/gh/en/checkout/save-address`, address)
  await b.go(`/${id}/gh/en/checkout/save-delivery`, { option: "so_1" })
  return b.go(`/${id}/gh/en/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "1150" })
}

beforeAll(async () => {
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" }), file = join(dir, "shops.json")
  writeFileSync(file, JSON.stringify(shops))
  back = medusa(BACK, "http://pay.localhost:9922"); buyers = customers(CUSTOMERS, BACK, key.publicKey); lobby = await accessLobby(LOBBY, "none")
  app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, MEDUSA_URL: `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: "pk_east", SESSION_SECRET: "test-only", EAST_ERP_URL: "http://127.0.0.1:9", EAST_TRADE_KEY: "a:b", EAST_CUSTOMER_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  for (const out of [app.stdout!, app.stderr!]) out.on("data", (x) => (log += x))
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error(`The app did not start: ${log}`)
})
afterAll(() => { app?.kill(); back?.server.close(); buyers?.server.close(); lobby?.server.close(); rmSync(dir, { recursive: true }) })
beforeEach(() => { Object.assign(lobby.state, { proves: undefined, ago: 3600, person: lobby.person(`P${Math.random().toString(36).slice(2, 8)} Test`) }); buyers.state.more = {} })

it("lets somebody from another shop in without a password, and makes them a customer only after their yes", async () => {
  const b = browser(), { asked, back } = await signIn(b, "open")
  expect([asked.get("prompt"), asked.get("client_id"), back.to]).toEqual([null, "open-app", `${site}/open/gh/en/account`])
  const seen = await page(b, "open")
  expect(seen).toContain(JOIN); expect(seen).toContain(lobby.state.person.email)
  // Nor does any other page make them one.
  expect(await page(b, "open", "account/orders")).toContain(JOIN); expect(await page(b, "open", "account/addresses")).toContain(JOIN)
  await b.go("/open/gh/en/account/addresses/save", address); await page(b, "open", "products/paint")
  expect(mine()).toBeUndefined()
  expect((await b.go("/open/gh/en/account/join", { returnTo: "/open/gh/en/account/orders" })).to).toBe(`${site}/open/gh/en/account/orders`)
  expect(mine().metadata.shop_open).toMatchObject({ how: "shared" })
  expect(await page(b, "open", "account/orders")).toContain("No orders yet"); expect(await page(b, "open")).toContain(LEAVE)
})

it("asks somebody too who typed their password in another shop only a moment ago", async () => {
  // Seen on the real AccessLobby: whoever was quick counted as signed in here, because some seconds were allowed for clocks that differ.
  const b = browser(); lobby.state.ago = 2
  await signIn(b, "open")
  expect(await page(b, "open", "account/orders")).toContain(JOIN); expect(mine()).toBeUndefined()
  // Asked for the password, the same difference between the clocks doesn't matter.
  lobby.state.proves = false; await signIn(b, "alone")
  expect(await page(b, "alone", "account/orders")).toContain("No orders yet")
})

it("never tells one shop about another, and a yes in one counts for that one", async () => {
  const b = browser()
  await signIn(b, "open"); await b.go("/open/gh/en/account/join", {})
  await signIn(b, "careful")
  const there = await page(b, "careful")
  expect(there).toContain(JOIN); expect(there).not.toContain("open shop")
  expect(mine().metadata.shop_careful).toBeUndefined()
})

it("asks no question of somebody who signs in at the shop itself", async () => {
  const b = browser(); lobby.state.proves = true
  await signIn(b, "open")
  expect(await page(b, "open", "account/orders")).toContain("No orders yet")
  expect(mine().metadata.shop_open).toMatchObject({ how: "direct" })
})

it("a shop that keeps to itself takes no sign-in from another shop, and works with the same account", async () => {
  const b = browser()
  await signIn(b, "open")
  const { asked } = await signIn(b, "alone")
  expect([asked.get("prompt"), asked.get("max_age")]).toEqual(["login", "0"])
  expect(await page(b, "alone", "account/orders")).toContain("No orders yet")
  expect(mine().metadata).toMatchObject({ shop_alone: { how: "direct" } }); expect(mine().metadata.shop_open).toBeUndefined()
  // Coming back within days in this browser needs no password: they signed in here.
  expect((await signIn(b, "alone")).asked.get("prompt")).toBeNull()
  expect(await page(b, "alone", "account/orders")).toContain("No orders yet")
})

it("a shop that keeps to itself says what to do when AccessLobby knows somebody else in this browser", async () => {
  const b = browser()
  expect(await page(b, "alone", "account/sign-in")).toContain("somebody else’s name, press “Not you?”"); expect(await page(b, "open", "account/sign-in")).not.toContain("somebody else’s name, press “Not you?”")
})

it("doesn't believe an answer without the proof, even when somebody takes the question out of the address", async () => {
  const b = browser(); lobby.state.proves = false
  const { back } = await signIn(b, "alone")
  expect(back.to).toContain("/alone/gh/en/account/sign-in?problem=ended")
  expect([...b.jar.keys()].some((k) => k.endsWith("alone_signin"))).toBe(false)
  // Another person on a browser that knows somebody already: asked for the proof, once.
  lobby.state.proves = undefined; await signIn(b, "alone")
  lobby.state.person = lobby.person("Kofi Test")
  const second = await signIn(b, "alone")
  expect(second.asked.get("prompt")).toBeNull(); expect(new URL(second.back.to).searchParams.get("fresh")).toBe("1")
})

it("a shop can refuse new customers from other shops, and its own door stays open to them", async () => {
  const b = browser()
  await signIn(b, "shut")
  expect(await page(b, "shut")).toContain(OWN)
  expect((await b.go("/shut/gh/en/account/join", {})).to).toBe(`${site}/shut/gh/en/account/orders`)
  expect(mine()).toBeUndefined()
  expect((await signIn(b, "shut", "&fresh=1")).asked.get("prompt")).toBe("login")
  expect(await page(b, "shut")).toContain(LEAVE); expect(await page(b, "shut", "account/orders")).toContain("No orders yet")
})

it("a shop can ask customers of other shops to sign in there before they buy or ask for trade prices", async () => {
  const b = browser()
  await signIn(b, "careful"); await b.go("/careful/gh/en/account/join", {}); await fill(b, "careful")
  expect(await page(b, "careful", "account/trade")).toContain(OWN)
  expect((await pay(b, "careful")).to).toBe(`${site}/careful/gh/en/checkout/pay?error=own_sign_in`)
  expect(await page(b, "careful", "checkout/pay?error=own_sign_in")).toContain("please sign in here first")
  await signIn(b, "careful", "&fresh=1")
  expect(await page(b, "careful", "account/trade")).toContain("Business name")
  expect(mine().metadata.shop_careful).toMatchObject({ how: "direct" })
  expect((await pay(b, "careful")).to).toMatch(/^http:\/\/pay\.localhost/)
  // A guest is nobody's customer, and buys as always. So does somebody from elsewhere in a shop that allows it.
  const guest = browser(); await fill(guest, "careful")
  expect((await pay(guest, "careful")).to).toMatch(/^http:\/\/pay\.localhost/)
})

it("somebody who hasn't said yes orders as a guest, and the shop fills in nothing of theirs", async () => {
  const b = browser()
  await signIn(b, "open"); await fill(b, "open")
  const checkout = await page(b, "open", "checkout")
  expect(checkout).toContain("you don’t use your account in this shop yet"); expect(checkout).not.toContain(lobby.state.person.email)
  const before = buyers.state.carts.size
  expect((await pay(b, "open")).to).toMatch(/^http:\/\/pay\.localhost/)
  expect([buyers.state.carts.size, mine()]).toEqual([before, undefined])
})

it("people can take back their yes, and are asked again", async () => {
  const b = browser(); lobby.state.proves = true
  await signIn(b, "open"); await page(b, "open", "account/orders")
  expect((await b.go("/open/gh/en/account/leave", {})).to).toBe(`${site}/open/gh/en/account?left=1`)
  expect(mine().metadata.shop_open.left).toBeTruthy()
  const after = await page(b, "open", "account?left=1")
  expect(after).toContain("You no longer use your account in this shop."); expect(after).toContain(JOIN)
  expect(await page(b, "open", "account/orders")).toContain(JOIN)
  await b.go("/open/gh/en/account/join", {})
  expect(await page(b, "open", "account/orders")).toContain("No orders yet"); expect(mine().metadata.shop_open.left).toBeUndefined()
})

it("whoever ordered in a shop before it had rules stays its customer", async () => {
  const b = browser()
  // The order is made in the shop without rules. Medusa then says that it belongs to the open one.
  await signIn(b, "plain"); await fill(b, "plain"); await pay(b, "plain"); back.state.paid = true; await b.go("/plain/payment/return")
  buyers.state.more = { metadata: { storefront: "open" } }
  await signIn(b, "open")
  expect(await page(b, "open", "account/orders")).toContain("GH₵"); expect(mine().metadata.shop_open).toMatchObject({ how: "direct" })
})

it("a shop without rules works as before", async () => {
  const b = browser(), { asked } = await signIn(b, "plain")
  expect([asked.get("prompt"), asked.get("max_age")]).toEqual([null, null])
  expect(await page(b, "plain", "account/orders")).toContain("No orders yet"); expect(await page(b, "plain")).not.toContain(LEAVE)
  expect(mine().metadata).toBeUndefined()
  expect([...b.jar.keys()].filter((k) => /_(began|door)$/.test(k))).toEqual([])
  for (const tail of ["join", "leave"]) expect((await b.go(`/plain/gh/en/account/${tail}`, {})).status).toBe(404)
  expect((await b.go("/plain/gh/en/shops")).status).toBe(404); expect(await page(b, "plain", "products/paint")).not.toContain("Other shops")
})

it("lists only the shops that chose to be found, are open and serve the country", async () => {
  const b = browser(), list = await page(b, "open", "shops")
  expect(list).toContain("careful shop"); expect(list).toContain("shut shop"); expect(list).toContain("noindex")
  for (const no of ["alone shop", "plain shop", "resting shop"]) expect(list).not.toContain(no)
  expect(list).toContain(`${site}/careful/gh/en`); expect(list).toContain("/careful/account/sign-in?returnTo=")
  // Some of what they sell, on their own pages.
  expect(list).toContain(`${site}/careful/gh/en/products/paint`); expect(list).not.toContain("/alone/gh/en/products")
  expect(await page(b, "open", "products/paint")).toContain('href="/open/gh/en/shops"'); expect((await b.go("/alone/gh/en/shops")).status).toBe(404)
})

it("writes no name, email or number of a person in the log", () => {
  expect(log).toContain('"event":"customer_joined"'); expect(log).toContain('"event":"customer_left"')
  expect(log).not.toContain("example.test\"}"); for (const c of buyers.state.customers.values()) { expect(log).not.toContain(c.email); expect(log).not.toContain(c.id) }
  for (const id of buyers.state.customers.keys()) expect(log).not.toContain(id)
})
