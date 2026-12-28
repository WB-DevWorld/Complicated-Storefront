import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { discountCodes: true } }) })
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.auto = false; shop.back.state.paid = false })

const page = "/shop/gh/en", plain = (html: string) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
type Go = ReturnType<typeof visitor>
const code = (go: Go, typed: string, at = "basket") => go(`${page}/basket/code`, { code: typed, at }).then((r) => r.to)
async function toPay(go: Go) {
  await go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
}
const add = (go: Go, quantity = "1") => go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity })

it("says why the total is lower, from the basket to the order, whoever made the discount", async () => {
  shop.back.state.auto = true
  const go = visitor(); await add(go); await toPay(go)
  expect(plain((await go(`${page}/basket`)).body)).toMatch(/Subtotal GH₵120\.00 Delivery Next day GH₵50\.00 Discount −GH₵12\.00 Total GH₵158\.00/)
  expect(plain((await go(`${page}/checkout`)).body)).toMatch(/Subtotal GH₵120\.00 .*Discount −GH₵12\.00 Total GH₵108\.00/)
  const pay = (await go(`${page}/checkout/pay`)).body
  expect(plain(pay)).toMatch(/Subtotal GH₵120\.00 Delivery Next day GH₵50\.00 Discount −GH₵12\.00 Total GH₵158\.00/)
  // The staff's own name for it is not the customer's business.
  expect(pay).not.toContain("STAFF-NAME")
  expect(JSON.parse((await go(`${page}/basket/panel`)).body)).toMatchObject({ off: "−GH₵12.00", total: "GH₵108.00" })
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "158" }); shop.back.state.paid = true
  expect((await go("/shop/payment/return")).to).toBe(`${site}${page}/order`)
  expect(plain((await go(`${page}/order`)).body)).toMatch(/Delivery GH₵50\.00 Discount −GH₵12\.00 Total GH₵158\.00/)
})

it("takes a code however it is typed, one at a time, and takes it off again", async () => {
  const go = visitor(); await add(go)
  expect(await code(go, " ten ")).toBe(`${site}${page}/basket`)
  const { body } = await go(`${page}/basket`)
  expect(plain(body)).toMatch(/Discount \(TEN\) −GH₵12\.00 Total GH₵108\.00/); expect(plain(body)).toContain("Discount code: TEN")
  // Unknown, or not for this basket: the code that works stays.
  expect(await code(go, "NOPE")).toContain("error=code"); expect(await code(go, "SHIP")).toContain("error=code_fit"); expect(await code(go, "")).toContain("error=code")
  expect(plain((await go(`${page}/basket?error=code_fit`)).body)).toContain("once you have chosen the delivery")
  expect(plain((await go(`${page}/basket`)).body)).toContain("Total GH₵108.00")
  await toPay(go)
  expect(await code(go, "SHIP", "pay")).toBe(`${site}${page}/checkout/pay`)
  expect(plain((await go(`${page}/checkout/pay`)).body)).toMatch(/Delivery Next day GH₵50\.00 Discount \(SHIP\) −GH₵50\.00 Total GH₵120\.00/)
  expect((await go(`${page}/basket/code`, { remove: "1", at: "pay" })).to).toBe(`${site}${page}/checkout/pay`)
  expect(plain((await go(`${page}/checkout/pay`)).body)).toMatch(/Total GH₵170\.00/)
})

it("shows the new total when an offer ends at the very moment of paying", async () => {
  const go = visitor(); await add(go); await toPay(go); await code(go, "TEN", "pay"); shop.back.state.ends = true
  const { to } = await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "158" })
  expect(to).toBe(`${site}${page}/checkout/pay?error=total`)
  const next = plain((await go(to!.slice(site.length))).body)
  expect(next).toContain("The total has changed."); expect(next).toContain("Total GH₵170.00")
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "170" })).to).toContain("pay.localhost")
})

it("keeps the code when somebody comes back from paying and changes the basket, and never touches the basket that was sent to pay", async () => {
  const go = visitor(); await add(go); await toPay(go); await code(go, "TEN", "pay")
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "158" })
  const sent = [...shop.back.state.carts.values()].at(-1)!
  await go(`${page}/basket/update`, { line: "line_1", quantity: "2" })
  expect(plain((await go(`${page}/basket`)).body)).toMatch(/Discount \(TEN\) −GH₵24\.00 Total GH₵266\.00/)
  // Taking the code off is a change too.
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "266" })
  await go(`${page}/basket/code`, { remove: "1", at: "basket" })
  expect(plain((await go(`${page}/basket`)).body)).toContain("Total GH₵290.00")
  expect(sent.codes).toEqual(["TEN"]); expect(sent.lines[0].quantity).toBe(1)
  // A long list makes a copy as well.
  await code(go, "TEN"); await go(`${page}/basket/add`, { "q.variant_1": "1", "q.variant_2": "1" })
  expect(plain((await go(`${page}/basket`)).body)).toContain("Discount (TEN)")
})
