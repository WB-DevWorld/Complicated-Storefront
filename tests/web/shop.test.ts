// The built app, reached through a stand-in for the website in front of it, with a pretend Medusa.
// Run `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` first. No browser: every form works without scripts.
import { afterAll, beforeAll, beforeEach, expect, it, onTestFinished } from "vitest"
import { APP, site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>

const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
async function toPay(go: ReturnType<typeof visitor>) {
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })
  await go("/shop/gh/en/checkout/save-address", address)
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
}
const start = { provider: "pp_matlao-paystack_paystack", total: "1150" }

beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.paid = false; shop.back.state.down = false })

it("leaves the website in front alone", async () => expect((await visitor()("/gh")).body).toBe("the company website"))

it("asks for the country first, and shows no product without one", async () => {
  const { status, body } = await visitor()("/shop")
  expect(status).toBe(200)
  expect(body).toContain("Choose your country")
  expect(body).not.toContain("Paint")
})

it("shows a country's own price and the quantity table", async () => {
  const gh = (await visitor()("/shop/gh/en/products/paint")).body
  expect(gh).toContain("GH₵120.00"); expect(gh).toContain("GH₵110.00"); expect(gh).toContain("10 or more"); expect(gh).toContain("Seller Ltd")
  const us = (await visitor()("/shop/us/en/products/paint")).body
  expect(us).toContain("$9.00"); expect(us).not.toContain("GH₵")
})

it("shows what delivery costs before anything is in the basket, at the prices of the checkout", async () => {
  const lines = (body: string) => body.replaceAll("<!-- -->", "").match(/<section class="panel sending".*?<\/section>/s)?.[0] ?? ""
  const gh = lines((await visitor()("/shop/gh/en/products/paint")).body)
  expect(gh).toMatch(/Next day<.*GH₵50\.00.*Order by 5 pm.*By bus<.*GH₵30\.00.*The station calls/s)
  // The old flat price is never offered, here or at the checkout.
  expect(gh).not.toContain(">Delivery</strong>")
  // One basket for everybody who looks, and none where nobody can pay.
  const made = () => shop.back.state.calls.filter((c) => c.method === "POST" && c.path === "/store/carts").length, before = made()
  await visitor()("/shop/gh/en/products/paint"); expect(lines((await visitor()("/shop/ng/en/products/paint")).body)).toBe("")
  expect(made()).toBe(before)
})

it("shows in the basket what delivery costs for what is in it", async () => {
  const go = visitor(); expect((await go("/shop/gh/en/basket")).body).not.toContain('class="sending"')
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  const lines = (await go("/shop/gh/en/basket")).body.replaceAll("<!-- -->", "").match(/<section class="sending".*?<\/section>/s)?.[0] ?? ""
  expect(lines).toMatch(/Next day<.*GH₵50\.00.*By bus<.*GH₵30\.00/s); expect(lines).not.toContain(">Delivery</strong>")
})

it("loads its styles from the app's own address, not from the website in front", async () => {
  const { body } = await visitor()("/shop/gh/en")
  const styles = [...body.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]!)
  expect(styles.length).toBeGreaterThan(0)
  for (const s of styles) expect(s).toMatch(/^http:\/\/north-host\.localhost:3100\/_next\//)
})

it("escapes what the catalogue sends", async () => {
  const { body } = await visitor()("/shop/gh/en/products/paint")
  expect(body).not.toContain("Paint <b>"); expect(body).not.toContain("Good </script>")
})

it("opens a menu with every menu button, also before there are categories", async () => {
  const { body } = await visitor()("/shop/gh/en")
  expect(body).toMatch(/popovertarget="menu"/i); expect(body).toContain('id="menu"')
  expect(body.match(/<nav[^>]*id="menu"[\s\S]*?<\/nav>/)?.[0]).toContain("/shop/gh/en/products")
})

it("shows all products where categories would be, until there are some", async () => {
  const { status, to } = await visitor()("/shop/gh/en/categories")
  expect(status).toBe(307); expect(to).toMatch(/\/gh\/en\/products$/)
})

it("lets a country without payment look but not buy", async () => {
  const go = visitor()
  const { body } = await go("/shop/ng/en/products/paint")
  expect(body).toContain("Online payment is not open for your country yet"); expect(body).not.toContain("Add to basket")
  await go("/shop/ng/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  expect((await go("/shop/ng/en/basket")).body).toContain("Your basket is empty")
})

it("tells search engines which versions exist", async () => {
  const gh = (await visitor()("/shop/gh/en/products/paint")).body
  expect(gh).toContain(`rel="canonical" href="${site}/shop/gh/en/products/paint"`)
  expect(gh).toMatch(/hrefLang="en-TG"/i); expect(gh).not.toContain("noindex")
  expect((await visitor()("/shop/us/en")).body).toContain("noindex")
  const map = (await visitor()("/shop/sitemaps/tg-en-1.xml")).body
  expect(map).toContain(`${site}/shop/tg/en/products/paint`); expect(map).not.toContain("/us/")
})

it("sends people at the hosting address to the public one", async () => {
  const r = await visitor()("/shop/gh/en?q=a", undefined, { port: APP, host: "north-host.localhost:3100" })
  expect([r.status, r.to]).toEqual([308, `${site}/shop/gh/en?q=a`])
})

it("refuses a form sent from another website", async () =>
  expect((await visitor()("/shop/gh/en/basket/add", { variant: "variant_1", quantity: "1" }, { origin: "http://evil.test" })).status).toBe(403))

it("takes an order from the basket to the end, at the quantity price", async () => {
  const go = visitor()
  await toPay(go)
  const pay = (await go("/shop/gh/en/checkout/pay")).body
  expect(pay).toContain("GH₵1,150.00"); expect(pay).toContain("VAT")
  expect((await go("/shop/gh/en/checkout/start", start)).to).toMatch(/^http:\/\/pay\.localhost:9922\/cart_/)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(10)
  // Coming back without having paid is not an order.
  expect((await go("/shop/payment/return?reference=anything")).to).toBe(`${site}/shop/gh/en/waiting`)
  const waiting = (await go("/shop/gh/en/waiting")).body
  expect(waiting).toContain("no order has been made yet"); expect(waiting).toContain("https://wa.me/233000000000"); expect(waiting).not.toMatch(/order number|thank you/i)
  // And there is a way out, for somebody who doesn't want to pay any more.
  expect(waiting).toMatch(/Your products are still in your basket\.(<!-- -->)? <a href="\/shop\/gh\/en\/basket"/)
  shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  const order = (await go("/shop/gh/en/order")).body
  expect(order).toContain("41"); expect(order).toContain("GH₵1,150.00"); expect(order.replaceAll("<!-- -->", "")).toMatch(/Placed on \w+ \d+, \d{4} at \d+:\d\d\s[AP]M/)
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
  expect((await go("/shop/gh/en/basket")).body).toContain("Your basket is empty")
  // Somebody else sees neither the order nor the basket.
  const other = visitor()
  expect((await other("/shop/gh/en/order")).body).not.toContain("GH₵1,150.00")
  expect((await other("/shop/payment/return")).to).toBe(`${site}/shop/payment/checking`)
})

it("shows where the customer is and what is in the order, from the basket to the end", async () => {
  const go = visitor()
  const at = (page: string) => page.match(/aria-current="step".*?<\/li>/)?.[0].replace(/<[^>]+>/g, " ")
  shop.back.state.picture = "https://pictures.example.test/paint.jpg"
  onTestFinished(() => { shop.back.state.picture = null })
  await toPay(go)
  const basket = (await go("/shop/gh/en/basket")).body
  expect(at(basket)).toContain("Basket"); expect(basket).toMatch(/class="[^"]*\bbag\b.*?<img /s)
  for (const page of ["checkout", "checkout/delivery", "checkout/pay"]) {
    const { body } = await go(`/shop/gh/en/${page}`)
    expect(at(body), page).toContain("Checkout")
    expect(body.split('class="panel sum"')[1], page).toMatch(/<img .*10(<!-- -->)? × /s)
  }
  await go("/shop/gh/en/checkout/start", start)
  shop.back.state.paid = true
  await go("/shop/payment/return")
  const order = (await go("/shop/gh/en/order")).body
  expect(at(order)).toContain("Order placed"); expect(order.split('class="panel sum"')[1]).toContain("GH₵1,150.00")
})

it("asks again when the total has moved", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/checkout/start", { ...start, total: "1" })).to).toContain("error=total")
})

it("only pays by a way the shop's record allows", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/checkout/start", { ...start, provider: "pp_other" })).to).toContain("error=details")
})

it("sends a customer who presses pay twice to the same payment page", async () => {
  const go = visitor()
  await toPay(go)
  const first = (await go("/shop/gh/en/checkout/start", start)).to
  expect((await go("/shop/gh/en/checkout/start", start)).to).toBe(first)
})

it("still gives an order for a payment made after the basket was changed", async () => {
  const go = visitor()
  await toPay(go)
  const page = (await go("/shop/gh/en/checkout/start", start)).to!
  const paidCart = page.split("/")[3]!
  // Back in another tab, the customer changes their mind about the quantity.
  await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "2" })
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(2)
  const second = (await go("/shop/gh/en/checkout/start", { ...start, total: "290" })).to!
  expect(second.split("/")[3]).not.toBe(paidCart)
  // The first payment page was still open, and is the one that gets paid.
  expect(shop.back.state.carts.get(paidCart).lines[0].quantity).toBe(10)
  shop.back.state.paidCarts.add(paidCart)
  await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "3" })
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(3)
})

it("carries on without a product that left the shop while the payment page was open", async () => {
  const go = visitor()
  await go("/shop/gh/en/basket/add", { handle: "paint", "q.variant_2": "2" })
  await toPay(go)
  const total = (await go("/shop/gh/en/checkout/pay")).body.match(/name="total"[^>]*value="([^"]+)"/)![1]!
  const page = (await go("/shop/gh/en/checkout/start", { ...start, total })).to!
  shop.back.state.gone.add("variant_2")
  // The customer is told once, and nothing they asked for is changed behind their back.
  expect((await go("/shop/gh/en/checkout/save-address", address)).to).toBe(`${site}/shop/gh/en/checkout?error=left_out`)
  expect((await go("/shop/gh/en/basket?error=left_out")).body).toContain("we took it out of your basket")
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(10)
  expect((await go("/shop/gh/en/checkout/save-address", address)).to).toBe(`${site}/shop/gh/en/checkout/delivery`)
  expect(shop.back.state.carts.get(page.split("/")[3]).lines).toHaveLength(2)
  shop.back.state.gone.clear()
})

it("keeps the basket when the customer asks for more than there is after the payment page", async () => {
  const go = visitor()
  await toPay(go); await go("/shop/gh/en/checkout/start", start)
  expect((await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "500" })).to).toContain("error=stock")
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(10)
  await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "12" })
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(12)
})

it("names the company that sells here in this currency, and sells nothing that nobody sells here", async () => {
  const go = visitor(), page = "/shop/gh/en/products/paint"
  const sold = (company_name: string) => ({ cetech_sellers: { sc_other: { ghs: { company: "x", company_name: "Other Shop Ltd" } }, sc_north: { ghs: { company: "north", company_name } } } })
  try {
    shop.back.state.facts = sold("North Direct")
    await toPay(go)
    const seen = (await go(page)).body
    expect(seen).toContain("North Direct"); expect(seen).not.toContain("Other Shop Ltd"); expect(seen).not.toContain("Seller Ltd")
    expect((await go("/shop/gh/en/checkout/pay")).body).toContain("North Direct")
    // The company stops selling it here while the payment page of the shop is open.
    shop.back.state.facts = { cetech_sellers: { sc_other: { ghs: { company: "x", company_name: "Other Shop Ltd" } } } }
    expect((await go(page)).body).not.toContain("/basket/add")
    expect((await go("/shop/gh/en/checkout/start", start)).to).toBe(`${site}/shop/gh/en/basket?error=not_sold`)
    // Taken back: as if it was never sent.
    shop.back.state.facts = { cetech_sellers: {} }
    expect((await go(page)).body).toContain("Seller Ltd")
    expect((await go("/shop/gh/en/checkout/start", start)).to).toMatch(/^http:\/\/pay\.localhost/)
  } finally { shop.back.state.facts = {} }
})

it("sells abroad only what may be sent abroad", async () => {
  const page = "/shop/us/en/products/paint"
  try {
    for (const [answer, words] of [[undefined, "We do not send this product"], [null, "We do not send this product"], ["no", "We do not send this product"], ["ask_first", "Please ask us before you order"]] as const) {
      shop.back.state.facts = answer === undefined ? {} : { cetech_handling: { sent_abroad: answer } }
      const seen = (await visitor()(page)).body
      expect(seen).toContain(words); expect(seen).not.toContain("/basket/add")
    }
    // A form made by hand gets as far as the basket.
    const go = visitor()
    await go("/shop/us/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
    expect((await go("/shop/us/en/checkout")).to).toBe(`${site}/shop/us/en/basket?error=not_sent`)
    shop.back.state.facts = { cetech_handling: { sent_abroad: "yes" } }
    expect((await visitor()(page)).body).toContain("/basket/add")
    shop.back.state.facts = { cetech_handling: { sent_abroad: "no" } }
    expect((await visitor()("/shop/gh/en/products/paint")).body).toContain("/basket/add")
  } finally { shop.back.state.facts = {} }
})

it("notices a paid basket before letting anybody change it", async () => {
  const go = visitor()
  await toPay(go)
  const page = (await go("/shop/gh/en/checkout/start", start)).to!
  shop.back.state.paidCarts.add(page.split("/")[3])
  expect((await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "2" })).to).toBe(`${site}/shop/gh/en/order`)
  expect((await go("/shop/gh/en/order")).body).toContain("GH₵1,150.00")
})

it("keeps the basket in the order in which things were added", async () => {
  const go = visitor()
  for (const variant of ["variant_2", "variant_1", "variant_3"]) await go("/shop/gh/en/basket/add", { variant, handle: "paint", quantity: "1" })
  // The stand-in for Medusa sends them the other way round.
  const lines = [...(await go("/shop/gh/en/basket")).body.matchAll(/name="line"[^>]*value="(line_\d)"/g)].map((m) => m[1])
  expect([...new Set(lines)]).toEqual(["line_1", "line_2", "line_3"])
})
it("adds a whole table of sizes at once, and leaves out the empty ones", async () => {
  const go = visitor()
  expect((await go("/shop/gh/en/basket/add", { handle: "paint", "q.variant_1": "3", "q.variant_2": "2", "q.variant_3": "", "q.variant_4": "0" })).to).toBe(`${site}/shop/gh/en/basket`)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(5)
  expect((await go("/shop/gh/en/basket/add", { handle: "paint", "q.variant_1": "" })).to).toContain("error=details")
  expect((await go("/shop/gh/en/basket/add", { handle: "paint", "q.variant_1": "1", "q.variant_2": "500" })).to).toBe(`${site}/shop/gh/en/basket?error=stock`)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(6)
})

it("puts a long list in the basket with a few questions to Medusa, and says what could not be had", async () => {
  const go = visitor()
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "15" })
  await go("/shop/gh/en/checkout/save-address", address)
  const before = shop.back.state.calls.length
  const many = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`q.variant_${i + 1}`, "2"]))
  // Too many together with what was in the basket already, and a product this shop does not have.
  const { to } = await go("/shop/gh/en/basket/add", { ...many, "q.variant_1": "6", "q.other_1": "1" })
  expect(to).toBe(`${site}/shop/gh/en/basket?error=stock`)
  expect(shop.back.state.calls.length - before).toBeLessThan(10)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(15 + 29 * 2)
  expect((await go("/shop/gh/en/checkout")).body).toContain(address.address_1)
  // Nothing that can be had: the basket stays as it was.
  expect((await go("/shop/gh/en/basket/add", Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`q.other_${n}`, "1"])))).to).toContain("error=not_sold")
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(15 + 29 * 2)
  // One that leaves the shop at that moment makes Medusa refuse them all: the others still go in.
  shop.back.state.gone.add("variant_40")
  expect((await go("/shop/gh/en/basket/add", Object.fromEntries([38, 39, 40, 41, 42].map((n) => [`q.variant_${n}`, "1"])))).to).toContain("error=left_out")
  shop.back.state.gone.clear()
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(15 + 29 * 2 + 4)
})

it("offers the real delivery choices only, and takes the bus station to the order", async () => {
  const go = visitor()
  await toPay(go)
  const page = (await go("/shop/gh/en/checkout/delivery")).body
  expect(page).toContain("so_bus"); expect(page).not.toContain("so_old")
  expect((await go("/shop/gh/en/checkout/save-delivery", { option: "so_old" })).to).toContain("error=delivery_again")
  expect((await go("/shop/gh/en/checkout/save-delivery", { option: "so_bus", station: " " })).to).toContain("error=station")
  // Only the station is missing, so "by bus" stays chosen and the cursor is in the station's box.
  const again = (await go("/shop/gh/en/checkout/delivery?error=station")).body, input = (at: string) => again.match(new RegExp(`<input[^>]*${at}[^>]*>`))![0]
  expect(input('value="so_bus"')).toContain("checked"); expect(input('value="so_1"')).not.toContain("checked")
  expect(input('name="station"')).toMatch(/aria-invalid="true"/); expect(input('name="station"')).toMatch(/autofocus/i)
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_bus", station: "VIP, Circle" })
  const sent = () => [...shop.back.state.carts.values()].at(-1).shipping_address
  expect(sent()).toMatchObject({ first_name: "Ama", address_1: "1 Test Street", address_2: "Bus station: VIP, Circle" })
  // Changing the address keeps it, and choosing another delivery takes it away.
  await go("/shop/gh/en/checkout/save-address", { ...address, address_2: "Near the market" })
  expect(sent().address_2).toBe("Bus station: VIP, Circle; Near the market")
  expect((await go("/shop/gh/en/checkout")).body).toContain('value="Near the market"')
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1", station: "VIP, Circle" })
  expect(sent().address_2).toBe("Near the market")
})

it("shows the chosen delivery in the basket too, and calls a price of nothing free everywhere", async () => {
  shop.back.state.pickup = true
  const go = visitor(), at = "/shop/gh/en", amounts = (html: string) => html.replaceAll("<!-- -->", "").match(/<dl>.*?<\/dl>/s)![0].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()
  await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  expect(amounts((await go(`${at}/basket`)).body)).toBe("Subtotal GH₵1,100.00 Delivery Not chosen yet Total GH₵1,100.00")
  await go(`${at}/checkout/save-address`, address)
  await go(`${at}/checkout/save-delivery`, { option: "so_1" })
  expect(amounts((await go(`${at}/basket`)).body)).toBe("Subtotal GH₵1,100.00 Delivery Next day GH₵50.00 Total GH₵1,150.00")
  await go(`${at}/checkout/save-delivery`, { option: "so_pickup" })
  for (const path of ["/basket", "/checkout/pay"]) {
    const { body } = await go(at + path)
    expect(amounts(body), path).toMatch(/^Subtotal GH₵1,100\.00 Delivery .+ Free Total GH₵1,100\.00$/); expect(body, path).not.toContain("GH₵0.00")
  }
  shop.back.state.pickup = false
  // No longer on offer: it has to be chosen again, and the basket says so.
  expect(amounts((await go(`${at}/basket`)).body)).toContain("Not chosen yet")
})

it("says when there is not enough stock, and keeps the basket", async () => {
  const go = visitor()
  await toPay(go)
  expect((await go("/shop/gh/en/basket/update", { line: "line_1", quantity: "500" })).to).toContain("error=stock")
  expect((await go("/shop/gh/en/basket")).body).toContain("GH₵1,100.00")
})

it("has no box for a discount code, and takes none, until the shop switches it on", async () => {
  const go = visitor(); await toPay(go)
  expect((await go("/shop/gh/en/basket/code", { code: "TEN", at: "basket" })).to).toBe(`${site}/shop/gh/en/basket`)
  const { body } = await go("/shop/gh/en/basket"); expect(body).not.toContain("Discount"); expect(body).toContain("GH₵1,100.00")
})

it.each([
  ["total_changed", "checkout/pay?error=total", "The total has changed. Please check it before you pay."],
  ["no_price", "basket?error=no_price", "A product in your basket has no price any more"],
  ["no_delivery", "checkout/delivery?error=delivery_again", "Your delivery choice is not offered for this order any more."],
])("leads to the step that helps when Medusa answers %s as the payment starts", async (code, step, words) => {
  const go = visitor(), { state } = shop.back; onTestFinished(() => { state.starts = ""; state.each = 0 })
  await toPay(go); state.starts = code
  const { to } = await go("/shop/gh/en/checkout/start", start); expect(to).toBe(`${site}/shop/gh/en/${step}`)
  const { status, body } = await go(to!.slice(site.length)); expect(status).toBe(200); expect(body).toContain(words)
  state.starts = ""
  // The basket stands. A new total is on the page, and has to be the one that is agreed to.
  const total = body.match(/name="total"[^>]*value="([^"]+)"/)?.[1] ?? start.total
  if (code === "total_changed") {
    expect(total).toBe("1350"); expect(body).toContain("GH₵1,350.00")
    expect((await go("/shop/gh/en/checkout/start", start)).to).toBe(`${site}/shop/gh/en/${step}`)
  }
  expect((await go("/shop/gh/en/checkout/start", { ...start, total })).to).toContain("http://pay.localhost")
})

it("shows the new total first when another request already heard from Medusa that it changed, and then goes on with the same payment", async () => {
  const go = visitor(), { state } = shop.back; onTestFinished(() => { state.heard = false; state.each = 0 })
  await toPay(go); state.heard = true
  expect((await go("/shop/gh/en/checkout/start", start)).to).toBe(`${site}/shop/gh/en/checkout/pay?error=total`)
  expect((await go("/shop/gh/en/checkout/pay?error=total")).body).toContain("GH₵1,350.00")
  const made = state.source
  expect((await go("/shop/gh/en/checkout/start", { ...start, total: "1350" })).to).toContain("http://pay.localhost")
  expect(state.source).toBe(made)
})

it("goes back to the basket when Medusa finds too little stock as the payment starts", async () => {
  const go = visitor()
  await toPay(go); shop.back.state.few = true
  expect((await go("/shop/gh/en/checkout/start", start)).to).toBe(`${site}/shop/gh/en/basket?error=stock`)
  shop.back.state.few = false
  const { status, body } = await go("/shop/gh/en/basket?error=stock"); expect(status).toBe(200)
  expect(body).toContain("not enough"); expect(body).toContain("GH₵1,100.00")
  expect((await go("/shop/gh/en/checkout/start", start)).to).toContain("http://pay.localhost")
})

it("keeps the basket when Medusa does not answer after paying", async () => {
  const go = visitor()
  await toPay(go); await go("/shop/gh/en/checkout/start", start)
  shop.back.state.down = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/waiting`)
  shop.back.state.down = false; shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}/shop/gh/en/order`)
})

it("writes one line about a page that failed, without the visitor's words", async () => {
  shop.back.state.down = true
  const from = shop.log().length
  expect((await visitor()("/shop/gh/en/products?q=ama%40north.test")).status).toBe(500)
  const said = shop.log().slice(from)
  const lines = said.split("\n").filter((l) => l.includes('"server_error"')).map((l) => JSON.parse(l))
  expect(lines).toEqual([expect.objectContaining({ storefront: "north", page: "/[country]/[lang]/products", method: "GET", reason: "Medusa answered 500 to /store/regions" })])
  expect(said).not.toContain("north.test")
})

it("runs only its own scripts, and lets a form lead to the payment page", async () => {
  const r = await visitor()("/shop/gh/en")
  const csp = String(r.headers["content-security-policy"])
  const nonce = csp.match(/'nonce-([^']+)'/)![1]!
  expect(csp).toContain("form-action 'self' http://pay.localhost:9922")
  for (const [tag] of r.body.matchAll(/<script(?![^>]*ld\+json)[^>]*>/g)) expect(tag).toContain(`nonce="${nonce}"`)
})

it("stops one visitor who sends too many forms, and nobody else", async () => {
  const send = (ip: string) => visitor()("/shop/gh/en/basket/update", { line: "x" }, { ip })
  let last = 0
  for (let i = 0; i < 61; i++) last = (await send("192.0.2.1")).status
  expect(last).toBe(429)
  expect((await send("192.0.2.2")).status).toBe(303)
})

it("gives each shop its own design, and never another's stylesheet", async () => {
  const sheets = (body: string) => new Set([...body.matchAll(/href="([^"]+\.css)"/g)].map((m) => m[1]))
  const market = (await visitor()("/shop/gh/en")).body, studio = (await visitor()("/tg/fr", undefined, { port: 3100, host: "south.localhost:3100" })).body
  expect(market).toContain('data-design="market"')
  expect(studio).toContain('data-design="studio"')
  // Each loads its own design and not the other's; everything else is shared.
  expect([...sheets(studio)].filter((x) => !sheets(market).has(x))).toHaveLength(1)
  expect([...sheets(market)].filter((x) => !sheets(studio).has(x))).toHaveLength(1)
})

it("shows and changes the basket without leaving the page", async () => {
  const go = visitor(), stay = { accept: "application/json" }, panel = async () => JSON.parse((await go("/shop/gh/en/basket/panel")).body)
  expect(await panel()).toMatchObject({ count: 0, lines: [] })
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "2" })
  const p = await panel()
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body)).toEqual({ count: 2, total: p.total }); expect(p.total).toMatch(/\d/)
  expect(p).toMatchObject({ count: 2, lines: [{ quantity: 2, href: "/shop/gh/en/products/paint" }], checkout: "/shop/gh/en/checkout" })
  const more = JSON.parse((await go("/shop/gh/en/basket/update", { line: p.lines[0].id, quantity: "3" }, stay)).body)
  expect(more.panel.count).toBe(3); expect(more.words).toBeUndefined()
  const refused = JSON.parse((await go("/shop/gh/en/basket/update", { line: p.lines[0].id, quantity: "500" }, stay)).body)
  expect(refused.panel.count).toBe(3); expect(refused.words).toBeTruthy()
  expect(JSON.parse((await go("/shop/gh/en/basket/update", { line: p.lines[0].id, remove: "1" }, stay)).body).panel.count).toBe(0)
})

// Each question about a basket keeps the real Medusa busy, and with many buyers they wait in one line (docs/quality/LOAD-TESTS.md).
it("asks Medusa no more than it needs for each step of buying, and answers an added product with the whole basket", async () => {
  const go = visitor(), { state } = shop.back, stay = { accept: "application/json" }
  const asked = async (work: () => Promise<{ body: string }>) => {
    const from = state.calls.length, { body } = await work()
    return { body, asked: state.calls.slice(from).filter((c) => /carts|shipping-options/.test(c.path)).map((c) => `${c.method} ${c.path.replace(/cart_\w+/, "x")}`).sort() }
  }
  const add = (more = {}) => asked(() => go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "2", ...more }, stay))
  const first = await add(); expect(first.asked).toEqual(["POST /store/carts"])
  expect(JSON.parse(first.body).panel).toEqual(JSON.parse((await go("/shop/gh/en/basket/panel")).body)); expect(JSON.parse(first.body).panel.count).toBe(2)
  const second = await add(); expect(second.asked).toEqual(["GET /store/carts/x", "POST /store/carts/x/line-items"]); expect(JSON.parse(second.body).panel.count).toBe(4)
  expect((await asked(() => go("/shop/gh/en/checkout/save-address", address))).asked).toEqual(["GET /store/carts/x", "POST /store/carts/x"])
  expect((await asked(() => go("/shop/gh/en/checkout/delivery"))).asked).toEqual(["GET /store/carts/x", "GET /store/shipping-options"])
  expect((await asked(() => go("/shop/gh/en/checkout/save-delivery", { option: "so_1" }))).asked).toEqual(["GET /store/carts/x", "GET /store/shipping-options", "POST /store/carts/x/shipping-methods"])
  expect((await asked(() => go("/shop/gh/en/checkout/pay"))).asked).toEqual(["GET /store/carts/x", "GET /store/carts/x/tax-split", "GET /store/shipping-options"])
})

it("fills a new basket with what can be had when one of several goods is refused", async () => {
  const go = visitor()
  expect((await go("/shop/gh/en/basket/add", { handle: "paint", "q.variant_1": "2", "q.variant_2": "500" })).to).toBe(`${site}/shop/gh/en/basket?error=stock`)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(2)
})

it("says a product's name once when its only kind has the same name", async () => {
  const go = visitor(), kinds = async () => [JSON.parse((await go("/shop/gh/en/basket/panel")).body).lines[0].kind, ...(await Promise.all(["basket", "checkout"].map(async (x) => (await go(`/shop/gh/en/${x}`)).body))).map((b) => /<(?:p|span) class="soft">(4L|paint)<\//i.exec(b)?.[1] ?? "")]
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
  expect(await kinds()).toEqual(["4L", "4L", "4L"])
  shop.back.state.kind = "PAINT"
  try { expect(await kinds()).toEqual(["", "", ""]) } finally { shop.back.state.kind = "4L" }
})

it("never sells what has no price: not on its page, not in a list, not through the checkout", async () => {
  const go = visitor()
  shop.back.state.more.push({ id: "prod_0", title: "Vest", handle: "vest", description: "", thumbnail: null, images: [], metadata: { company_name: "Seller Ltd" }, variants: [{ id: "vest_1", title: "M", sku: "V0", manage_inventory: false, allow_backorder: false, calculated_price: { calculated_amount: 0, currency_code: "ghs" }, prices: [{ amount: 0, currency_code: "ghs" }] }] })
  const vest = await go("/shop/gh/en/products/vest"); expect(vest.status).toBe(200); expect(vest.body).not.toContain('value="vest_1"')
  // Other products may follow, with their own buttons. The page's own part has none.
  const own = vest.body.match(/<article class="product">.*?<\/article>/s)?.[0]; expect(own).toContain("Price on request"); expect(own).not.toContain("/basket/add")
  expect(vest.body).not.toMatch(/[^0-9]0\.00/); expect((await go("/shop/gh/en/products")).body).not.toMatch(/₵0\.00/)
  // Put in by hand, or its price taken away after it went in.
  await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" }); expect((await go("/shop/gh/en/checkout")).status).toBe(200)
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  expect((await go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "170" })).to, "no address yet").toContain("/checkout?error=details")
  await go("/shop/gh/en/checkout/save-address", { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go("/shop/gh/en/checkout/save-delivery", { option: "so_1" })
  shop.back.state.free = true
  for (const step of ["", "/delivery", "/pay"]) expect((await go(`/shop/gh/en/checkout${step}`)).to).toContain("/basket?error=not_sold")
  expect((await go("/shop/gh/en/checkout/start", { provider: "pp_matlao-paystack_paystack", total: "50" })).to).toContain("error=not_sold")
  shop.back.state.free = false; shop.back.state.more.pop()
})

it("offers other products under the basket, full or empty", async () => {
  const go = visitor()
  expect((await go("/shop/gh/en/basket")).body).toContain("New in the shop")
})

it("waits a moment when Medusa is too busy, and never calls that sold out, not found or unpaid", async () => {
  const go = visitor(), state = shop.back.state; onTestFinished(() => { state.busy = 0; state.patience = "1" })
  state.busy = 2; expect((await visitor()("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "10" })).to).toBe(`${site}/shop/gh/en/basket`)
  await toPay(go); expect((await go("/shop/gh/en/checkout/start", start)).to).toContain("pay.localhost")
  // Longer than a customer waits.
  Object.assign(state, { busy: 1e6, patience: "60" })
  expect((await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })).to).toContain("error=no_answer")
  const page = await go("/shop/gh/en/products/paint"); expect([200, 500, 503]).toContain(page.status); expect(page.body).not.toMatch(/Out of stock|page was not found/i)
  expect((await go("/shop/payment/return")).to).toMatch(/waiting$/)
}, 30_000)
