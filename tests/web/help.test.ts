// The help page: how to reach the shop, the questions its own pages answer, and a message that reaches its staff.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { mailbox } from "./mail.mjs"
import { APP, site, startShop, visitor } from "./start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", DESK = "help@north.test", SOUTH = "bonjour@south.test"
const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8")), by = { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD" }
const says = (text: string) => [{ kind: "paragraph", text: [{ text }] }]
const pages = [{ name: "returns", title: { en: "Returns" }, body: { en: [{ kind: "questions", questions: [{ ask: "Can I send paint back?", answer: says("Unopened tins, yes.") }, { ask: "Who pays the driver?", answer: says("You do, in cash.") }] }] } },
  { name: "gone", title: { en: "Old" }, until: "2026-01-01T09:00:00.000Z", body: { en: [{ kind: "questions", questions: [{ ask: "An old question?", answer: says("Over.") }] }] } }]
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>
beforeAll(async () => {
  mail = mailbox(9465, FROM, PASSWORD)
  shop = await startShop({ record: { support: { answerHours: 4 }, brand: { ...north.brand, email: DESK }, orderEmails: by, content: { pages } }, second: { support: {}, brand: { ...south.brand, email: SOUTH }, orderEmails: by }, env: { MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca } })
})
afterAll(async () => { await shop?.stop(); mail?.server.close() })
beforeEach(() => { Object.assign(mail.state, { how: "take", tries: 0, mails: [] }) })

const page = "/shop/gh/en", there = { port: APP, host: "south.localhost:3100" }
const plain = (html: string) => html.replace(/<!-- -->/g, "").replace(/[\u00a0\u202f]/g, " ")
// A line that begins with a dot travels with two.
const words = (raw: string) => raw.replace(/\r\n\.\./g, "\r\n.").replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
let n = 0
const asks = (more: Record<string, string> = {}) => ({ topic: "delivery", name: "Ama", email: `ama${++n}@example.test`, phone: "", message: "Do you bring it to Tema?\nOrder number 1, sent from the order’s own page.", ...more })

it("shows how to reach the shop, what its pages answer, and what it promises", async () => {
  const { status, body } = await visitor()(`${page}/help`), all = plain(body)
  expect(status).toBe(200); expect(all).toContain("How can we help?"); expect(all).toContain("We answer within 4 hours."); expect(all).toContain("wa.me/233000000000"); expect(all).toContain(DESK.split("@")[0]!)
  expect(all).toContain("Can I send paint back?"); expect(all).toContain("Unopened tins, yes."); expect(all).toContain(`href="${page}/pages/returns"`); expect(all).not.toContain("An old question?"); expect(body).toMatch(/noindex, follow/)
  const found = plain((await visitor()(`${page}/help?q=DRIVER+cash`)).body); expect(found).toContain("Who pays the driver?"); expect(found).not.toContain("Can I send paint back?")
  expect(plain((await visitor()(`${page}/help?q=elephant`)).body)).toContain("No question fits these words")
  // The footer leads there.
  expect((await visitor()(page)).body).toContain(`href="${page}/help"`)
})

it("sends a question about a product to staff, with the product and a way to answer", async () => {
  const go = visitor(), way = plain((await go(`${page}/products/paint`)).body).match(/href="(\/shop\/gh\/en\/help\?product=paint)#write"/)![1]!
  const form = plain((await go(way)).body); expect(form).toContain("About this product:"); expect(form).toContain('name="product" value="paint"'); expect(form).toContain('value="product" selected')
  const sent = (await go(`${page}/help/send`, asks({ topic: "product", product: "paint", email: "kofi@example.test", phone: "+233 20 111 2222" }))).to!
  const done = plain((await go(sent)).body); expect(done).toContain("We have your message"); expect(done).not.toContain("<textarea")
  expect(mail.state.mails).toHaveLength(1)
  const { to, raw } = mail.state.mails[0]!, all = words(raw)
  expect(to).toEqual([DESK]); expect(raw).toMatch(/Reply-To: kofi@example\.test/i); expect(raw).not.toContain("Auto-Submitted")
  for (const said of ["Paint", `${site}${page}/products/paint`, "Your name: Ama", "https://wa.me/233201112222", "> Do you bring it to Tema?", "> Order number 1, sent from", "The customer reads: en"]) expect(all).toContain(said)
})

it("knows which order it is from the order's own page, and says when a number was only typed", async () => {
  const id = "order_help1", go = visitor()
  shop.back.state.orders.set(id, { id, display_id: 903, created_at: new Date().toISOString(), email: "ama@example.test", currency_code: "ghs", total: 290, shipping_total: 50, items: [], payment_status: "captured", fulfillment_status: "not_fulfilled" })
  const order = plain((await go(`${page}/order/${sealOrder({ id: "north" }, id)}`)).body), way = order.match(/href="([^"]+\/help\?o=[^"#]+)#write"/)![1]!
  expect(way).not.toContain(id)
  const form = plain((await go(way)).body), o = form.match(/name="o" value="([^"]+)"/)![1]!
  expect(form).toContain("<strong>903</strong>"); expect(form).not.toContain("ama@example.test")
  await go(`${page}/help/send`, asks({ topic: "order", o })); await go(`${page}/help/send`, asks({ topic: "order", number: "#904" })); await go(`${page}/help/send`, asks({ topic: "order", o: `${o}x`, number: "905" }))
  const [own, typed, forged] = mail.state.mails.map((m) => words(m.raw))
  expect(own).toContain("Order number 903, sent from the order’s own page."); expect(own).not.toContain(id)
  expect(typed).toContain("Order number 904, typed by the customer. Nobody has checked"); expect(forged).toContain("Order number 905, typed by the customer.")
})

it("sends nothing that can't be answered, and keeps what was typed for its writer alone", async () => {
  const go = visitor()
  for (const bad of [{ topic: "" } as Record<string, string>, { topic: "money" }, { name: " " }, { email: "" }, { email: "ama" }, { email: "a@b.test,c@d.test" }, { email: "", phone: "12" }, { message: " " }, { message: "x".repeat(2001) }]) expect((await go(`${page}/help/send`, asks(bad))).to, JSON.stringify(bad)).toContain("error=help_details")
  const to = (await go(`${page}/help/send`, asks({ topic: "", message: "Still here?" }))).to!, back = plain((await go(to)).body)
  expect(back).toContain("Still here?"); expect(back).toContain("What you wrote is still here"); expect(plain((await visitor()(to)).body)).not.toContain("Still here?")
  // Never "we have it" unless the mail service said so.
  for (const how of ["busy", "refuse", "cut"]) { mail.state.how = how; mail.state.mails = []; expect((await go(`${page}/help/send`, asks())).to, how).toContain("error=help_failed") }
  expect(plain((await go(`${page}/help?sent=yes`)).body)).not.toContain("We have your message")
  Object.assign(mail.state, { how: "take", mails: [] })
  expect((await go(`${page}/help/send`, asks(), { origin: "https://evil.test" })).status).toBe(403)
  // A program that fills in the hidden box is told nothing, and nobody is written to.
  expect((await go(`${page}/help/send`, asks({ website: "https://spam.test" }))).to).toContain("sent="); expect(mail.state.mails).toHaveLength(0)
  // The same form twice is one message. Many from one person are too many.
  const same = asks(); await go(`${page}/help/send`, same); await go(`${page}/help/send`, same); expect(mail.state.mails).toHaveLength(1)
  for (let i = 0; i < 7; i++) expect((await go(`${page}/help/send`, { ...same, message: `More ${i}` })).to).toContain("sent=")
  expect((await go(`${page}/help/send`, { ...same, message: "One more" })).to).toContain("error=help_enough"); expect([...go.jar.keys()].join()).toContain("help")
})

it("keeps two shops apart: each one's messages, words and orders are its own", async () => {
  const go = visitor(), mine = plain((await visitor()("/gh/en/help", undefined, there)).body)
  expect(mine).toContain("How can we help?"); expect(mine).not.toContain("Can I send paint back?"); expect(mine).not.toContain("We answer within")
  // A sealed order of the first shop means nothing in the second.
  const { sealHelpOrder } = await import("@/lib/help"), o = sealHelpOrder({ id: "north" } as never, { id: "order_help1", display_id: 903 })
  expect(plain((await visitor()(`/gh/en/help?o=${o}`, undefined, there)).body)).not.toMatch(/(?<![\w-])903(?![\w-])/)
  // Without the website in front, whose cookies start.ts expects.
  expect((await go("/gh/en/help/send", asks({ o }), { ...there, origin: "http://south.localhost:3100" }).catch((e) => { throw e })).to).toMatch(/^http:\/\/south\.localhost:3100\/gh\/en\/help\?sent=/)
  expect(mail.state.mails).toHaveLength(1); expect(mail.state.mails[0]!.to).toEqual([SOUTH]); const all = words(mail.state.mails[0]!.raw)
  // Its staff read French, and its customer English.
  expect(all).toContain("Le client lit : en"); expect(all).not.toMatch(/(?<![\w-])903(?![\w-])/)
})

it("is in French too", async () => { expect(plain((await visitor()("/shop/tg/fr/help")).body)).toContain("Nous répondons en moins de 4 heures.") })
