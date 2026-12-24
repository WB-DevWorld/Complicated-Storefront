import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { payments: [], tryCheckout: true } }) })
afterAll(() => shop?.stop())

const page = "/shop/gh/en"

it("lets people go through the checkout of a test shop, and says plainly that nobody can pay", async () => {
  const go = visitor()
  expect((await go(`${page}/products/paint`)).body).toContain("/basket/add")
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  expect((await go(`${page}/basket`)).status).toBe(200)
  expect((await go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })).to).toBe(`${site}${page}/checkout/delivery`)
  const option = (await go(`${page}/checkout/delivery`)).body.match(/name="option"[^>]*value="([^"]+)"/)![1]!
  expect((await go(`${page}/checkout/save-delivery`, { option })).to).toBe(`${site}${page}/checkout/pay`)
  const pay = await go(`${page}/checkout/pay`)
  expect(pay.status).toBe(200); expect(pay.body).toContain("nobody can pay here"); expect(pay.body).not.toContain("/checkout/start")
  // A form made by hand starts no payment either, and there is no order.
  for (const provider of ["pp_matlao-paystack_paystack", "pp_momo_momo", ""])
    expect((await go(`${page}/checkout/start`, { provider, total: "120" })).to).toBe(`${site}${page}/checkout/pay?error=details`)
  expect((await go(`${page}/basket`)).body).toContain("Paint")
})
