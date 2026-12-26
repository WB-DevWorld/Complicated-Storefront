import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

/** The name and tax number of the business an order is for. wrong-box.test.ts has a shop with it switched off. */
let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { buyerDetails: true } }) })
afterAll(() => shop?.stop())

const page = "/shop/gh/en", right = { email: "ama@example.test", name: "Ama Mensah", phone: "+233 20 000 0000", address_1: "1 Test Street", city: "Tema", province: "Greater Accra" }
const firm = { business: "Ama & Sons <Ltd>", tin: "C0001234567" }, note = { business_name: firm.business, tin: firm.tin }
type Go = ReturnType<typeof visitor>
const add = (go: Go, at = page) => go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
const start = async (at = page) => { const go = visitor(); await add(go, at); return go }
const save = (go: Go, more: Record<string, string> = {}, at = page) => go(`${at}/checkout/save-address`, { ...right, ...more })
const newest = () => [...shop.back.state.carts.values()].at(-1)
const plain = (html: string) => html.replaceAll("<!-- -->", "")
const asked = (html: string) => html.match(/<details class="whole for-business"[^>]*>/)?.[0]

it("asks for the business in a part that is shut, and nobody has to fill it in", async () => {
  const go = await start(), { body } = await go(`${page}/checkout`)
  expect(asked(body)).toBeDefined(); expect(asked(body)).not.toContain("open")
  expect(body.match(/<input[^>]*name="business"[^>]*>/)![0]).not.toContain("required")
  expect((await save(go, { business: "", tin: "" })).to).toBe(`${site}${page}/checkout/delivery`)
  expect(newest().metadata).toEqual({ storefront: "north", locale: "en" })
})
it("carries it to the order, also through a copy of the basket", async () => {
  const go = await start(); await save(go, firm)
  expect(newest().metadata).toEqual({ storefront: "north", locale: "en", cetech_buyer: note })
  expect(plain((await go(`${page}/checkout/delivery`)).body)).toContain("Ama &amp; Sons &lt;Ltd&gt; (TIN C0001234567)")
  const again = (await go(`${page}/checkout`)).body
  expect(asked(again)).toContain("open"); expect(again).toContain('value="C0001234567"')
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  const pay = (await go(`${page}/checkout/pay`)).body, total = pay.match(/name="total" value="([^"]+)"/)![1]!, provider = pay.match(/name="provider"[^>]*value="([^"]+)"/)![1]!
  expect(plain(pay)).toContain("(TIN C0001234567)")
  expect((await go(`${page}/checkout/start`, { provider, total })).to).toContain("pay.localhost")
  // Back from the payment page with one more in the basket: that is a copy.
  const before = shop.back.state.carts.size
  await add(go); expect(shop.back.state.carts.size).toBe(before + 1)
  expect(newest().metadata.cetech_buyer).toEqual(note)
  // Paid: the order's page says it too.
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  const last = (await go(`${page}/checkout/pay`)).body
  shop.back.state.paid = true
  try {
    await go(`${page}/checkout/start`, { provider, total: last.match(/name="total" value="([^"]+)"/)![1]! })
    expect((await go("/shop/payment/return?reference=x")).to).toBe(`${site}${page}/order`)
    expect(plain((await go(`${page}/order`)).body)).toContain("Bought for: Ama &amp; Sons &lt;Ltd&gt; (TIN C0001234567)")
  } finally { shop.back.state.paid = false }
})
it("lets the customer take the business out again", async () => {
  const go = await start(); await save(go, firm); await save(go, { business: " ", tin: "" })
  expect(newest().metadata).toEqual({ storefront: "north", locale: "en" })
  expect(plain((await go(`${page}/checkout/delivery`)).body)).not.toContain("TIN")
})
it("wants a name with a tax number, and keeps what was typed", async () => {
  const go = await start()
  expect((await save(go, { business: "", tin: firm.tin })).to).toBe(`${site}${page}/checkout?error=details`)
  const { body } = await go(`${page}/checkout?error=details`)
  expect(plain(body)).toContain("Please check: Business name."); expect(asked(body)).toContain("open"); expect(body).toContain('value="C0001234567"')
  expect(newest().metadata.cetech_buyer).toBeUndefined()
})
