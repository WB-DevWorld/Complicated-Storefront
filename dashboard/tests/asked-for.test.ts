// The built shop, the built dashboard and a pretend mail service together, with two shops: a customer asks for something sold out, the goods come, and each who asked hears it once.
import { type ChildProcess, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Browser, chromium, type Page } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../../tests/web/mail.mjs"
import { medusa } from "../../tests/web/medusa.mjs"
import { KEY, ORIGIN, startDashboard } from "./start"

const SHOP = 3392, BACK = 4992, MAIL = 9477, FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"
const HOSTS = { north: { host: "north-host.localhost:3100", origin: "http://company.localhost:4000", desk: "help@north.test" }, south: { host: "south.localhost:3100", origin: "http://south.localhost:3100", desk: "help@south.test" } }
type Name = keyof typeof HOSTS
let board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, back: ReturnType<typeof medusa>, mail: ReturnType<typeof mailbox>, browser: Browser, platform: Awaited<ReturnType<typeof board.signIn>>
const id = {} as Record<Name, number>
const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/[  ]/g, " ").replaceAll("&#x27;", "'")
const words = (raw: string) => raw.replace(/\r\n\.\./g, "\r\n.").replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
const go = (name: Name, path: string, form?: Record<string, string>) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
  const data = form && new URLSearchParams(form).toString(), { host, origin } = HOSTS[name]
  const r = request({ host: "127.0.0.1", port: SHOP, path, method: form ? "POST" : "GET", headers: { host, "user-agent": "storefront-test", ...(name === "north" ? { "x-edge-key": "edge" } : {}), ...(data ? { origin, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: (res.headers.location ?? "").replace(origin, ""), body: plain(body) }))
  }); r.on("error", fail); r.end(data)
})
const until = async <T>(what: string, look: () => T | undefined | false | Promise<T | undefined | false>, seconds = 40): Promise<T> => { for (let i = 0; i < seconds * 5; i++) { const x = await look(); if (x) return x; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never came: ${what}`) }
const mailsTo = (to: string) => mail.state.mails.filter((m) => m.to.includes(to)).map((m) => words(m.raw))
const goods = (name: string, sku: string, left: number) => ({ id: `prod_${name}`, title: name, handle: name.toLowerCase(), description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [], metadata: {}, options: [], variants: [{ id: `variant_${name}`, title: "One", sku, manage_inventory: true, allow_backorder: false, inventory_quantity: left, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } }] })
const wants = async (name: Name, view = "open") => (await platform.call("GET", `/shops/${id[name]}/wants?view=${view}`)).body.list as { id: number; title: string; people: number; pieces: number; step: string }[]
const checked = async (page: Page, name: string) => {
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true })
  await page.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8"))
  expect(await page.evaluate(async () => (await (window as unknown as { axe: { run: (on: Document, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`)), name).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(page.viewportSize()!.width)
}

beforeAll(async () => {
  mail = mailbox(MAIL, FROM, PASSWORD); back = medusa(BACK, "http://pay.localhost:9922"); back.state.more = [goods("Drill", "DR-18", 0)]; board = await startDashboard(); platform = await board.signIn(board.owner)
  const file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json"), shops = JSON.parse(readFileSync("../config/test.json", "utf8"))
  for (const s of shops) if (s.id in HOSTS) Object.assign(s, { orderEmails: { host: "localhost", port: MAIL, from: FROM, passwordEnv: "MAIL_PASSWORD" } })
  writeFileSync(file, JSON.stringify(shops))
  for (const s of (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs) {
    if (!(s.key in HOSTS)) continue
    id[s.key as Name] = s.id
    const a = await platform.call("PATCH", `/shops/${s.id}`, { selling: { ratesUrl: null }, look: { email: HOSTS[s.key as Name].desk }, support: { on: true, answerHours: 24, list: true, wanted: true }, _status: "published" }); expect(a.status, JSON.stringify(a.body)).toBe(200)
  }
  shop = spawn("node", ["../.next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca, BACK_SECONDS: "1", CATALOGUE_SECONDS: "1",
    MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: ORIGIN, SETTINGS_KEY: KEY } })
  await until("the way to ask", async () => (await go("south", "/gh/en/products/drill").catch(() => null))?.body.includes("Tell me when it is back"))
  // The shop was built for port 3100, and its styles come from the first shop's address. It runs on another port here.
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), args: ["--no-sandbox", `--host-resolver-rules=MAP north-host.localhost:3100 127.0.0.1:${SHOP}, MAP south.localhost:3100 127.0.0.1:${SHOP}`] })
}, 120_000)
afterAll(async () => { await browser?.close(); shop?.kill(); back?.server.close(); mail?.server.close(); await board?.stop() })

it("three customers ask for a sold-out product, and hear once when it is back", async () => {
  // The first in a real browser, on a phone.
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } }), at = "http://south.localhost:3100/gh/en"; page.setDefaultTimeout(10_000)
  await page.goto(`${at}/products/drill`); await page.getByRole("link", { name: "Tell me when it is back" }).first().click(); await page.waitForURL(/\/wanted\?/); await checked(page, "ask")
  await page.getByLabel("Your name").fill("Ama Private"); await page.getByLabel("Email").first().fill("ama@example.test"); await page.getByRole("button", { name: "Send my request" }).click()
  await page.waitForURL(/\/help\/talk\//); await page.getByText("We have your request and are looking into it.").waitFor(); await checked(page, "asked")
  const form = { missing: "back", product: "drill", variant: "variant_Drill", quantity: "2", name: "Esi", email: "esi@example.test" }
  const twice = await Promise.all([go("south", "/gh/en/wanted/send", form), go("south", "/gh/en/wanted/send", form)]); expect(twice.some((x) => x.to.includes("/help/talk/"))).toBe(true)
  const { to } = await go("south", "/gh/fr/wanted/send", { ...form, name: "Yao", email: "yao@example.test", buyer: "wholesale", quantity: "20", place: "Kumasi", by: "2030-01-15" }); expect((await go("south", to)).body).toContain("Nous avons votre demande")
  const gone = await go("south", "/gh/en/wanted/send", { ...form, name: "Left", email: "left@example.test" }), leaving = gone.to.split("?")[0]!
  expect((await go("south", `${leaving}/leave`, { x: "" })).to).toContain("/help/talk/"); expect((await go("south", leaving)).body).toContain("You told us that you don’t need this any more")

  expect(await wants("south")).toMatchObject([{ title: "Drill", people: 3, pieces: 23, step: "asked" }]); expect(await wants("north")).toEqual([])
  // Staff hear of the first, without a name, and not of everybody else who waits for the same.
  const notes = mailsTo(HOSTS.south.desk); expect(notes).toHaveLength(1); expect(notes[0]).not.toMatch(/Ama|example\.test/); expect(mailsTo("example.test")).toEqual([])

  // Whoever buys, in a real browser.
  const person = board.lobby.person("Adjoa Buyer"); expect((await platform.call("POST", "/staff", { name: "Adjoa Buyer", person: person.id, shops: [{ shop: id.south, role: "manager" }] })).status).toBe(201)
  const staff = await board.signIn(person), context = await browser.newContext({ viewport: { width: 390, height: 844 } }); await context.addCookies([...staff.jar].map(([name, value]) => ({ name, value, url: ORIGIN })))
  const desk = await context.newPage(), errors: string[] = []; desk.on("pageerror", (e) => errors.push(e.message)); desk.setDefaultTimeout(10_000)
  await desk.goto(`${ORIGIN}/admin/wants`); await desk.getByRole("link", { name: "Drill" }).waitFor(); expect(await desk.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  if (process.env.PICTURES) { await desk.screenshot({ path: `${process.env.PICTURES}/wants.png`, fullPage: true }); await desk.setViewportSize({ width: 1280, height: 900 }); await desk.screenshot({ path: `${process.env.PICTURES}/wants-pc.png`, fullPage: true }) }
  await desk.getByRole("link", { name: "Drill" }).click(); await desk.getByLabel("Material Request in ERPNext, if you made one").fill("MAT-MR-2026-00001"); await desk.getByLabel("Expected on, if you know it").fill("2030-01-10"); await desk.getByRole("button", { name: "We are buying it" }).click(); await desk.getByText("No other wish waits for a decision").waitFor()
  if (process.env.PICTURES) await desk.screenshot({ path: `${process.env.PICTURES}/want-pc.png`, fullPage: true })
  await desk.setViewportSize({ width: 390, height: 844 }); expect(await desk.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390); if (process.env.PICTURES) await desk.screenshot({ path: `${process.env.PICTURES}/want.png`, fullPage: true })
  expect(errors).toEqual([]); await page.reload(); await page.getByText("We are buying it.").waitFor(); await page.getByText("January 10, 2030").waitFor()

  expect(board.kept("select distinct sku from wants")).toEqual(["DR-18"]) // For ERPNext, exactly as Medusa has it.
  back.state.more = [goods("Drill", "DR-18", 5)]
  const letters = await until("three emails", () => { const all = ["ama", "esi", "yao"].map((x) => mailsTo(`${x}@example.test`)); return all.every((x) => x.length > 0) && all }, 70)
  expect(letters[0]![0]).toContain("Drill is back in our shop"); expect(letters[0]![0]).toContain("http://south.localhost:3100/gh/en/products/drill?v=variant_Drill"); expect(letters[2]![0]).toContain("Drill est de retour"); expect(letters[2]![0]).toContain("/gh/fr/products/drill")
  await new Promise((r) => setTimeout(r, 17_000)); for (const x of ["ama", "esi", "yao"]) expect(mailsTo(`${x}@example.test`), x).toHaveLength(1); expect(mailsTo("left@example.test")).toEqual([])
  expect(await wants("south")).toEqual([]); expect(await wants("south", "over")).toMatchObject([{ title: "Drill", step: "here" }])
  // Now it can be bought, so nobody is asked to wait.
  expect((await go("south", "/gh/en/wanted/send", form)).to).toContain("/products/drill"); expect((await go("south", "/gh/en/products/drill")).body).not.toContain("Tell me when it is back")
}, 150_000)

it("a product the shop never had: asked for, written down for somebody on the phone, bought, and both hear of it", async () => {
  expect((await go("north", "/shop/gh/en/search?q=mixer")).body).toContain("Ask us to get it")
  // Only something like it: the customer sees that, and can ask all the same.
  const like = (await go("north", "/shop/gh/en/search?q=drill+zzyzx")).body; expect(like).toContain("/products/drill"); expect(like).toContain("Ask us to get it"); expect((await go("north", "/shop/gh/en/search?q=drill")).body).not.toContain("Ask us to get it")
  const { to } = await go("north", "/shop/gh/en/wanted/send", { missing: "new", what: "Cement mixer, 120 litres", quantity: "1", name: "Kojo", email: "kojo@example.test", message: "For a building site" }); expect(to).toContain("/help/talk/")
  const [w] = await wants("north"); expect(w).toMatchObject({ title: "Cement mixer, 120 litres", people: 1 })
  const at = `/shops/${id.north}/wants`; expect((await platform.call("POST", at, { into: w!.id, quantity: 1, channel: "phone", name: "Adwoa", email: "adwoa@example.test" })).status).toBe(200)
  // ERPNext has given it a number, and later the shop sells it.
  expect((await platform.call("POST", `${at}/${w!.id}`, { do: "set", step: "coming", code: "MX-120", title: w!.title })).status).toBe(200)
  await new Promise((r) => setTimeout(r, 4000)); expect(mailsTo("kojo@example.test")).toEqual([])
  back.state.more.push(goods("Mixer", "MX-120", 2))
  await until("both emails", () => mailsTo("kojo@example.test").length > 0 && mailsTo("adwoa@example.test").length > 0); expect(mailsTo("kojo@example.test")[0]).toContain("our shop has it now"); expect(mailsTo("kojo@example.test")[0]).not.toContain("is back"); expect(mailsTo("kojo@example.test")[0]).toContain("http://company.localhost:4000/shop/gh/en/products/mixer")
  expect(await wants("south")).toEqual([])
}, 90_000)

it("says of an outside business's goods whose they are, so that ERPNext never hears of them", async () => {
  const pot = goods("Pot", "ver_5f40f03e-10e9-42af-bc2a-09993f1a76cd", 0); back.state.more = [Object.assign(pot, { metadata: { core: { offer: "off_1", place: "plc_1", seller: "Kofi Pots" } } })]; Object.assign(pot.variants[0]!, { metadata: { core: { code: "KP-7" } } })
  await until("the pot", async () => (await go("south", "/gh/en/products/pot")).body.includes("Tell me when it is back"))
  for (const more of [{ missing: "back", variant: "variant_Pot" }, { missing: "version", what: "A red one" }] as Record<string, string>[]) expect((await go("south", "/gh/en/wanted/send", { ...more, product: "pot", quantity: "1", name: "Efe", email: "efe@example.test" })).to).toContain("/help/talk/")
  expect(await wants("south")).toMatchObject([{ title: "Pot", code: "KP-7", outside: true }, { title: "Pot: A red one", outside: true }])
}, 60_000)

it("a form with something wrong keeps what was typed, and without the dashboard the request goes to staff by email", async () => {
  const wrong = await go("south", "/gh/en/wanted/send", { missing: "new", what: "", name: "Kojo", email: "kojo@example.test" }); expect(wrong.to).toContain("error=want_details"); expect((await go("south", wrong.to)).body).toContain("Please say what you need")
  mail.state.mails = []; board.kept("alter table wants rename to gone")
  try {
    const { to } = await go("south", "/gh/en/wanted/send", { missing: "new", what: "A ladder", quantity: "2", name: "Kojo", email: "kojo@example.test" }); expect(to).toContain("/wanted?sent="); expect((await go("south", to)).body).toContain("We have your request")
    const [whole] = mailsTo(HOSTS.south.desk); expect(whole).toContain("> A ladder"); expect(whole).toMatch(/Reply-To: kojo@example\.test/i)
  } finally { board.kept("alter table gone rename to wants") }
  await platform.call("PATCH", `/shops/${id.south}`, { support: { wanted: false }, _status: "published" })
  await until("it is switched off", async () => (await go("south", "/gh/en/wanted")).status === 404); expect((await go("south", "/gh/en/wanted/send", { missing: "new", what: "x", name: "K", email: "k@example.test" })).status).toBe(404)
}, 60_000)
