// Asking for a price for many pieces: from the basket and the quick order, as an email to the shop's staff.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { mailbox } from "./mail.mjs"
import { APP, site, startShop, visitor } from "./start"

const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", DESK = "help@north.test", page = "/shop/gh/en"
const north = JSON.parse(readFileSync("config/test.json", "utf8"))[0]
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>, nr = 0
beforeAll(async () => {
  mail = mailbox(9465, FROM, PASSWORD)
  // The second shop has the switch and no email, so it has nowhere to send a request.
  shop = await startShop({ record: { quoteRequests: true, brand: { ...north.brand, email: DESK }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD" } }, second: { quoteRequests: true }, env: { MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca } })
})
afterAll(async () => { await shop?.stop(); mail?.server.close() })
const kind = (id: string, title: string, stock: number, amount?: number) => ({ id, title, sku: id.toUpperCase(), manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [], prices: amount ? [{ amount, currency_code: "ghs", min_quantity: null, max_quantity: null, price_list_id: null, rules_count: 0 }, { amount: 30, currency_code: "ghs", min_quantity: 100, max_quantity: null, price_list_id: null, rules_count: 0 }] : [], calculated_price: amount ? { calculated_amount: amount, currency_code: "ghs" } : null })
beforeEach(() => {
  Object.assign(mail.state, { how: "take", tries: 0, mails: [] })
  Object.assign(shop.back.state, { calls: [], more: [{ id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], metadata: { company_name: "Seller Ltd" }, categories: [], variants: [kind("variant_b4", "Small", 3, 40), kind("variant_b20", "Large", 0, 40), kind("variant_b50", "Huge", 0)] }] })
})
const plain = (html: string) => html.replace(/<!-- -->/g, "")
const words = (raw: string) => raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
const who = () => ({ name: "Ama Mensah", business: "Ama Builders", tin: "C0001", email: `ama${++nr}@example.test`, phone: "+233 20 000 0000", town: "Kumasi", note: "By March.\nIn stock then: 9999" })
const boxes = (html: string) => [...html.matchAll(/<input[^>]*name="(q\.[^"]+)"[^>]*>/g)].map((m) => [m[1]!, m[0].match(/ value="(\d+)"/)?.[1]])

it("leads from the basket to a form with the same goods, which takes more than there are in stock", async () => {
  const go = visitor()
  await go(`${page}/basket/add`, { variant: "variant_b4", quantity: "2" })
  const link = plain((await go(`${page}/basket`)).body).match(/href="([^"]*\/quote\?p=[^"]+)"/)![1]!
  expect(link).toBe(`${page}/quote?p=b4.2`)
  shop.back.state.calls = []
  const { body } = await go(link)
  expect(boxes(body)).toEqual([["q.variant_b4", "2"]]); expect(body).toMatch(/noindex/)
  expect(plain(body)).toContain("Price today, each: GH₵40.00"); expect(mail.state.mails).toHaveLength(0)
  const me = who(), done = await go(`${page}/quote/send`, { ...me, "q.variant_b4": "500", p: "b4.2" })
  expect(done.to).toContain("/quote?sent=")
  const thanks = plain((await go(done.to!)).body); expect(thanks).toContain("We have your request"); const number = thanks.match(/Q-[0-9A-F]{8}/)![0]
  expect(mail.state.mails).toHaveLength(1)
  const { to, raw } = mail.state.mails[0]!, all = words(raw)
  expect(to).toEqual([DESK]); expect(raw).toMatch(new RegExp(`Reply-To: ${me.email.replace(".", "\\.")}`, "i"))
  expect(all).toContain(number); expect(all).toContain("500 × Bucket, Small, VARIANT_B4")
  // The price for that many, not for one.
  expect(all).toContain("for this many, each: GH₵30.00. In stock then: 3"); expect(all).toContain("> Business name (optional): Ama Builders")
  expect(all).toContain("> In stock then: 9999"); expect(all).toContain("not confirmed")
  // Nothing changed in Medusa, and no log knows who asked.
  expect(shop.back.state.calls.filter((c) => c.method !== "GET")).toEqual([])
  expect(shop.log()).not.toContain(me.email); expect(shop.log()).not.toContain("Ama Mensah")
})

it("takes what is sold out or has no price yet, from the quick order too", async () => {
  const body = plain((await visitor()(`${page}/quick-order?list=${encodeURIComponent("VARIANT_B20, 40")}`)).body)
  expect(body).toContain(`href="${page}/quote?p=b20.40"`)
  const form = plain((await visitor()(`${page}/quote?p=b20.40-b50.7-gone.1`)).body)
  expect(boxes(form)).toEqual([["q.variant_b20", "40"], ["q.variant_b50", "7"]]); expect(form).toContain("No price yet"); expect(form).toContain("left out: 1")
  expect((await visitor()(`${page}/quote/send`, { ...who(), "q.variant_b50": "7" })).to).toContain("sent=")
  expect(words(mail.state.mails[0]!.raw)).toContain("No price in the shop. In stock then: 0")
})

it("leads there from a product, also one that is sold out", async () => {
  const link = (html: string) => plain(html).match(/<p class="ask-price"><a[^>]*href="([^"]+)"/)?.[1]
  const { body } = await visitor()(`${page}/products/bucket?v=variant_b20`), to = link(body)
  expect(body).not.toContain('id="buy"'); expect(to).toBe(`${page}/quote?p=b20.1`); expect((await visitor()(to!)).status).toBe(200)
  expect(link((await visitor()("/gh/en/products/paint", undefined, { port: APP, host: "south.localhost:3100" })).body), "without an email to send it with").toBeUndefined()
})
it("ends the price steps where wholesale begins, at the price the basket charges", async () => {
  const rows = (html: string) => plain(html).match(/<tbody>.*?<\/tbody>/s)![0].split("</tr>").slice(0, -1).map((r) => r.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
  const at = async (metadata: object, to = "/shop/gh/en") => {
    const more = shop.back.state.more as { variants: object[] }[]; more[0]!.variants[0] = { ...more[0]!.variants[0], metadata }
    return (await visitor()(`${to}/products/bucket?v=variant_b4`)).body
  }
  const before = rows(await at({})); expect(before.at(-1)).toBe("100 or more GH₵30.00")
  const body = await at({ cetech_wholesale_from: 250 })
  expect(rows(body)).toEqual([...before.slice(0, -1), "100 – 249 GH₵30.00", "250 or more GH₵30.00 or ask for a wholesale price"])
  expect(plain(body)).toContain(`href="${page}/quote?p=b4.250"`)
  expect(rows(await at({ cetech_wholesale_from: "250" }))).toEqual(before)
})
it("sends one email for the same form twice, and says so when nothing went out", async () => {
  const go = visitor(), form = { ...who(), "q.variant_b4": "10" }
  const first = (await go(`${page}/quote/send`, form)).to!, second = (await go(`${page}/quote/send`, form)).to!
  expect(mail.state.mails).toHaveLength(1)
  const numbers = await Promise.all([first, second].map(async (x) => (await go(x)).body.match(/Q-[0-9A-F]{8}/)![0])); expect(numbers[0]).toBe(numbers[1])
  mail.state.how = "refuse"
  const other = visitor(), lost = { ...who(), "q.variant_b4": "11" }, back = (await other(`${page}/quote/send`, lost)).to!
  expect(back).toBe(`${site}${page}/quote?p=b4.11&error=quote_failed`)
  const again = plain((await other(back)).body)
  expect(again).toContain("Your request was not sent"); expect(again).toContain("What you wrote is still here"); expect(again).toContain('value="Ama Builders"'); expect(again).toContain("By March.")
  // What was typed is in this browser only, and not to be read there.
  // A long word: sealed text is random letters, and a word as short as "Ama" turned up in it by chance.
  for (const kept of other.jar.values()) { expect(kept).not.toContain("Builders"); expect(Buffer.from(kept, "base64url").toString("latin1")).not.toContain("Builders") }
  expect((await visitor()(back)).body).not.toContain("Ama Builders")
  mail.state.how = "take"; expect((await other(`${page}/quote/send`, lost)).to).toContain("sent="); expect(other.jar.has("sf_north_quote")).toBe(false)
})

it("sends nothing for a wrong form, a made-up product or a sixth request of one address", async () => {
  const go = visitor(), good = { ...who(), "q.variant_b4": "10" }
  const says = async (form: Record<string, string>) => (await go(`${page}/quote/send`, form)).to!.match(/error=(\w+)/)?.[1]
  for (const wrong of [{ email: "no" }, { phone: "abc" }, { name: " " }, { town: "" }, { note: "x".repeat(1001) }]) expect(await says({ ...good, ...wrong })).toBe("quote_details")
  for (const many of ["0", "", "-1", "1.5", "1e9", "x"]) expect(await says({ ...good, "q.variant_b4": many, p: "b4.2" }), many).toBe("quote_goods")
  expect(await says({ ...good, "q.variant_none": "1" })).toBe("quote_gone"); expect(await says({ ...good, "q.<b>": "1" })).toBe("quote_goods")
  expect(mail.state.mails).toHaveLength(0)
  for (let i = 1; i <= 5; i++) expect(await says({ ...good, "q.variant_b4": String(i) })).toBeUndefined()
  expect(await says({ ...good, "q.variant_b4": "6", email: good.email.replace("@", "+other@") })).toBe("quote_enough"); expect(mail.state.mails).toHaveLength(5)
  expect((await go(`${page}/quote/send`, good, { origin: "https://evil.test" })).status).toBe(403)
  // A link somebody made up shows no request that never was.
  expect((await go(`${page}/quote?sent=Q-12345678`)).body).not.toContain("We have your request")
})

it("keeps what was typed when Medusa is silent, and works where nobody can pay online", async () => {
  const go = visitor()
  shop.back.state.down = true
  let back: string
  try { back = (await go(`${page}/quote/send`, { ...who(), "q.variant_b4": "10" })).to! } finally { shop.back.state.down = false }
  expect(back).toBe(`${site}${page}/quote?p=b4.10&error=no_answer`); expect((await go(back)).body).toContain('value="Ama Builders"')
  const page2 = plain((await visitor()("/shop/tg/fr/quote?p=b4.200")).body)
  expect(page2).toContain("Demander un prix"); expect(boxes(page2)).toEqual([["q.variant_b4", "200"]])
  expect((await visitor()("/shop/tg/fr/quote/send", { ...who(), "q.variant_b4": "200" })).to).toContain("sent=")
  expect(words(mail.state.mails[0]!.raw)).toContain("fr, TG")
})

it("is not there without an email to send it with, and the basket doesn't mention it", async () => {
  const south = { port: APP, host: "south.localhost:3100", origin: "http://south.localhost:3100" }
  expect((await visitor()("/gh/en/quote?p=b4.1", undefined, south)).status).toBe(404)
  expect((await visitor()("/gh/en/quote/send", { ...who(), "q.variant_b4": "1" }, south)).status).toBe(404)
})
