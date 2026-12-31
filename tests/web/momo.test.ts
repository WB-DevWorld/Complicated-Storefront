// Mobile Money that the customer sends by hand: the order first, the money after it, and staff who say whether it came.
import { afterAll, beforeAll, expect, it } from "vitest"
import { sealOrder } from "@/lib/order-link"
import { mailbox } from "./mail.mjs"
import { site, startShop, visitor } from "./start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
const FROM = "orders@shop.test", PASSWORD = "test-only-mail-password", MOMO = "pp_momo_momo", page = "/shop/gh/en"
let shop: Awaited<ReturnType<typeof startShop>>, mail: ReturnType<typeof mailbox>
beforeAll(async () => {
  mail = mailbox(9465, FROM, PASSWORD)
  shop = await startShop({
    record: { payments: [{ provider: "pp_matlao-paystack_paystack", label: { en: "Card", fr: "Carte" }, hosts: ["pay.localhost:9922"] }, { provider: MOMO, label: { en: "Mobile Money from your phone", fr: "Mobile Money depuis votre téléphone" } }], orderEmails: { host: "localhost", port: 9465, from: FROM, passwordEnv: "MAIL_PASSWORD" } },
    env: { MAIL_PASSWORD: PASSWORD, NODE_EXTRA_CA_CERTS: mail.ca },
  })
})
afterAll(async () => { await shop?.stop(); mail.server.close() })

type Go = ReturnType<typeof visitor>
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(500)])
const plain = (html: string) => html.replaceAll("<!-- -->", "")
const last = () => [...shop.back.state.orders.keys()].at(-1)!
/** Nothing here may ever say these before staff confirmed the money. */
const PAID = /Paid|Thank you|Your payment is confirmed/
let someone = 0
async function toPay(go: Go) {
  const email = `ama${++someone}@example.test`
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Mensah", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  return email
}
/** An order that waits for its money, and the address of its page. */
async function ordered(go = visitor()) {
  const email = await toPay(go)
  expect((await go(`${page}/checkout/start`, { provider: MOMO, total: "170" })).to).toBe(`${site}${page}/order`)
  const { to } = await go(`${page}/order`), id = last()
  expect(to).toMatch(new RegExp(`^${site}${page}/order/[\\w-]+/pay$`))
  return { go, email, id, here: to!, state: shop.back.state.momo.get(id)! }
}
function proof(id = "ABC1234567", file: Buffer | null = PNG, name = "shot.png") {
  const form = new FormData()
  form.set("transaction_id", id)
  if (file) form.set("screenshot", new File([new Uint8Array(file)], name, { type: "image/png" }))
  return form
}

it("says before the button that the order isn't paid by pressing it", async () => {
  const go = visitor(); await toPay(go)
  const { body } = await go(`${page}/checkout/pay`)
  expect(body).toContain("Mobile Money from your phone"); expect(body).toContain("it is not paid yet")
})

it("makes the order, says what to send where and how long there is, and never that it is paid", async () => {
  const { go, email, id, here } = await ordered(), { status, body, headers } = await go(here), said = plain(body)
  expect(status).toBe(200); expect(headers["cache-control"]).toContain("no-store"); expect(headers["referrer-policy"]).toBe("strict-origin")
  for (const words of ["Now send the money", "it is not paid yet", "GH₵170.00", "0200000000", "Test Account", "Test Network", "Transaction ID", "We never ask for your PIN", "The order then ends by itself"]) expect(said).toContain(words)
  expect(said).toMatch(/until <strong>\d{1,2}:\d{2}/)
  expect(said).not.toMatch(PAID)
  // The link may be passed on: it says nothing about the person, and holds no order id.
  for (const kept of [email, "1 Test Street", "20 000 0000", "Mensah", id]) expect(body, kept).not.toContain(kept)
  // Coming back to the shop's order page leads here again, and the basket is empty.
  expect((await go(`${page}/order`)).to).toMatch(/\/pay$/); expect((await go(`${page}/basket`)).body).not.toContain("GH₵170.00")
  // The order's own link says it too, in any browser.
  const link = plain((await visitor()(here.replace(/\/pay$/, ""))).body)
  expect(link).toContain("Not confirmed yet"); expect(link).toContain("/pay\""); expect(link).not.toMatch(PAID)
})

it("writes one email, which says that the order isn't paid and leads to the page", async () => {
  const { go, email, here } = await ordered()
  await go(here); await go("/shop/payment/return")
  const mine = () => mail.state.mails.filter((m) => m.to.includes(email))
  await expect.poll(() => mine().length).toBe(1)
  const words = mine()[0]!.raw.replace(/=\r\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (x: string) => Buffer.from(x.replace(/=/g, ""), "hex").toString())
  expect(words).toContain("It is not paid yet"); expect(words).not.toContain("Thank you"); expect(words).toMatch(/\/order\/[\w-]+\/pay/)
})

it("gives the same order when the button is pressed twice", async () => {
  const go = visitor(); await toPay(go)
  const cart = go.jar.get("sf_north_cart_gh")!, form = { provider: MOMO, total: "170" }
  await go(`${page}/checkout/start`, form)
  const id = last(), count = shop.back.state.orders.size
  // The second press left before the first answer came.
  go.jar.set("sf_north_cart_gh", cart)
  expect((await go(`${page}/checkout/start`, form)).to).toBe(`${site}${page}/order`)
  expect(shop.back.state.orders.size).toBe(count); expect(last()).toBe(id)
})

it("takes the transaction ID and the picture, and then waits for staff", async () => {
  const { go, here, state } = await ordered()
  expect((await go(`${here}/sent`, proof(" mp24 1225.1234 A1 "))).to).toBe(here)
  expect(state.status).toBe("submitted"); expect(state.transaction_id).toBe("MP241225.1234A1"); expect(Buffer.from(state.proof, "base64").equals(PNG)).toBe(true)
  const said = plain((await go(here)).body)
  for (const words of ["We are checking your payment", "Do not pay again", "We will check it by 9:30 am tomorrow.", "34A1"]) expect(said).toContain(words)
  // Whoever has the link can't read the whole ID, send another proof or see it as paid.
  expect(said).not.toContain("MP241225"); expect(said).not.toContain("screenshot\""); expect(said).not.toMatch(PAID)
  expect((await go(`${here}/sent`, proof("OTHER12345"))).to).toBe(here); expect(state.transaction_id).toBe("MP241225.1234A1")
  expect(shop.log()).not.toContain("MP241225")
})

it("says what is wrong with a proof, and keeps the order waiting", async () => {
  const first = await ordered(); await first.go(`${first.here}/sent`, proof("USED123456"))
  const { go, here, state } = await ordered(), sent = async (form: FormData) => (await go(`${here}/sent`, form)).to
  for (const [form, code, words] of [
    [proof("12"), "id", "does not look like a transaction ID"], [proof("<b>123456"), "id", ""], [proof("ABC1234567", null), "shot", "choose a screenshot"], [proof("ABC1234567", Buffer.from("<svg>not a picture</svg>")), "shot", ""],
    [proof("ABC1234567", Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)])), "large", "larger than 3 MB"], [proof("ABC1234567", Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)])), "large", ""], [proof("used 123456"), "used", "already used for another order"],
  ] as const) {
    const to = await sent(form)
    expect(new URL(to!, site).href).toBe(`${here}?error=momo_${code}`)
    if (words) expect((await go(to!)).body).toContain(words)
  }
  expect(state.status).toBe("awaiting_payment")
  // Medusa is away for a moment: the customer hears that nothing arrived.
  shop.back.state.down = true
  try { expect(await sent(proof())).toBe(`${here}?error=momo_unsent`) } finally { shop.back.state.down = false }
  // Another website can't send it.
  expect((await go(`${here}/sent`, proof(), { origin: "http://evil.test" })).status).toBe(403)
})

it("gives 15 more minutes once, and only near the end", async () => {
  const { go, here, state } = await ordered(), offered = async () => (await go(here)).body.includes("/pay/longer")
  expect(await offered()).toBe(false); await go(`${here}/longer`, {}); expect(state.extended).toBe(false)
  state.ends = Date.now() + 200_000
  expect(await offered()).toBe(true); expect((await go(`${here}/longer`, {})).to).toBe(here)
  expect(state.extended).toBe(true); expect(state.ends - Date.now()).toBeGreaterThan(1_000_000)
  state.ends = Date.now() + 200_000; expect(await offered()).toBe(false)
})

it("says paid only once staff have confirmed it", async () => {
  const { go, here, id, state } = await ordered()
  await go(`${here}/sent`, proof("CONFIRM123"))
  state.status = "confirmed"; shop.back.state.orders.get(id).payment_status = "captured"
  expect((await go(here)).body).toContain("Your payment is confirmed")
  expect((await go(`${page}/order`)).body).toContain("Thank you. We have your order.")
  expect(plain((await go(here.replace(/\/pay$/, ""))).body)).toContain("<strong>Paid</strong>")
})

it("doesn't say that an order is being prepared after staff stopped it and gave the money back", async () => {
  const { go, here, id, state } = await ordered(), link = here.replace(/\/pay$/, "")
  state.status = "confirmed"; shop.back.state.orders.get(id).payment_status = "refunded"
  expect((await go(here)).to).toBe(link)
  const { body } = await go(link); expect(body).toContain("Refunded"); expect(body).not.toContain("We are preparing your order")
})

it("says when staff could not confirm it, with their reason as plain words, and lets the customer order again", async () => {
  const { go, here, id, state } = await ordered()
  await go(`${here}/sent`, proof("REJECT1234"))
  Object.assign(state, { status: "rejected", reason: "No money <b>came</b> with this ID" }); shop.back.state.orders.get(id).payment_status = "canceled"
  const { body } = await go(here)
  expect(body).toContain("We could not confirm your payment"); expect(body).toContain("No money &lt;b&gt;came&lt;/b&gt; with this ID"); expect(body).toContain("/basket/add"); expect(body).toContain("wa.me/"); expect(body).not.toMatch(PAID)
  expect((await go(`${page}/order`)).to).toMatch(/\/pay$/)
})

it("never asks for money once the time is up or the order is cancelled", async () => {
  for (const stop of [(s: { ends: number }) => { s.ends = Date.now() - 1000 }, (s: { status: string }) => { s.status = "expired" }, (_: unknown, id: string) => { shop.back.state.orders.get(id).payment_status = "canceled" }]) {
    const { go, here, id, state } = await ordered(); stop(state, id)
    const { body } = await go(here)
    expect(body).toContain("This order was cancelled"); expect(body).not.toContain("0200000000"); expect(body).not.toContain("transaction_id"); expect(body).not.toMatch(PAID)
  }
})

it("asks nobody to send money without a number to send it to", async () => {
  const { go, here, state } = await ordered(); state.account = null
  expect((await go(here)).body).toContain("Please don’t send money")
})

it("opens nothing for a wrong link, or for an order paid another way", async () => {
  const go = visitor(), wrong = `${page}/order/${"x".repeat(60)}`
  expect((await go(`${wrong}/pay`)).to).toBe(`${site}${wrong}`); expect((await go(`${wrong}/pay/sent`, proof())).to).toBe(`${site}${wrong}`); expect((await go(`${wrong}/pay/longer`, {})).to).toBe(`${site}${wrong}`)
  shop.back.state.orders.set("order_card", { id: "order_card", display_id: 9, created_at: new Date().toISOString(), email: "a@example.test", currency_code: "ghs", total: 1, shipping_total: 0, items: [], payment_status: "captured" })
  const link = `${page}/order/${sealOrder({ id: "north" }, "order_card")}`
  expect((await go(`${link}/pay`)).to).toBe(`${site}${link}`)
})

it("goes back to the basket when the goods are gone, and says so when Medusa is silent", async () => {
  const go = visitor(); await toPay(go)
  shop.back.state.few = true
  try { expect((await go(`${page}/checkout/start`, { provider: MOMO, total: "170" })).to).toBe(`${site}${page}/basket?error=stock`) } finally { shop.back.state.few = false }
  const { body } = await go(`${page}/waiting?for=order`)
  expect(body).toContain("Nothing has to be paid yet"); expect(body).not.toContain("If you have paid")
})
