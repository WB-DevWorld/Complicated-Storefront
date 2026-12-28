// One sign-in for shops on web domains of their own, through the platform's door: the built app, with a pretend AccessLobby and Medusa.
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

const APP = 3140, BACK = 4941, CUSTOMERS = 4942, LOBBY = 4940
const DOOR = "https://sign-in.example.test/platform", RED = "https://red.example.test", BLUE = "https://blue.example.org", KEEPS = "https://keeps.example.net", OWN = "https://own.example.com", THEIRS = "https://www.kente.example"
const lobbyAt = `http://127.0.0.1:${LOBBY}`, registration = { issuer: `${lobbyAt}/realms/one`, api: lobbyAt, website: lobbyAt }
const [east] = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))
const shop = (id: string, origin: string, more: object = {}) => {
  const { edgeKeyEnv: _, earlierShop: __, reviews: ___, ...rest } = east
  return { ...rest, id, name: `${id} shop`, publicOrigin: origin, publicPath: "", hosts: [new URL(origin).host], signIn: { door: true }, ...more }
}
const shared = { found: true, showsOthers: true, sharedSignIn: true }
const shops = [
  shop("red", RED), shop("blue", BLUE, { access: shared, publicPath: "/store" }), shop("keeps", KEEPS, { access: { found: false, showsOthers: false, sharedSignIn: false } }),
  shop("theirs", THEIRS, { signIn: { door: true, business: "Kente <Works> Ltd" } }), shop("own", OWN, { signIn: { ...registration, clientId: "own-app" } }),
]
const dir = mkdtempSync(join(tmpdir(), "door-"))
let app: ChildProcess, back: ReturnType<typeof medusa>, buyers: ReturnType<typeof customers>, lobby: Awaited<ReturnType<typeof accessLobby>>, log = ""

type Answer = { status: number; to: string; body: string; headers: Record<string, unknown> }
/** Keeps each domain's cookies apart, as a real browser does. */
function browser() {
  const jar = new Map<string, { value: string; host: string; path: string }>(), set: string[] = []
  const go = (address: string, form?: Record<string, string>, origin?: string) => new Promise<Answer>((done, fail) => {
    const url = new URL(address), data = form && new URLSearchParams(form).toString()
    const mine = [...jar].filter(([, c]) => c.host === url.host && (c.path === "/" || url.pathname === c.path || url.pathname.startsWith(`${c.path}/`))).map(([k, c]) => `${k.split(" ")[1]}=${c.value}`)
    const r = request({ host: "127.0.0.1", port: APP, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { host: url.host, cookie: mine.join("; "), ...(data !== undefined ? { origin: origin ?? url.origin, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
      for (const c of res.headers["set-cookie"] ?? []) {
        set.push(`${url.host} ${c}`)
        const [pair = ""] = c.split(";"), cut = pair.indexOf("="), key = `${url.host} ${pair.slice(0, cut)}`
        if (/max-age=0/i.test(c)) jar.delete(key); else jar.set(key, { value: pair.slice(cut + 1), host: url.host, path: /path=([^;]+)/i.exec(c)?.[1] ?? "/" })
      }
      let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location ?? "", headers: res.headers, body: body.replaceAll("<!-- -->", "").replaceAll("&#x27;", "'") }))
    })
    r.on("error", fail); r.end(data)
  })
  return { go, jar, set }
}
type Browser = ReturnType<typeof browser>
/** Presses "Sign in" at a shop, as far as AccessLobby's own page. */
async function away(b: Browser, base: string, more = "") {
  const path = `${new URL(base).pathname.replace(/\/$/, "")}/gh/en/account`, door = await b.go(`${base}/account/sign-in?returnTo=${encodeURIComponent(path)}${more}`)
  return { door: door.to, to: (await b.go(door.to)).to }
}
/** And back: from AccessLobby to the door, with the pass that it gives. */
const pass = async (b: Browser, to: string) => (await b.go(lobby.approve(to))).to
async function signIn(b: Browser, base: string, more = "") {
  const { door, to } = await away(b, base, more), given = await pass(b, to)
  return { door, asked: lobby.asked(to), given, back: (await b.go(given)).to }
}
const account = (b: Browser, base: string) => b.go(`${base}/gh/en/account`)
const STORE = `${BLUE}/store`

beforeAll(async () => {
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" }), file = join(dir, "shops.json")
  writeFileSync(file, JSON.stringify(shops))
  back = medusa(BACK, "http://pay.localhost:9932"); buyers = customers(CUSTOMERS, BACK, key.publicKey); lobby = await accessLobby(LOBBY, "none")
  app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, SIGN_IN_DOOR: JSON.stringify({ ...registration, address: DOOR, clientId: "the-door", own: ["red.example.test", "example.org", "example.net"] }), SIGN_IN_DOOR_SECRET: "test-only-door-secret-test-only-door-secret", SIGN_IN_DOOR_MARKS: join(dir, "marks"),
    MEDUSA_URL: `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: "pk_east", SESSION_SECRET: "test-only", EAST_ERP_URL: "http://127.0.0.1:9", EAST_TRADE_KEY: "test-only:trade", EAST_CUSTOMER_KEY: key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  for (const out of [app.stdout!, app.stderr!]) out.on("data", (x) => (log += x))
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error(`The app did not start: ${log}`)
})
afterAll(() => { app?.kill(); back?.server.close(); buyers?.server.close(); lobby?.server.close(); rmSync(dir, { recursive: true }) })
beforeEach(() => { Object.assign(lobby.state, { proves: undefined, refuse: null, down: false, ago: 3600, person: lobby.person(`P${Math.random().toString(36).slice(2, 8)} Test`) }) })

it("signs people in to shops on different domains with one registration", async () => {
  const b = browser()
  for (const [base, id] of [[RED, "red"], [STORE, "blue"]] as const) {
    const { asked, given, back } = await signIn(b, base)
    expect([asked.get("client_id"), asked.get("redirect_uri"), asked.get("code_challenge_method")]).toEqual(["the-door", `${DOOR}/callback`, "S256"])
    expect(given.startsWith(`${base}/account/callback?pass=`), id).toBe(true); expect(back).toBe(`${base}/gh/en/account`)
    expect((await account(b, base)).body).toContain(lobby.state.person.email)
  }
  // Another shop of the platform hears nothing, and one with its own registration is as before.
  expect((await account(b, KEEPS)).status).toBe(307)
  const { to } = await b.go(`${OWN}/account/sign-in`)
  expect([lobby.asked(to).get("client_id"), lobby.asked(to).get("redirect_uri")]).toEqual(["own-app", `${OWN}/account/callback`])
})

it("keeps nothing about the person at the door, and shows nothing of them in an address", async () => {
  const b = browser(), { given } = await signIn(b, RED), { email, name, id } = lobby.state.person
  expect([...b.jar.values()].filter((c) => c.host === new URL(DOOR).host)).toEqual([])
  const open = given + Buffer.from(new URL(given).searchParams.get("pass")!.split(".")[0]!, "base64url").toString()
  for (const x of [email, name, id]) expect(open).not.toContain(x)
  for (const c of b.set) { expect(c).toMatch(/HttpOnly/); expect(c).toMatch(/Secure/); expect(c).toMatch(/SameSite=Lax/) }
  for (const c of b.set.filter((x) => x.startsWith(new URL(DOOR).host))) expect(c).toContain("; Path=/platform;")
  expect(log).not.toContain(email)
})

it("gives a pass that is of no use in another browser, in another shop, or twice", async () => {
  const b = browser(), given = await pass(b, (await away(b, RED)).to), thief = browser(), code = new URL(given).searchParams.get("pass")!
  expect((await thief.go(given)).to).toContain("problem=expired")
  // A thief who began a sign-in too holds another half.
  await away(thief, RED); expect((await thief.go(given)).to).toContain("problem=expired")
  await away(b, STORE); expect((await b.go(`${STORE}/account/callback?pass=${code}`)).to).toContain(`${STORE}/gh/en/account/sign-in?problem=expired`)
  expect((await b.go(given)).to).toBe(`${RED}/gh/en/account`)
  expect((await b.go(given)).to).toContain("problem=expired")
  // The page still knows them: a used pass takes nothing away.
  expect((await account(b, RED)).body).toContain(lobby.state.person.email)
})

it("binds a sign-in to its shop: the cookie carried to another one opens nothing", async () => {
  const b = browser(); await signIn(b, RED)
  const [name, mine] = [...b.jar].find(([k]) => k.endsWith("sf_red_signin"))!
  b.jar.set(`keeps.example.net ${name.split(" ")[1]!.replace("red", "keeps")}`, { ...mine, host: "keeps.example.net" })
  expect((await account(b, KEEPS)).status).toBe(307)
  b.jar.set(name, { ...mine, value: mine.value.slice(0, -2) + (mine.value.endsWith("AA") ? "BB" : "AA") })
  expect((await account(b, RED)).status).toBe(307)
})

it("only takes questions that a shop wrote, and sends people nowhere else", async () => {
  const b = browser(), { door } = await away(b, RED), ask = new URL(door).searchParams.get("ask")!, [text = "", sign = ""] = ask.split(".")
  const changed = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(text, "base64url").toString()), shop: "blue" })).toString("base64url")
  for (const bad of ["", "x", `${changed}.${sign}`, `${text}.`, `${ask}.${sign}`]) {
    const r = await b.go(`${DOOR}/sign-in?ask=${bad}`)
    expect([r.status, r.to], bad).toEqual([400, ""]); expect(r.body).toContain("go back to the shop")
  }
  expect((await b.go(`${DOOR}/callback?code=x&state=y`)).status).toBe(400); expect((await b.go(`${DOOR}/signed-out`)).status).toBe(400)
  for (const path of ["", "/other", "/sign-in/more"]) expect((await b.go(DOOR + path)).status, path).toBe(404)
  expect((await b.go(`${DOOR}/sign-in`, {})).status).toBe(405); expect((await b.go(`${DOOR}/agree`)).status).toBe(405)
  // The door's inner address is nobody's page.
  for (const at of [`${RED}/door/sign-in`, "https://sign-in.example.test/door/sign-in"]) expect((await b.go(at)).status, at).toBe(404)
  const shown = await b.go(`${DOOR}/signed-out`)
  expect(shown.headers["content-security-policy"]).toContain("frame-ancestors 'none'"); expect(shown.headers["cache-control"]).toBe("no-store")
})

it("asks for the password again for a shop that keeps to itself, and believes nothing else", async () => {
  const b = browser(); await signIn(b, RED)
  const { asked, back } = await signIn(b, KEEPS)
  expect([asked.get("prompt"), asked.get("max_age"), back]).toEqual(["login", "0", `${KEEPS}/gh/en/account`])
  const other = browser(); lobby.state.proves = false
  const { to } = await away(other, KEEPS), came = await pass(other, to)
  expect(came).toBe(`${KEEPS}/gh/en/account/sign-in?problem=ended`)
  expect([...other.jar.keys()].some((k) => k.endsWith("keeps_signin"))).toBe(false)
})

it("asks whether to use the account in a shop that takes a shared sign-in", async () => {
  const b = browser(); await signIn(b, RED); await signIn(b, STORE)
  expect((await account(b, STORE)).body).toContain("Use my account here")
  await b.go(`${STORE}/gh/en/account/join`, {})
  expect((await b.go(`${STORE}/gh/en/account/orders`)).body).toContain("No orders yet")
})

it("keeps two sign-ins in two tabs apart, and holds only the newest few", async () => {
  const b = browser(), red = await away(b, RED), blue = await away(b, STORE)
  expect((await b.go(await pass(b, red.to))).to).toBe(`${RED}/gh/en/account`); expect((await b.go(await pass(b, blue.to))).to).toBe(`${STORE}/gh/en/account`)
  for (let i = 0; i < 6; i++) await away(b, RED)
  expect([...b.jar.keys()].filter((k) => k.includes("door_"))).toHaveLength(4)
})

it("comes back to the shop and its language when AccessLobby refuses or is away", async () => {
  const b = browser(); lobby.state.refuse = "identity_suspended"
  const door = await b.go(`${RED}/account/sign-in?returnTo=/tg/fr/account`), { to } = await b.go(door.to)
  expect(await pass(b, to)).toBe(`${RED}/tg/fr/account/sign-in?problem=suspended`)
  lobby.state.refuse = null
  const { to: again } = await away(b, STORE)
  expect((await b.go(`${DOOR}/callback?error=access_denied&state=${lobby.asked(again).get("state")}`)).to).toBe(`${STORE}/gh/en/account/sign-in?problem=cancelled`)
})

it("signs out of one shop alone, or everywhere and back to the shop", async () => {
  const b = browser(); await signIn(b, RED); await signIn(b, STORE)
  expect((await b.go(`${RED}/account/sign-out`, {}, "https://evil.test")).status).toBe(403)
  const kept = new Map(b.jar)
  expect((await b.go(`${RED}/account/sign-out`, {})).to).toBe(`${RED}/account/signed-out`)
  expect((await account(b, RED)).status).toBe(307); expect((await account(b, STORE)).body).toContain(lobby.state.person.email)
  const { to } = await b.go(`${STORE}/account/sign-out`, { everywhere: "1" }), asked = new URL(to)
  expect([asked.origin, asked.searchParams.get("client_id"), asked.searchParams.get("post_logout_redirect_uri")]).toEqual([lobbyAt, "the-door", `${DOOR}/signed-out`])
  expect((await b.go(`${DOOR}/signed-out?state=${asked.searchParams.get("state")}`)).to).toBe(`${STORE}/account/signed-out`)
  expect((await account(b, STORE)).status).toBe(307)
  // A copy of the cookie from before is dead too, once AccessLobby is asked again.
  const copy = browser(); for (const [k, v] of kept) copy.jar.set(k, v)
  await new Promise((r) => setTimeout(r, 1500)); expect((await account(copy, STORE)).status).toBe(307)
})

it("empties the basket of the person before, and lets forms lead to the door", async () => {
  const b = browser(); await signIn(b, RED)
  await b.go(`${RED}/gh/en/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  expect([...b.jar.keys()].some((k) => /sf_red_cart/.test(k))).toBe(true)
  lobby.state.person = lobby.person("Kofi Door"); await signIn(b, RED)
  expect([...b.jar.keys()].some((k) => /sf_red_cart/.test(k))).toBe(false)
  const policy = String((await account(b, RED)).headers["content-security-policy"])
  expect(/form-action ([^;]+)/.exec(policy)![1]).toBe(`'self' http://pay.localhost:9932 ${lobbyAt} https://sign-in.example.test`.replace("http://pay.localhost:9932", /form-action 'self' (\S+)/.exec(policy)![1]!))
})

const answer = (b: Browser, body: string, say: string, origin?: string) => b.go(`${DOOR}/agree`, { of: /name="of" value="([^"]+)"/.exec(body)![1]!, say }, origin)
it("asks the person on its own page before a shop of another company learns who they are", async () => {
  const b = browser(), { to } = await away(b, THEIRS), asked = await b.go(lobby.approve(to))
  expect([asked.status, asked.to]).toEqual([200, ""])
  for (const text of ["Sign in to theirs shop?", "www.kente.example", "Kente &#60;Works&#62; Ltd", lobby.state.person.email, "Yes, sign in"]) expect(asked.body).toContain(text)
  expect(asked.body).not.toContain("pass="); expect(String(asked.headers["content-security-policy"])).toContain("frame-ancestors 'none'")
  // Nobody else presses the button: not the shop's own domain, and nobody without the cookie.
  expect((await answer(b, asked.body, "yes", THEIRS)).status).toBe(403); expect((await answer(browser(), asked.body, "yes")).status).toBe(400)
  const given = (await answer(b, asked.body, "yes")).to
  expect(given.startsWith(`${THEIRS}/account/callback?pass=`)).toBe(true); expect((await b.go(given)).to).toBe(`${THEIRS}/gh/en/account`)
  expect((await account(b, THEIRS)).body).toContain(lobby.state.person.email)
  // The yes is used up, and remembered for this person only.
  expect((await answer(b, asked.body, "yes")).status).toBe(400)
  expect(await pass(b, (await away(b, THEIRS)).to)).toContain("pass=")
  lobby.state.person = lobby.person("Kojo Next"); expect(await pass(b, (await away(b, THEIRS)).to)).toBe("")
})

it("tells the shop nothing after a no", async () => {
  const b = browser(), door = (await b.go(`${THEIRS}/account/sign-in?returnTo=/tg/fr/account`)).to, asked = await b.go(lobby.approve((await b.go(door)).to))
  expect(asked.body).toContain("Se connecter à theirs shop ?")
  expect((await answer(b, asked.body, "no")).to).toBe(`${THEIRS}/tg/fr/account/sign-in?problem=cancelled`)
  expect((await account(b, THEIRS)).status).toBe(307); expect([...b.jar.keys()].filter((k) => k.includes("door"))).toEqual([])
})

it("opens a pass once, also for a copy of the whole browser", async () => {
  const b = browser(), given = await pass(b, (await away(b, RED)).to), copy = browser()
  for (const [k, v] of b.jar) copy.jar.set(k, v)
  expect((await b.go(given)).to).toBe(`${RED}/gh/en/account`); expect((await copy.go(given)).to).toContain("problem=expired")
})
