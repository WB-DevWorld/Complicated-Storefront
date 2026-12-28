// What goes wrong around a payment, on CETECH Medusa's real code: answers that get lost, notices that come
// twice or all at once, and two shops on one Medusa. Only Paystack is pretend. Start Medusa with tests/real/medusa.sh first.
import { readFileSync } from "node:fs"
import http from "node:http"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { site, startShop, visitor } from "../web/start"
import { paystack } from "./paystack.mjs"
import { aPhone, admin, seed } from "./seed.mjs"

const url = process.env.MEDUSA_URL ?? "http://localhost:9000", page = "/shop/gh/en", south = "http://south.localhost:3100", WAY = 9930
const MOMO = "pp_momo_momo", provider = "pp_matlao-paystack_paystack"
const bank = paystack(9922, url, process.env.PAYSTACK_SECRET_KEY ?? "sk_test_ci_never_charges")
let shop: Awaited<ReturnType<typeof startShop>>, call: Awaited<ReturnType<typeof admin>>, way: http.Server
let ownVariant = "", otherVariant = "", otherHandle = "", lastVariant = "", lastOpen = "", lastByHand = ""

/** What happens on the way to Medusa. "lost": Medusa does it and its answer never arrives. "dead": nothing gets there. */
type Trouble = { kind: "lost" | "dead"; when: RegExp; times: number }
let trouble: Trouble | null = null
const hits: string[] = []

beforeAll(async () => {
  call = await admin(url)
  await seed(call)
  way = http.createServer((req, res) => {
    const name = `${req.method} ${req.url}`, now = trouble && trouble.times > 0 && trouble.when.test(name) ? trouble : null
    if (now) { now.times--; hits.push(name) }
    if (now?.kind === "dead") return void req.socket.destroy()
    const on = http.request(url + req.url, { method: req.method, headers: { ...req.headers, host: new URL(url).host } }, (r) => {
      if (now) { r.resume(); r.on("end", () => req.socket.destroy()) } else { res.writeHead(r.statusCode!, r.headers); r.pipe(res) }
    })
    on.on("error", () => req.socket.destroy()); req.pipe(on)
  }).listen(WAY)

  // A second shop with a sales channel, a key and a product of its own.
  const mark = `${Date.now()}`, { sales_channel: channel } = await call("/admin/sales-channels", "POST", { name: `South ${mark}` })
  const { api_key: key } = await call("/admin/api-keys", "POST", { title: `South ${mark}`, type: "publishable" })
  await call(`/admin/api-keys/${key.id}/sales-channels`, "POST", { add: [channel.id] })
  const [store] = (await call(`/admin/stock-locations?name=${encodeURIComponent("Consolidated Businesses store")}`)).stock_locations, [profile] = (await call("/admin/shipping-profiles?type=default")).shipping_profiles
  await call(`/admin/stock-locations/${store.id}/sales-channels`, "POST", { add: [channel.id] })
  const make = async (title: string, handle: string, channelId: string, stocked_quantity: number) => {
    const { product } = await call("/admin/products", "POST", { title, handle, status: "published", options: [{ title: "Size", values: ["One"] }], shipping_profile_id: profile.id, sales_channels: [{ id: channelId }], metadata: { company: "cb", company_name: "Consolidated Businesses" },
      variants: [{ title: "One", sku: handle, options: { Size: "One" }, manage_inventory: true, prices: [{ currency_code: "ghs", amount: 60 }] }] })
    const { variants: [v] } = await call(`/admin/products/${product.id}/variants?fields=id,inventory_items.inventory_item_id`)
    await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: store.id, stocked_quantity })
    return v.id as string
  }
  const own = (await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)).sales_channels[0]
  otherHandle = `south-only-${mark}`; otherVariant = await make(`South spade ${mark}`, otherHandle, channel.id, 50)
  lastVariant = await make(`Last piece ${mark}`, `last-piece-${mark}`, own.id, 1)
  lastOpen = await make(`Last open ${mark}`, `last-open-${mark}`, own.id, 1)
  lastByHand = await make(`Last by hand ${mark}`, `last-by-hand-${mark}`, own.id, 1)
  ownVariant = (await call("/admin/products?handle=angle-grinder&fields=variants.id")).products[0].variants[0].id

  const [north, second] = JSON.parse(readFileSync("config/test.json", "utf8"))
  shop = await startShop({
    real: { url: `http://127.0.0.1:${WAY}`, key: process.env.MEDUSA_KEY! },
    record: { medusa: { ...north.medusa, salesChannelId: own.id }, delivery: { riderRegions: ["Greater Accra"], mixedBy: "cb" }, payments: [...north.payments, { provider: MOMO, label: { en: "Send it yourself", fr: "Envoyer soi-même" } }] },
    second: { medusa: { ...second.medusa, salesChannelId: channel.id, shipsFrom: "gh" }, checkoutCountries: ["gh"], payments: north.payments },
    env: { SOUTH_KEY: key.token },
  })
}, 60_000)
afterAll(() => { shop?.stop(); bank.server.close(); way?.close(); way?.closeAllConnections() })
beforeEach(() => { trouble = null; hits.length = 0 })

type Go = ReturnType<typeof visitor>
const field = (html: string, name: string) => html.match(new RegExp(`name="${name}"[^>]*value="([^"]+)"`))?.[1] ?? ""
const someone = () => `kofi${Date.now()}${Math.floor(Math.random() * 1e6)}@example.test`
const count = async (go: Go) => JSON.parse((await go(`${page}/basket/count`)).body).count
const add = (go: Go, quantity = 1, variant = ownVariant) => go(`${page}/basket/add`, { variant, handle: "angle-grinder", quantity: String(quantity) })
async function toPay(go: Go, email: string, variant?: string) {
  await add(go, 1, variant)
  await go(`${page}/checkout/save-address`, { email, first_name: "Kofi", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  const { body } = await go(`${page}/checkout/delivery`)
  const option = body.split('name="option"').slice(1).find((part) => part.includes("Pick up"))!.match(/value="([^"]+)"/)![1]!
  await go(`${page}/checkout/save-delivery`, { option })
  return field((await go(`${page}/checkout/pay`)).body, "total")
}
const start = (go: Go, total: string) => go(`${page}/checkout/start`, { provider, total })
const refOf = (to?: string) => to!.split("/").pop()!
const back = (go: Go) => go("/shop/payment/return").then((r) => r.to)
type Order = { id: string; total: number; payment_status: string }
const ordersOf = async (email: string) => (await call(`/admin/orders?q=${encodeURIComponent(email)}&fields=id,total,payment_status`)).orders as Order[]
const stock = async () => (await call(`/admin/products?handle=angle-grinder&fields=variants.inventory_items.inventory.location_levels.reserved_quantity`)).products[0].variants[0].inventory_items[0].inventory.location_levels[0].reserved_quantity as number
const ORDER = `${site}${page}/order`, WAITING = `${site}${page}/waiting`

it("makes one order, and holds the stock once, when Paystack tells three times while the customer comes back in two tabs", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to), before = await stock()
  bank.pay(ref)
  const [first, second, ...told] = await Promise.all([back(go), back(go), bank.tell(ref), bank.tell(ref), bank.tell(ref)])
  expect(told.every((s) => s === 200)).toBe(true)
  // Whoever looked while another was at it may wait a moment. Nobody is told anything wrong.
  for (const to of [first, second]) expect([ORDER, WAITING]).toContain(to)
  await expect.poll(() => back(go), { timeout: 30_000, interval: 1000 }).toBe(ORDER)
  await bank.tell(ref)
  await new Promise((r) => setTimeout(r, 6000))
  expect(await ordersOf(email)).toMatchObject([{ total: Number(total) }])
  expect(await stock()).toBe(before + 1)
}, 60_000)

it("makes the order when a card was refused first and the customer then paid on the same page", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to)
  bank.fail(ref); bank.pay(ref)
  expect(await back(go)).toBe(ORDER); expect(await ordersOf(email)).toMatchObject([{ total: Number(total) }])
})

it.each(["comes back", "is told of by Paystack only", "changed the basket meanwhile"])("makes one paid order when the customer came to the shop between the refused card and the good one, and then %s", async (then) => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to)
  bank.fail(ref)
  if (then.startsWith("changed")) await add(go)
  else for (let i = 0; i < 2; i++) expect(await back(go)).toBe(WAITING)
  expect(await ordersOf(email)).toHaveLength(0)
  bank.pay(ref)
  if (!then.startsWith("comes")) await bank.tell(ref)
  if (!then.startsWith("is told")) expect(await back(go)).toBe(ORDER)
  await expect.poll(async () => (await ordersOf(email)).length, { timeout: 30_000, interval: 1000 }).toBe(1)
  await bank.tell(ref); expect(await back(go)).toBe(ORDER)
  expect(await ordersOf(email)).toMatchObject([{ total: Number(total), payment_status: "captured" }])
}, 60_000)

it("takes a Paystack that doesn't answer for unknown: no order, nothing changed, no second payment, and the order when it answers", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to)
  bank.pay(ref); bank.silence(true)
  try {
    expect(await back(go)).toBe(WAITING)
    expect((await go(`${page}/waiting`)).body).toContain("do not pay again")
    // The basket may be paid, so it isn't copied for a second payment.
    await add(go); expect(await count(go)).toBe(1)
  } finally { bank.silence(false) }
  await expect.poll(() => back(go), { timeout: 40_000, interval: 2000 }).toBe(ORDER)
  expect(await ordersOf(email)).toMatchObject([{ total: Number(total), payment_status: "captured" }])
}, 120_000)

it("gives the order to somebody who comes back from paying in another browser, by Paystack's own message", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to), other = visitor()
  bank.pay(ref); await bank.tell(ref)
  // A phone may open the way back in another browser. That one knows nothing, and must not say that nothing was paid.
  const to = await back(other); expect(to).toBe(`${site}/shop/payment/checking`)
  const { status, body } = await other(to!); expect(status).toBe(200); expect(body.includes("do not pay again")).toBe(true)
  // The order is made below, so this page never says that there is none.
  expect(body.includes("no order has been made")).toBe(false)
  await expect.poll(async () => (await ordersOf(email)).length, { timeout: 30_000, interval: 1000 }).toBe(1)
  // The browser it began in finds it too.
  expect(await back(go)).toBe(ORDER); expect(await ordersOf(email)).toMatchObject([{ total: Number(total) }])
}, 60_000)

it("shows the order in the end when the answer that made it got lost", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to)
  bank.pay(ref)
  trouble = { kind: "lost", when: /\/complete/, times: 1 }
  expect(await back(go)).toBe(WAITING); expect(hits).toHaveLength(1)
  const { body } = await go(`${page}/waiting`)
  expect(body).toContain("do not pay again"); expect(body).toContain("/payment/return")
  // The order is there already, and "Check again" finds it.
  expect(await ordersOf(email)).toHaveLength(1)
  expect(await back(go)).toBe(ORDER); expect(await ordersOf(email)).toHaveLength(1)
  expect(await count(go)).toBe(0)
})

it("doesn't start a second payment when the answer with the payment page got lost", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email)
  trouble = { kind: "lost", when: /payment-sessions/, times: 1 }
  expect((await start(go, total)).to).toContain("error=pay_no_answer"); expect(hits).toHaveLength(1)
  const { to } = await start(go, total), again = await start(go, total)
  expect(to).toContain("http://pay.localhost:9922/page/"); expect(again.to).toBe(to)
  bank.pay(refOf(to)); expect(await back(go)).toBe(ORDER)
  expect(await ordersOf(email)).toHaveLength(1)
})

it("keeps the basket through every step while Medusa is away, and goes on when it is back", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email)
  trouble = { kind: "dead", when: /./, times: Infinity }
  expect((await go(`${page}/checkout/save-address`, { email, first_name: "Kofi", last_name: "Test", phone: "+233 20 000 0000", address_1: "2 Other Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })).to).toContain("error=no_answer")
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_any" })).to).toContain("error=no_answer")
  expect((await start(go, total)).to).toContain("error=pay_no_answer")
  expect((await add(go)).to).toContain("error=no_answer")
  expect((await go(`${page}/basket/update`, { line: "any", remove: "1" })).to).toContain("error=no_answer")
  for (const step of ["basket", "checkout", "checkout/pay"]) { const r = await go(`${page}/${step}`); expect(r.body, step).not.toContain("Your basket is empty"); expect(r.to, step).toBeUndefined() }
  trouble = null
  expect(await count(go)).toBe(1)
  const ref = refOf((await start(go, total)).to); bank.pay(ref)
  expect(await back(go)).toBe(ORDER); expect(await ordersOf(email)).toMatchObject([{ total: Number(total) }])
}, 60_000)

it("changes nothing in a basket that may be paid while nobody can say whether it is", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), ref = refOf((await start(go, total)).to)
  bank.pay(ref)
  trouble = { kind: "dead", when: /\/complete/, times: 1 }
  expect((await add(go, 2)).to).toContain("error=no_answer"); expect(await count(go)).toBe(1)
  // Medusa answers again: the paid basket is an order, and what is added now starts a new one.
  await add(go, 2)
  expect(await ordersOf(email)).toMatchObject([{ total: Number(total) }]); expect(await count(go)).toBe(2)
})

it("gives one order for the last piece when two people pay for it at once, and doesn't tell the other that they have one", async () => {
  const buyers: { go: Go; email: string; ref: string }[] = []
  for (let i = 0; i < 2; i++) { const go = visitor(), email = someone(), total = await toPay(go, email, lastVariant); buyers.push({ go, email, ref: refOf((await start(go, total)).to) }) }
  buyers.forEach((b) => bank.pay(b.ref))
  await Promise.all(buyers.flatMap((b) => [back(b.go), bank.tell(b.ref)]))
  await expect.poll(async () => (await Promise.all(buyers.map((b) => ordersOf(b.email)))).flat().length, { timeout: 30_000, interval: 1000 }).toBe(1)
  const ends = await Promise.all(buyers.map(async (b) => ({ to: await back(b.go), orders: (await ordersOf(b.email)).length })))
  expect(ends.sort((a, b) => b.orders - a.orders)).toEqual([{ to: ORDER, orders: 1 }, { to: `${WAITING}?for=gone`, orders: 0 }])
  // It names the payment that has to be paid back, and nobody can press their way to paying for these goods again.
  const late = (await Promise.all(buyers.map(async (b) => ({ ...b, orders: (await ordersOf(b.email)).length })))).find((b) => !b.orders)!
  const { body } = await late.go(`${page}/waiting?for=gone`)
  expect(body).toContain(late.ref); expect(body).toContain("Last piece"); expect(body).not.toContain(`${page}/checkout/pay"`)
}, 60_000)

it("doesn't open the payment page again for somebody who hasn't paid when the last piece is gone, and lets them go on without it", async () => {
  const [first, second] = [visitor(), visitor()], mail = [someone(), someone()] as const
  const a = refOf((await start(first, await toPay(first, mail[0], lastOpen))).to), total = await toPay(second, mail[1], lastOpen)
  await start(second, total); bank.pay(a); expect(await back(first)).toBe(ORDER)
  expect((await start(second, total)).to).toBe(`${WAITING}?for=gone`)
  // The next change makes them a basket without it, and says so before anything goes in.
  expect((await add(second)).to).toContain("error=left_out"); await add(second)
  expect(await count(second)).toBe(1); expect(await ordersOf(mail[1])).toHaveLength(0)
}, 60_000)

it("adds nothing twice when the answer to an added product got lost", async () => {
  const go = visitor(); await add(go)
  trouble = { kind: "lost", when: /POST \/store\/carts\/\w+\/line-items/, times: 1 }
  const { to } = await add(go, 2); expect(hits).toHaveLength(1)
  // It is in, so the customer is shown the basket with what is in it, and not asked to press again.
  expect(to).toBe(`${site}${page}/basket`); expect(await count(go)).toBe(3)
})

it("keeps two shops on one Medusa apart: goods, basket, order and its private link", async () => {
  const go = visitor(), there = (path: string, form?: Record<string, string>) => go(path, form, { port: 3100, host: "south.localhost:3100", ...(form ? { origin: south } : {}) })
  // Neither shop shows or sells the other's goods, not by search and not by a form made by hand.
  expect((await go(`${page}/products/${otherHandle}`)).status).toBe(404)
  expect((await go(`${page}/search?q=${otherHandle}`)).body).not.toContain(`/products/${otherHandle}`)
  expect((await go(`${page}/basket/add`, { variant: otherVariant, handle: "angle-grinder", quantity: "1" })).to).toContain("error="); expect(await count(go)).toBe(0)
  const buyer = visitor(), email = someone(), total = await toPay(buyer, email), ref = refOf((await start(buyer, total)).to)
  bank.pay(ref); expect(await back(buyer)).toBe(ORDER)
  const link = (await buyer(`${page}/order`)).body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!, token = link.split("/").pop()!
  // The other shop, with the first one's signed cookies under its own names, and with the link of the order.
  await add(buyer, 3)
  for (const [k, v] of buyer.jar) go.jar.set(k.replace("sf_north_", "sf_south_"), v)
  expect(JSON.parse((await there("/gh/en/basket/count")).body).count).toBe(0)
  expect((await there("/gh/en/order")).to).toBe(`${south}/gh/en/basket`)
  const followed = await there(`/gh/en/order/${token}`), stranger = await visitor()(`${page}/order/${token}`)
  expect(stranger.body).toContain("Angle grinder"); expect(followed.body).not.toContain("Angle grinder")
  expect((await there("/gh/en/products/angle-grinder")).status).toBe(404)
  expect((await there(`/gh/en/products/${otherHandle}`)).body).toContain("GH₵60.00")
})

// Mobile Money sent by hand. Its ordinary course is in order.test.ts; here is what goes wrong on the way.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
function proof(id: string) {
  const form = new FormData(); form.set("transaction_id", id); form.set("screenshot", new File([PNG], "shot.png", { type: "image/png" }))
  return form
}
const byHand = (go: Go, total: string) => go(`${page}/checkout/start`, { provider: MOMO, total })
const sentAs = async (email: string) => {
  const ids = (await ordersOf(email)).map((o) => o.id), { momo_payments: all } = await call("/admin/momo") as { momo_payments: { id: string; order_id: string; status: string }[] }
  return all.filter((p) => ids.includes(p.order_id))
}

it("makes one order to be paid by hand when every answer about it gets lost once", async () => {
  const go = visitor(), email = someone(), total = await toPay(go, email), before = await stock()
  trouble = { kind: "lost", when: /payment-sessions/, times: 1 }
  expect((await byHand(go, total)).to).toContain("error=pay_no_answer")
  trouble = { kind: "lost", when: /\/complete/, times: 1 }
  const { to } = await byHand(go, total); expect(to).toBe(`${WAITING}?for=order`)
  expect((await go(to!)).body).toContain("Nothing has to be paid yet")
  expect(await back(go)).toBe(ORDER); const here = (await go(ORDER)).to!; expect(here).toMatch(/\/pay$/)
  // Medusa has the transaction ID, only its answer is lost. The customer isn't asked to send it, or money, again.
  trouble = { kind: "lost", when: /\/proof/, times: 1 }
  const sent = (await go(`${here}/sent`, proof(`L${Date.now()}`))).to!, { body } = await go(sent)
  expect(hits).toHaveLength(3); expect(body).toContain("We are checking your payment"); expect(body).not.toContain("We could not send this"); expect(body).not.toContain("0200000000")
  expect(await ordersOf(email)).toHaveLength(1); expect(await sentAs(email)).toMatchObject([{ status: "submitted" }]); expect(await stock()).toBe(before + 1)
})

it("keeps the page of an unpaid order from saying anything untrue while Medusa is away", async () => {
  const go = visitor(), email = someone(); await byHand(go, await toPay(go, email)); const here = (await go(ORDER)).to!
  trouble = { kind: "dead", when: /./, times: Infinity }
  for (const path of [here, here.replace(/\/pay$/, ""), ORDER]) { const { body, to } = await go(path); expect(to, path).toBeUndefined(); expect(body, path).not.toMatch(/was cancelled|is confirmed|Thank you/) }
  expect((await go(`${here}/sent`, proof("AWAY123456"))).to).toBe(`${here}?error=momo_unsent`)
  trouble = null
  expect((await go(here)).body).toContain("Now send the money")
})

it("gives the last piece to one of two people who choose to pay by hand, before either sends money", async () => {
  const buyers = await Promise.all([0, 1].map(async () => { const go = visitor(); return { go, total: await toPay(go, someone(), lastByHand) } }))
  const ends = (await Promise.all(buyers.map((b) => byHand(b.go, b.total)))).map((r) => r.to)
  expect(ends.sort()).toEqual([`${site}${page}/basket?error=stock`, ORDER])
})
