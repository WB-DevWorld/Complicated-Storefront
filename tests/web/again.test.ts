// What a customer can do with a basket and an order besides paying: send the basket to somebody, buy an order again, and ask to return something.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { mailbox } from "./mail.mjs"
import { APP, site, startShop, visitor } from "./start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", DESK = "help@north.test"
const north = JSON.parse(readFileSync("config/test.json", "utf8"))[0]
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>
beforeAll(async () => {
  mail = mailbox(9465, FROM, PASSWORD)
  shop = await startShop({ record: { shareBasket: true, buyAgain: true, returnRequests: true, brand: { ...north.brand, email: DESK }, orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD" } }, env: { MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca } })
})
afterAll(async () => { await shop?.stop(); mail?.server.close() })

const page = "/shop/gh/en"
const kind = (id: string, title: string, stock: number) => ({ id, title, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } })
const bucket = { id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], metadata: { company_name: "Seller Ltd" }, categories: [], variants: [kind("variant_b4", "Small", 3), kind("variant_b20", "Large", 0)] }
beforeEach(() => { Object.assign(shop.back.state, { more: [bucket], calls: [] }) })
const plain = (html: string) => html.replace(/<!-- -->/g, "")
const changes = () => shop.back.state.calls.filter((c) => c.method !== "GET").map((c) => c.path)
const fields = (html: string) => [...html.matchAll(/<input[^>]*name="(q\.[^"]+)"[^>]*>/g)].map((m) => [m[1]!, m[0].match(/ value="(\d+)"/)?.[1] ?? ""])
const lines = (n = -1) => [...shop.back.state.carts.values()].at(n)!.lines.map((l: { variant: string; quantity: number }) => [l.variant, l.quantity])

it("sends a basket as a link that puts the same goods in another person's own basket", async () => {
  const worker = visitor()
  await worker(`${page}/basket/add`, { variant: "variant_1", quantity: "10" })
  const basket = (await worker(`${page}/basket`)).body, link = basket.match(/readOnly="" value="([^"]+)"/i)![1]!
  expect(link).toBe(`${site}${page}/basket/shared?p=1.10`)
  // The same link in the message for WhatsApp, with the shop's name.
  const chat = new URL(basket.match(/href="(https:\/\/wa\.me\/\?text=[^"]+)"/)![1]!).searchParams.get("text")!
  expect(chat).toBe(`Products picked at North Tools: ${link}`)
  shop.back.state.calls = []
  const payer = visitor(), { status, body, headers } = await payer(link)
  expect(status).toBe(200); expect(plain(body)).toContain("Products picked for you"); expect(body).toMatch(/noindex, nofollow/)
  // Opening it, as a chat's preview does, changes nothing and keeps nothing.
  expect(changes()).toEqual([]); expect(payer.jar.size).toBe(0); expect(headers["set-cookie"]).toBeUndefined()
  expect(fields(body)).toEqual([["q.variant_1", "10"]])
  const before = shop.back.state.carts.size
  expect((await payer(`${page}/basket/add`, Object.fromEntries(fields(body)))).to).toBe(`${site}${page}/basket`)
  expect(shop.back.state.carts.size).toBe(before + 1); expect(lines()).toEqual([["variant_1", 10]])
  expect((await payer(`${page}/basket`)).body).toContain("GH₵1,100.00")
  // The worker's basket is still theirs, and still full.
  expect((await worker(`${page}/basket`)).body).toContain("GH₵1,100.00")
})

it("keeps what the payer has already, and says so first", async () => {
  const payer = visitor()
  await payer(`${page}/basket/add`, { variant: "variant_1", quantity: "1" })
  const { body } = await payer(`${page}/basket/shared?p=b4.2`)
  expect(plain(body)).toContain("Your basket already has products in it")
  expect(lines()).toEqual([["variant_1", 1]])
  await payer(`${page}/basket/add`, Object.fromEntries(fields(body)))
  expect(lines()).toEqual([["variant_1", 1], ["variant_b4", 2]])
})

it("shows today's price and stock, and names what can't be had", async () => {
  const body = plain((await visitor()(`${page}/basket/shared?p=1.2-b4.9-b20.1-old.1`)).body)
  expect(body).toContain("GH₵120.00"); expect(body).toContain("Left in stock: 3")
  expect(fields(body).map(([n]) => n)).toEqual(["q.variant_1", "q.variant_b4"])
  expect(body.match(/Can’t be ordered now.*?<\/ul>/s)![0]).toMatch(/Bucket, Large.*A product that is no longer sold here/s)
  // Nothing left at all: no button to press.
  const none = (await visitor()(`${page}/basket/shared?p=b20.1`)).body
  expect(none).not.toContain("Put these in my basket")
})

it("takes no link it did not make, asks Medusa nothing for it, and shows nothing of it", async () => {
  shop.back.state.calls = []
  for (const p of ["", "1.0", "1.2-1.2", "../carts/cart_1.1", "<script>.1", "x".repeat(4000)]) {
    const { status, body } = await visitor()(`${page}/basket/shared?p=${encodeURIComponent(p)}`)
    expect(status).toBe(200); expect(body, p.slice(0, 20)).toContain("This link is not complete")
  }
  expect(shop.back.state.calls.filter((c) => c.path.includes("variants"))).toEqual([])
})

it("says it in French, and where nobody can pay", async () => {
  expect((await visitor()("/shop/tg/fr/basket/shared?p=1.1")).body).toContain("Des produits choisis pour vous")
})

it("is not there in a shop that did not switch it on", async () => {
  const other = { port: APP, host: "south.localhost:3100" }
  expect((await visitor()("/gh/en/basket/shared?p=1.1", undefined, other)).status).toBe(404)
})

const line = (variant_id: string, product_id: string, name: string, kind: string, quantity: number) => ({ id: `ordli_${variant_id}`, variant_id, product_id, product_title: name, variant_title: kind, product_handle: "x", thumbnail: null, quantity, unit_price: 1, total: quantity })
let last = 0
function placed(items: object[], more: object = {}) {
  const id = `order_again${++last}`
  shop.back.state.orders.set(id, { id, display_id: 800 + last, created_at: new Date().toISOString(), email: "ama@example.test", currency_code: "ghs", total: 290, shipping_total: 50, items, payment_status: "captured", fulfillment_status: "not_fulfilled", ...more })
  return `${page}/order/${sealOrder({ id: "north" }, id)}`
}
const again = (html: string) => plain(html).match(/<section class="again">.*?<\/section>/s)?.[0] ?? ""
const hidden = (html: string) => [...html.matchAll(/type="hidden" name="(q\.[^"]+)" value="(\d+)"/g)].map((m) => [m[1]!, m[2]!])

it("puts what an order had in the basket again, as far as it is there, and names the rest", async () => {
  const link = placed([line("variant_1", "prod_1", "Paint", "4L", 2), line("variant_b4", "prod_b", "Bucket", "Small", 5), line("variant_b20", "prod_b", "Bucket", "Large", 1), line("variant_x", "prod_gone", "Old brush", "Old brush", 1)])
  const go = visitor(), part = again((await go(link)).body)
  expect(part).toContain("Bucket, Large: can&#x27;t be ordered now"); expect(part).toContain("Old brush: can&#x27;t be ordered now")
  expect(part).toContain("Bucket, Small: only 3 (you ordered 5)"); expect(part).not.toContain("Paint")
  expect(hidden(part)).toEqual([["q.variant_1", "2"], ["q.variant_b4", "3"]])
  expect(go.jar.size).toBe(0)
  expect((await go(`${page}/basket/add`, Object.fromEntries(hidden(part)))).to).toBe(`${site}${page}/basket`)
  expect(lines()).toEqual([["variant_1", 2], ["variant_b4", 3]])
  // Today's price, and not the order's.
  expect((await go(`${page}/basket`)).body).toContain("GH₵240.00")
})

it("has no button when nothing of the order is left, and adds up two lines of one kind", async () => {
  expect(again((await visitor()(placed([line("variant_b20", "prod_b", "Bucket", "Large", 1)]))).body)).not.toContain("<button")
  // Two lines of one kind are one, with both quantities.
  expect(hidden(again((await visitor()(placed([line("variant_1", "prod_1", "Paint", "4L", 2), { ...line("variant_1", "prod_1", "Paint", "4L", 1), id: "other" }]))).body))).toEqual([["q.variant_1", "3"]])
  // A product that was deleted has no number in the order any more.
  const deleted = (await visitor()(placed([{ ...line("variant_1", "prod_1", "Paint", "4L", 2), variant_id: null, product_id: null }]))).body
  expect(again(deleted)).toContain("Paint, 4L: can&#x27;t be ordered now"); expect(deleted).toContain("Order number")
})

it("has no such button in a country where nobody can pay", async () => {
  const link = placed([line("variant_1", "prod_1", "Paint", "4L", 2)]).replace("/gh/en/", "/tg/fr/")
  const { body } = await visitor()(link)
  expect(body).toContain("Numéro de commande"); expect(body).not.toContain("Acheter à nouveau")
})

const two = () => [line("variant_1", "prod_1", "Paint", "4L", 2), line("variant_b4", "prod_b", "Bucket", "Small", 5)]
const words = (raw: string) => raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
const fresh = (how = "take") => Object.assign(mail.state, { how, tries: 0, mails: [] })
const wish = { "r.ordli_variant_1": "1", "r.ordli_variant_b4": "0", reason: "damaged", condition: "opened", note: "The tin leaks.\nReason: refund me" }

it("tells staff what somebody wants to return, and says that the request has arrived", async () => {
  fresh(); const link = placed(two()), number = 800 + last, go = visitor()
  expect(plain((await go(link)).body)).toContain(`href="${link}/return"`)
  const form = await go(`${link}/return`), page = plain(form.body)
  expect(form.headers["cache-control"]).toContain("no-store"); expect(form.headers["referrer-policy"]).toBe("strict-origin"); expect(page).toContain("noindex")
  expect(page).toMatch(/name="r\.ordli_variant_1"[^>]*max="2"|max="2"[^>]*name="r\.ordli_variant_1"/); expect(page).not.toContain("ama@example.test"); expect(mail.state.mails).toHaveLength(0)
  const sent = (await go(`${link}/return/send`, wish)).to!
  const done = plain((await go(sent)).body); expect(done).toContain("We have your request"); expect(done).toContain("Nothing is decided yet"); expect(done).not.toContain("<select")
  expect(mail.state.mails).toHaveLength(1)
  const { to, raw } = mail.state.mails[0]!, all = words(raw)
  expect(to).toEqual([DESK]); expect(raw).toMatch(/Reply-To: ama@example\.test/i); expect(raw).not.toContain("Auto-Submitted"); expect(raw).not.toContain(`order_again${last}`)
  for (const said of [`Order number ${number}`, "1 / 2 × Paint, 4L", "It was damaged when it arrived", "How are the goods? Opened or used", "> The tin leaks.", "> Reason: refund me", "without signing in"]) expect(all).toContain(said)
  expect(all).not.toContain("Bucket")
  // The same form once more is the same request.
  expect((await go(`${link}/return/send`, wish)).to).toContain("sent="); expect(mail.state.mails).toHaveLength(1)
  // Two more for this order, and then people have to talk.
  for (const note of ["second", "third"]) expect((await go(`${link}/return/send`, { ...wish, note })).to).toContain("sent=")
  const enough = (await go(`${link}/return/send`, { ...wish, note: "fourth" })).to!
  expect(enough).toContain("error=return_enough"); expect(plain((await go(enough)).body)).toContain("several requests"); expect(mail.state.mails).toHaveLength(3)
  // Nothing was asked of Medusa but the order.
  expect(shop.back.state.calls.filter((c) => /return/.test(c.path))).toEqual([])
})

it("sends nothing that doesn't fit the order, and keeps what was typed", async () => {
  fresh(); const link = placed(two()), go = visitor()
  const bad = [{ note: "" }, { ...wish, "r.ordli_variant_1": "3" }, { ...wish, "r.ordli_variant_1": "1.5" }, { ...wish, "r.ordli_variant_1": "-1" }, { ...wish, "r.ordli_other": "1" }, { ...wish, reason: "money" }, { ...wish, reason: "" }, { ...wish, "r.ordli_variant_1": "0" }, { ...wish, note: "x".repeat(1001) }]
  for (const form of bad) expect((await go(`${link}/return/send`, form as Record<string, string>)).to, JSON.stringify(form)).toBe(`${site}${link}/return?error=return_details`)
  expect((await go(`${link}/return/send`, wish, { origin: "https://evil.test" })).status).toBe(403)
  await go(`${link}/return/send`, { ...wish, reason: "" })
  const again = plain((await go(`${link}/return?error=return_details`)).body); expect(again).toContain("The tin leaks."); expect(again).toMatch(/<option value="opened" selected/); expect(again).toContain("no more than you ordered")
  expect(mail.state.mails).toHaveLength(0)
  // Nobody can show the good news without having sent something.
  expect(plain((await go(`${link}/return?sent=yes`)).body)).not.toContain("We have your request")
})

it("never says that a request arrived when the mail service didn't say so", async () => {
  const link = placed(two()), go = visitor()
  for (const how of ["busy", "refuse", "cut"]) {
    fresh(how); const to = (await go(`${link}/return/send`, wish)).to!; expect(to, how).toContain("error=return_failed")
    const page = plain((await go(to)).body); expect(page).toContain("was not sent"); expect(page).toContain("The tin leaks."); expect(page).toContain("damaged\" selected"); expect(page).toContain("What you wrote is still here")
    // Only for who wrote it: somebody else with the same link sees an empty form.
    const other = plain((await visitor()(to)).body); expect(other).toContain("was not sent"); expect(other).not.toContain("The tin leaks."); expect(other).not.toContain("still here")
  }
  // A note that a browser has no room for, and the page says that it is gone.
  fresh("refuse"); const long = plain((await go((await go(`${link}/return/send`, { ...wish, note: "漏".repeat(1000) })).to!)).body)
  expect(long).toContain("too long to keep"); expect(long).not.toContain("still here"); expect(long).not.toContain("漏"); expect(long).toContain("damaged\" selected")
  // The failed ones don't count, so it goes out now, and nothing stays behind.
  fresh(); const sent = (await go(`${link}/return/send`, wish)).to!; expect(sent).toContain("sent="); expect(mail.state.mails).toHaveLength(1); expect([...go.jar.keys()].join()).not.toContain("return")
})

it("opens no return for a wrong link, an old order or a cancelled one", async () => {
  fresh(); const go = visitor(), id = `order_again${last}`
  for (const link of [`${page}/order/${sealOrder({ id: "south" }, id)}`, `${page}/order/${id}`, placed(two(), { created_at: "2025-01-01T00:00:00Z" })]) {
    expect((await go(`${link}/return`)).to, link).toBe(`${site}${link}`); await go(`${link}/return/send`, wish)
  }
  const off = placed(two(), { payment_status: "canceled" })
  expect(plain((await go(off)).body)).not.toContain("/return\""); expect(plain((await go(`${off}/return`)).body)).not.toContain("<select"); await go(`${off}/return/send`, wish)
  expect(mail.state.mails).toHaveLength(0)
  // This shop didn't switch it on.
  const other = { port: APP, host: "south.localhost:3100" }, theirs = `/gh/en/order/${sealOrder({ id: "south" }, `order_again${last - 1}`)}`
  expect((await go(`${theirs}/return`, undefined, other)).status).toBe(404); expect((await go(`${theirs}/return/send`, wish, { ...other, origin: "http://south.localhost:3100" })).status).toBe(404)
})

it("speaks French to the customer, and the shop's language to its staff", async () => {
  fresh(); const link = placed(two()).replace("/gh/en/", "/tg/fr/"), go = visitor()
  expect(plain((await go(`${link}/return`)).body)).toContain("Que voulez-vous retourner ?")
  expect(plain((await go((await go(`${link}/return/send`, wish)).to!)).body)).toContain("Nous avons reçu votre demande")
  const all = words(mail.state.mails[0]!.raw); expect(all).toContain("A customer asks to return goods"); expect(all).toContain("The customer reads: fr")
})
