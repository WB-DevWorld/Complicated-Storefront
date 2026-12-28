// Two people pay for the last piece at once. Medusa gives one the order, and tells our shop only "not enough stock" for the other.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.short = 0; shop.back.state.paid = false })

const page = "/shop/gh/en", GONE = `${site}${page}/waiting?for=gone`
type Go = ReturnType<typeof visitor>
const start = (go: Go) => go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "290" })
async function paying() {
  const go = visitor()
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "2" })
  await go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  expect((await start(go)).to).toContain("http://pay.localhost:9922/")
  return go
}
const words = (html: string) => html.slice(html.indexOf("<main")).replace(/<[^>]+>/g, " ")

it("tells the one who came too late that the goods are gone, what to do, and which payment it is", async () => {
  const go = await paying()
  shop.back.state.short = 9; shop.back.state.paid = true
  expect((await go("/shop/payment/return?reference=x")).to).toBe(GONE)
  const { body } = await go(`${page}/waiting?for=gone`), said = words(body), ref = `ref${shop.back.state.source}`
  for (const part of ["Somebody else was just before you", "do not pay again", "do not pay there any more", "Sold out:", "Paint", ref]) expect(said).toContain(part)
  // Nobody is led back to paying, and nobody is told that they have an order.
  expect(body).not.toContain(`${page}/checkout/pay"`); expect(said).not.toMatch(/thank you|order number/i)
  expect(body).toContain(`text=${encodeURIComponent(`I paid, but the goods were sold out. My payment reference is ${ref}.`)}`)
})

it("says the same without the details while Medusa is away, and to a browser that paid nothing", async () => {
  const go = await paying(); shop.back.state.down = true
  try { expect(words((await go(`${page}/waiting?for=gone`)).body)).toContain("do not pay again") } finally { shop.back.state.down = false }
  const other = words((await visitor()(`${page}/waiting?for=gone`)).body)
  expect(other).toContain("do not pay again"); expect(other).not.toContain("Payment reference:"); expect(other).not.toContain("Paint")
})

it("asks once more first, because Medusa may only have held the goods for somebody who didn't pay", async () => {
  const go = await paying(); shop.back.state.short = 1; shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}${page}/order`)
})

it("sends nobody back to an open payment page for goods that are gone, and finds the order of somebody who paid", async () => {
  const go = await paying(); shop.back.state.short = 9
  expect((await start(go)).to).toBe(GONE)
  shop.back.state.short = 0; expect((await start(go)).to).toContain("http://pay.localhost:9922/")
  shop.back.state.short = 1; shop.back.state.paid = true
  expect((await start(go)).to).toBe(`${site}${page}/order`)
})

it("leads to the order from an old page about gone goods, once the order is there", async () => {
  const go = await paying(); shop.back.state.short = 9
  await go("/shop/payment/return"); shop.back.state.short = 0
  const id = [...shop.back.state.carts.keys()].at(-1)!; shop.back.state.carts.get(id).completed_at = "now"
  expect((await go(`${page}/waiting?for=gone`)).to).toBe(`${site}/shop/payment/return`)
})
