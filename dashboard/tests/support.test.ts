// The built shop, the built dashboard and a pretend mail service together, with two shops side by side: from a customer's question to the answer in their mailbox and on their own page.
import { type ChildProcess, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Browser, chromium } from "playwright-core"
import { afterAll, beforeAll, expect, it } from "vitest"
import { mailbox } from "../../tests/web/mail.mjs"
import { medusa } from "../../tests/web/medusa.mjs"
import { KEY, ORIGIN, PORT, startDashboard } from "./start"

const SHOP = 3391, BACK = 4991, MAIL = 9476, FROM = "orders@shop.test", PASSWORD = "test-only-mail-password"
const HOSTS = { north: { host: "north-host.localhost:3100", origin: "http://company.localhost:4000", desk: "help@north.test" }, south: { host: "south.localhost:3100", origin: "http://south.localhost:3100", desk: "help@south.test" } }
type Name = keyof typeof HOSTS
/** With TEST_BACKEND=1 too: the back end sends the answers itself, and the shop's server nothing but its notices. */
const MESSAGES = Boolean(process.env.TEST_MESSAGES)
const senders = (): Record<string, string> => ({ NODE_EXTRA_CA_CERTS: mail.ca, HELP_LINK_KEY: createHash("sha256").update("typed|test-only").digest("hex"), MAIL_PASSWORDS: `north=${PASSWORD} south=${PASSWORD}`,
  MAIL_SENDERS: JSON.stringify(Object.fromEntries(Object.entries({ north: "http://company.localhost:4000/shop", south: "http://south.localhost:3100" }).map(([key, address]) => [key, { name: key, address, host: "localhost", port: MAIL, from: FROM, answerTo: HOSTS[key as Name].desk }]))) })
let board: Awaited<ReturnType<typeof startDashboard>>, shop: ChildProcess, back: ReturnType<typeof medusa>, mail: ReturnType<typeof mailbox>, browser: Browser, platform: Awaited<ReturnType<typeof board.signIn>>
const id = {} as Record<Name, number>
const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/[\u00a0\u202f]/g, " ").replaceAll("&#x27;", "'")
const words = (raw: string) => raw.replace(/\r\n\.\./g, "\r\n.").replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
/** A customer without scripts. North stands behind a website that adds its key and takes "/shop" as it is. */
const go = (name: Name, path: string, form?: Record<string, string>) => new Promise<{ status: number; to: string; body: string }>((done, fail) => {
  const data = form && new URLSearchParams(form).toString(), { host, origin } = HOSTS[name]
  const r = request({ host: "127.0.0.1", port: SHOP, path, method: form ? "POST" : "GET", headers: { host, "user-agent": "storefront-test", ...(name === "north" ? { "x-edge-key": "edge" } : {}), ...(data ? { origin, "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
    let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: (res.headers.location ?? "").replace(origin, ""), body: plain(body) }))
  }); r.on("error", fail); r.end(data)
})
const until = async <T>(what: string, look: () => T | undefined | false | Promise<T | undefined | false>, seconds = 25): Promise<T> => { for (let i = 0; i < seconds * 5; i++) { const x = await look(); if (x) return x; await new Promise((r) => setTimeout(r, 200)) } throw new Error(`Never came: ${what}`) }
const mailsTo = (to: string) => mail.state.mails.filter((m) => m.to.includes(to)).map((m) => words(m.raw))

beforeAll(async () => {
  mail = mailbox(MAIL, FROM, PASSWORD); back = medusa(BACK, "http://pay.localhost:9922"); board = await startDashboard(MESSAGES ? senders() : {}); platform = await board.signIn(board.owner)
  const file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json"), shops = JSON.parse(readFileSync("../config/test.json", "utf8"))
  // The shop's server has the mailbox. The dashboard switches the help page and its list on.
  for (const s of shops) if (s.id in HOSTS) Object.assign(s, { orderEmails: { host: "localhost", port: MAIL, from: FROM, passwordEnv: "MAIL_PASSWORD" }, returnRequests: true, quoteRequests: true })
  writeFileSync(file, JSON.stringify(shops))
  for (const s of (await platform.call("GET", "/shops?draft=true&depth=0")).body.docs) {
    if (!(s.key in HOSTS)) continue
    id[s.key as Name] = s.id
    const a = await platform.call("PATCH", `/shops/${s.id}`, { selling: { ratesUrl: null }, look: { email: HOSTS[s.key as Name].desk }, support: { on: true, answerHours: 24, list: true }, _status: "published" }); expect(a.status, JSON.stringify(a.body)).toBe(200)
  }
  shop = spawn("node", ["../.next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca,
    MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: ORIGIN, SETTINGS_KEY: KEY } })
  await until("the help page", async () => (await go("south", "/gh/en/help").catch(() => null))?.body.includes("within 24 hours"))
  browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), // The shop was built for port 3100; it runs on another one here.
    args: ["--no-sandbox", `--host-resolver-rules=MAP north-host.localhost:3100 127.0.0.1:${SHOP}, MAP south.localhost:3100 127.0.0.1:${SHOP}`] })
}, 120_000)
afterAll(async () => { await browser?.close(); shop?.kill(); back?.server.close(); mail?.server.close(); await board?.stop() })

it("a question reaches the shop's own staff, and the answer the customer, on their page and by email", async () => {
  const form = { topic: "product", product: "paint", name: "Ama Private", email: "ama@example.test", message: "Is it for walls?\nMy number is a secret." }
  const [one, two] = await Promise.all([go("south", "/gh/en/help/send", form), go("south", "/gh/en/help/send", form)])
  const to = [one.to, two.to].find((x) => x.includes("/help/talk/"))!; expect(to, `${one.to} ${two.to}`).toBeTruthy()
  // Once more, a moment later: the same conversation, and no second email.
  expect((await go("south", "/gh/en/help/send", form)).to).toContain("/help/talk/")
  const mine = await go("south", to), page = to.split("?")[0]!, ref = /<strong>([2-9A-Z]{8})<\/strong>/.exec(mine.body)![1]!
  expect(mine.body).toContain("We have your message"); expect(mine.body).toContain("Is it for walls?"); expect(mine.body).toMatch(/noindex/); expect(page).not.toContain(ref)
  // The notice says that something waits, and nothing about who or what.
  const [note, ...more] = mailsTo(HOSTS.south.desk); expect(more).toEqual([]); expect(note).toContain(`${ORIGIN}/admin/requests?shop=south&request=${ref}`); expect(note).not.toMatch(/Ama|ama@|walls|secret/); expect(mailsTo(HOSTS.north.desk)).toEqual([])
  expect((await platform.call("GET", `/shops/${id.north}/requests`)).body.list).toEqual([])

  // Somebody of the shop answers in a real browser.
  const person = board.lobby.person("Kofi Helper"); expect((await platform.call("POST", "/staff", { name: "Kofi Helper", person: person.id, shops: [{ shop: id.south, role: "support" }] })).status).toBe(201)
  await platform.call("POST", "/ready-answers", { shop: id.south, name: "Walls", words: "It is for walls inside and outside." })
  const staff = await board.signIn(person), context = await browser.newContext({ viewport: { width: 390, height: 844 } }); await context.addCookies([...staff.jar].map(([name, value]) => ({ name, value: value, url: ORIGIN })))
  const desk = await context.newPage(), errors: string[] = []; desk.on("pageerror", (e) => errors.push(e.message)); desk.setDefaultTimeout(10_000)
  await desk.goto(`${ORIGIN}/admin/requests`); await desk.getByRole("link", { name: ref }).click(); await desk.getByText("Ama Private").first().waitFor()
  expect(await desk.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  if (process.env.PICTURES) await desk.screenshot({ path: `${process.env.PICTURES}/request.png`, fullPage: true })
  // Grey buttons say what is missing, until it is there.
  const why = desk.getByText("Write your words first."); expect(await why.isVisible()).toBe(true); expect(await desk.getByRole("button", { name: "Keep as a note for staff" }).isDisabled()).toBe(true)
  await desk.getByLabel("Put in a ready-made answer").selectOption({ label: "Walls" }); await why.waitFor({ state: "hidden" }); await desk.getByRole("button", { name: "Send answer" }).click(); await desk.getByText("Answered").first().waitFor(); expect(errors).toEqual([])
  if (process.env.PICTURES) { await desk.setViewportSize({ width: 1280, height: 900 }); await desk.screenshot({ path: `${process.env.PICTURES}/request-pc.png`, fullPage: true }); await desk.goto(`${ORIGIN}/admin/requests?view=answered`); await desk.screenshot({ path: `${process.env.PICTURES}/requests-pc.png`, fullPage: true }) }

  const [letter] = await until("the answer by email", () => { const all = mailsTo("ama@example.test"); return all.length > 0 && all })
  expect(letter).toContain("It is for walls inside and outside."); expect(letter).toMatch(/Reply-To: .*help@south\.test/i); expect(letter).not.toContain("Kofi")
  const link = new URL(/http:\/\/south\.localhost:3100\/gh\/en\/help\/talk\/[\w-]+/.exec(letter!)![0]).pathname, open = await go("south", link)
  expect(open.body).toContain("We have answered."); expect(open.body).toContain("Did this help you?")
  // Who sent it: the back end's queue has it, or was never used.
  if (process.env.TEST_BACKEND) expect(board.kept("select count(*) from messages.mails where state = 'sent'")).toEqual([MESSAGES ? "1" : "0"])
  // It goes out once, however often the shop looks.
  await new Promise((r) => setTimeout(r, 16_000)); expect(mailsTo("ama@example.test")).toHaveLength(1)
  expect((await go("south", `${link}/write`, { message: " " })).to).toContain("error=talk_empty")
  await go("south", `${link}/rate`, { helped: "yes" }); expect((await go("south", link)).body).toContain("Thank you for telling us.")
  await go("south", `${link}/write`, { message: "And for wood?" }); const after = (await go("south", link)).body; expect(after).toContain("And for wood?"); expect(after).toContain("Our staff will answer you here.")
  expect(mailsTo(HOSTS.south.desk)).toHaveLength(2)
  // The customer's page in a real browser, on a phone: nothing sticks out, and nothing stands in the way of people with a disability.
  const phone = await browser.newPage({ viewport: { width: 360, height: 780 } }); await phone.goto(`http://south.localhost:3100${link}`); await phone.addScriptTag({ content: readFileSync("../node_modules/axe-core/axe.min.js", "utf8") }).catch(() => phone.evaluate(readFileSync("../node_modules/axe-core/axe.min.js", "utf8")))
  if (process.env.PICTURES) await phone.screenshot({ path: `${process.env.PICTURES}/talk.png`, fullPage: true })
  expect(await phone.evaluate(async () => (await (window as unknown as { axe: { run: (on: Document, how: object) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.map((v) => `${v.id}: ${v.nodes[0]!.html}`))).toEqual([])
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  // The link opens nothing in the other shop, and neither does a made-up one or the number alone.
  for (const [name, path] of [["north", link.replace("/gh", "/shop/gh")], ["south", `${link.slice(0, -4)}AAAA`], ["south", `/gh/en/help/talk/${ref}`]] as const) { const x = await go(name, path); expect(x.status, path).toBe(404); expect(x.body).not.toContain("walls") }
}, 90_000)

it("a question in the other shop stays there, and a customer who reads French gets French", async () => {
  const { to } = await go("north", "/shop/tg/fr/help/send", { topic: "delivery", name: "Yao", email: "yao@example.test", message: "Livrez-vous à Tema ?" }), mine = await go("north", to)
  expect(mine.body).toContain("Nous avons reçu votre message"); const ref = /<strong>([2-9A-Z]{8})<\/strong>/.exec(mine.body)![1]!
  expect((await platform.call("GET", `/shops/${id.south}/requests`)).body.list.map((r: { ref: string }) => r.ref)).not.toContain(ref); expect((await platform.call("GET", `/shops/${id.south}/requests/${ref}`)).status).toBe(404)
  mail.state.how = "refuse"
  const seen = (await platform.call("GET", `/shops/${id.north}/requests/${ref}`)).body.list.at(-1).id; expect((await platform.call("POST", `/shops/${id.north}/requests/${ref}`, { do: "answer", words: "Oui, demain.", seen }, { origin: ORIGIN })).status).toBe(200)
  // The mail service says no: staff see it, and send it again once it works.
  const failed = await until("the failed email", async () => { const m = (await platform.call("GET", `/shops/${id.north}/requests/${ref}`)).body.list.at(-1); return m.mail === "failed" && m }); mail.state.how = "take"
  expect((await platform.call("POST", `/shops/${id.north}/requests/${ref}`, { do: "again", message: failed.id })).status).toBe(200)
  const [letter] = await until("the French answer", () => { const all = mailsTo("yao@example.test"); return all.length > 0 && all }); expect(letter).toContain("Bonjour Yao"); expect(letter).toContain("http://company.localhost:4000/shop/tg/fr/help/talk/")
}, 60_000)

it("a request to return stands in the same list, with how far it is", async () => {
  process.env.SESSION_SECRET = "test-only"; const { sealOrder } = await import("@/lib/order-link")
  const order = "order_back1", link = `/gh/en/order/${sealOrder({ id: "south" }, order)}/return`
  back.state.orders.set(order, { id: order, display_id: 77, created_at: new Date().toISOString(), email: "esi@example.test", currency_code: "ghs", total: 40, shipping_total: 0, payment_status: "captured", fulfillment_status: "delivered", items: [{ id: "l1", variant_id: "variant_1", product_id: "prod_1", product_title: "Paint", variant_title: "4L", product_handle: "paint", thumbnail: null, quantity: 2, unit_price: 20, total: 40 }] })
  const { to } = await go("south", `${link}/send`, { "r.l1": "1", reason: "faulty", note: "The lid is broken" }); expect(to).toContain("/help/talk/")
  const mine = await go("south", to); expect(mine.body).toContain("Please keep the goods until we answer."); expect(mine.body).toContain("The lid is broken"); const ref = /<strong>([2-9A-Z]{8})<\/strong>/.exec(mine.body)![1]!
  const at = `/shops/${id.south}/requests/${ref}`; expect((await platform.call("GET", at)).body).toMatchObject({ kind: "return", stage: "asked", order: "77", orderOwn: true, email: "esi@example.test" })
  await platform.call("POST", at, { do: "stage", to: "refunded" }); expect((await go("south", to.split("?")[0]!)).body).toContain("We have paid you back.")
})

it("a request for a price stands in the same list, with what staff need and nothing they alone may know", async () => {
  mail.state.mails = []
  const form = { "q.variant_1": "500", name: "Efua Buyer", business: "Efua Builders", tin: "C0009", email: "efua@example.test", phone: "+233 20 000 0009", town: "Kumasi", note: "By March.", p: "1.500" }
  const [one, two] = await Promise.all([go("south", "/gh/en/quote/send", form), go("south", "/gh/en/quote/send", form)])
  const to = [one.to, two.to].find((x) => x.includes("/help/talk/"))!; expect(to, `${one.to} ${two.to}`).toBeTruthy()
  const mine = await go("south", to), ref = /<strong>([2-9A-Z]{8})<\/strong>/.exec(mine.body)![1]!
  expect(mine.body).toContain("500 × Paint"); expect(mine.body).toContain("Nothing is ordered here."); expect(mine.body).not.toMatch(/En stock|vérifié/)
  const { body } = await platform.call("GET", `/shops/${id.south}/requests/${ref}`)
  expect(body).toMatchObject({ kind: "quote", state: "waiting", stage: null, name: "Efua Buyer", email: "efua@example.test", phone: "+233 20 000 0009", product: "paint" })
  const said = body.list[0].words; for (const x of ["500 × Paint", "Prix dans la boutique pour cette quantité", "Efua Builders", "C0009", "Kumasi", "By March."]) expect(said).toContain(x)
  expect(said).not.toMatch(/connecté|vérifié/); expect((await platform.call("GET", `/shops/${id.south}/requests`)).body.list.filter((r: { kind: string }) => r.kind === "quote")).toHaveLength(1)
  // The mailbox hears that something waits, not who or how much.
  const [note, ...more] = mailsTo(HOSTS.south.desk); expect(more).toEqual([]); expect(note).toContain(ref); // The mail server's own random number may hold any digits.
  expect(note!.replace(/^Message-ID:.*$/m, "")).not.toMatch(/Efua|500|Kumasi/)
  // What the list has no room for goes by email, whole.
  mail.state.mails = []; const long = "Efua ".repeat(27).trim()
  expect((await go("south", "/gh/en/quote/send", { ...form, name: long })).to).toContain("/quote?sent="); const [whole] = mailsTo(HOSTS.south.desk); expect(whole).toContain(long); expect(whole).toContain("500 × Paint")
  if (process.env.PICTURES) for (const [name, jar, url, width] of [["quote-talk", [], `http://south.localhost:3100${to}`, 390], ["quote-desk", [...platform.jar], `${ORIGIN}/admin/requests?shop=south&request=${ref}`, 1280]] as const) {
    const c = await browser.newContext({ viewport: { width, height: 900 } }); await c.addCookies(jar.map(([n, value]) => ({ name: n, value, url: ORIGIN }))); const p = await c.newPage(); await p.goto(url); await p.screenshot({ path: `${process.env.PICTURES}/${name}.png`, fullPage: true }); await c.close()
  }
}, 60_000)

it("when the dashboard is away the whole message goes to staff by email, and nobody hears that it was lost", async () => {
  mail.state.mails = []; board.kept("alter table requests rename to gone")
  try {
    const { to } = await go("south", "/gh/en/help/send", { topic: "other", name: "Kojo", email: "kojo@example.test", message: "Are you open on Sunday?" }); expect(to).toContain("/help?sent=")
    const [whole] = mailsTo(HOSTS.south.desk); expect(whole).toContain("> Are you open on Sunday?"); expect(whole).toMatch(/Reply-To: kojo@example\.test/i)
    mail.state.mails = []; expect((await go("south", "/gh/en/quote/send", { "q.variant_1": "7", name: "Kojo", business: "", tin: "", email: "kojo@example.test", phone: "+233 20 000 0001", town: "Tema", note: "" })).to).toContain("/quote?sent="); expect(mailsTo(HOSTS.south.desk)[0]).toContain("7 × Paint")
  } finally { board.kept("alter table gone rename to requests") }
})
