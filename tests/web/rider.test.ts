import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop(); shop.back.state.rider = true })
afterAll(() => shop?.stop())

const page = "/shop/gh/en", plain = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
const address = (province: string) => ({ email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province, postal_code: "" })
type Go = ReturnType<typeof visitor>
async function start(go: Go) { await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" }); return go(`${page}/checkout/save-address`, address("Greater Accra")) }

it("asks for the region from a list, and takes no other word", async () => {
  const go = visitor(); await start(go)
  const { body } = await go(`${page}/checkout`)
  expect(body.match(/<option/g)).toHaveLength(17); expect(body).toMatch(/<option selected="">Greater Accra<\/option>/)
  expect((await go(`${page}/checkout/save-address`, address("Accra"))).to).toContain("error=details")
})

it("never calls a delivery free that the customer pays the rider for", async () => {
  const go = visitor(); await start(go)
  const choices = plain((await go(`${page}/checkout/delivery`)).body)
  expect(choices).toContain("You pay the rider Paid to the rider"); expect(choices).not.toMatch(/Free|GH₵0/)
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_rider" })).to).toBe(`${site}${page}/checkout/pay`)
  const pay = plain((await go(`${page}/checkout/pay`)).body)
  expect(pay).toContain("Delivery Paid to the rider (not in the total) Total GH₵120.00"); expect(pay).not.toMatch(/Free|GH₵0/)
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "120" }); shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}${page}/order`); shop.back.state.paid = false
  const order = plain((await go(`${page}/order`)).body)
  expect(order).toContain("Sold by Seller Ltd"); expect(plain((await visitor()(`${page}/basket`)).body)).not.toContain("Sold by")
  expect(order).toContain("Delivery Paid to the rider (not in the total) Total GH₵120.00"); expect(order).not.toMatch(/Free|GH₵0/)
})

it("asks for the delivery again when the region changes, and takes no payment before", async () => {
  const go = visitor(); await start(go); await go(`${page}/checkout/save-delivery`, { option: "so_rider" })
  const { to } = await go(`${page}/checkout/save-address`, address("Ashanti"))
  expect(to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  const again = plain((await go(to!.slice(site.length))).body)
  expect(again).toContain("Please choose again."); expect(again).not.toContain("rider")
  expect((await go(`${page}/checkout/pay`)).to).toContain("/checkout/delivery")
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "120" })).to).toContain("/checkout/delivery?error=delivery_again")
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_rider" })).to).toContain("error=details")
})

it("offers no way that is switched off, and takes no payment for one", async () => {
  await shop.stop(); shop = await startShop({ record: { delivery: { ways: ["order"] } } }); shop.back.state.rider = true
  const go = visitor(); await start(go)
  expect(plain((await go(`${page}/checkout/delivery`)).body)).not.toContain("rider")
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_rider" })).to).toContain("error=details")
  // Chosen while it was still on.
  const cart = [...shop.back.state.carts.values()].at(-1)!; cart.option = "so_rider"
  expect((await go(`${page}/checkout/pay`)).to).toContain("/checkout/delivery?error=delivery_again")
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "120" })).to).toContain("error=delivery_again")
})

it("says the same on the product page and in the basket, before and after there is an address", async () => {
  const list = (html: string) => plain(html.match(/<section class="(?:panel )?sending".*?<\/section>/s)?.[0] ?? "")
  // That way is still switched off here.
  const off = visitor(); await start(off); expect(list((await off(`${page}/basket`)).body)).toContain("Next day"); expect(list((await off(`${page}/basket`)).body)).not.toContain("rider")
  await shop.stop(); shop = await startShop({ record: { delivery: { riderRegions: ["Greater Accra"] } } }); shop.back.state.rider = true
  const go = visitor(), said = "Paid to the rider"
  await go(`${page}/products/paint`); expect(list((await go(`${page}/products/paint`)).body)).toContain(said)
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  for (const province of ["", "Greater Accra"]) {
    if (province) await go(`${page}/checkout/save-address`, address(province))
    const basket = list((await go(`${page}/basket`)).body); expect(basket, province).toContain(said); expect(basket).toContain("GH₵50.00"); expect(basket).not.toMatch(/Free|GH₵0/)
  }
  await go(`${page}/checkout/save-address`, address("Ashanti")); expect(list((await go(`${page}/basket`)).body)).not.toContain("rider")
})

it("sends nobody in another region a delivery that stays inside Greater Accra, not even a choice made before", async () => {
  shop.back.state.near = true
  try {
    const go = visitor(), near = "Next-day delivery in Greater Accra"; await start(go)
    expect(plain((await go(`${page}/checkout/delivery`)).body)).toContain(near)
    expect((await go(`${page}/checkout/save-delivery`, { option: "so_1" })).to).toBe(`${site}${page}/checkout/pay`)
    await go(`${page}/checkout/save-address`, address("Volta"))
    const { body } = await go(`${page}/checkout/delivery`)
    expect(body).toContain('value="so_bus"'); expect(body).not.toContain('value="so_1"')
    expect((await go(`${page}/checkout/pay`)).to).toContain("error=delivery_again")
    expect((await go(`${page}/checkout/save-delivery`, { option: "so_1" })).to).toContain("error=details")
    expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "170" })).to).toContain("error=delivery_again")
  } finally { shop.back.state.near = false }
})
