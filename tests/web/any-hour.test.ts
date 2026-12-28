// The owner, 26 December 2026: buying is never tied to hours or holidays. A closed day or a missed hour may only
// change what the shop says about delivery. So somebody orders and pays at the worst times, by a shifted clock.
import { afterEach, expect, it } from "vitest"
import { clockAt, site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>> | undefined
afterEach(() => shop?.stop())

const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
const page = "/shop/gh/en", plain = (html: string) => html.replaceAll("<!-- -->", "")

it.each([
  ["late in the evening, after every hour", "2026-12-29T23:30:00Z", "Pay now and it arrives on Thursday 31 December.", "Too late for today."],
  ["on a Sunday, when nothing is delivered", "2027-01-03T10:00:00Z", "Pay before 5:00 PM and it arrives on Monday 4 January.", "No delivery today."],
  ["on a holiday", "2027-01-01T12:00:00Z", "Pay before 5:00 PM and it arrives on Saturday 2 January.", "No delivery today."],
])("takes an order and its payment %s", async (_, time, arrives, missed) => {
  shop = await startShop({ record: { delivery: { ways: ["order", "rider"], days: ["mon", "tue", "wed", "thu", "fri", "sat"], closed: ["2027-01-01"] } }, env: clockAt(time) })
  shop.back.state.told = true
  const go = visitor()
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  expect((await go(`${page}/checkout`)).status).toBe(200)
  await go(`${page}/checkout/save-address`, address)
  // What can't be kept any more isn't offered, and the rest says when it comes.
  const { body } = await go(`${page}/checkout/delivery`)
  for (const id of ["so_pickup", "so_1", "so_rider"]) expect(body, id).toContain(`value="${id}"`)
  expect(body).not.toContain('value="so_same"'); expect(plain(body)).toContain(arrives)
  // Before the checkout it still stands in the list of prices, and says that it is too late.
  const product = plain((await go(`${page}/products/paint`)).body); expect(product).toContain("/basket/add"); expect(product).toContain(missed); expect(product).toContain(arrives)
  // A page that was open since before the hour.
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_same" })).to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_1" })).to).toBe(`${site}${page}/checkout/pay`)
  expect(plain((await go(`${page}/checkout/pay`)).body)).toContain(arrives)
  const total = (await go(`${page}/checkout/pay`)).body.match(/name="total"[^>]*value="([^"]+)"/)?.[1] ?? ""
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })).to).toContain("pay.localhost")
})

it("asks for another choice when the hour of a delivery today passes before the payment", async () => {
  const record = { delivery: { ways: ["order"], days: ["mon", "tue", "wed", "thu", "fri", "sat"], closed: [] } }, go = visitor()
  shop = await startShop({ record, env: clockAt("2026-12-29T14:30:00Z") }); shop.back.state.told = true
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  await go(`${page}/checkout/save-address`, address)
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_same" })).to).toBe(`${site}${page}/checkout/pay`)
  const pay = (await go(`${page}/checkout/pay`)).body, total = pay.match(/name="total"[^>]*value="([^"]+)"/)?.[1] ?? ""
  expect(plain(pay)).toContain("Pay before 3:00 PM to get it today.")
  // Another customer chose the next working day, and has the page open too.
  const other = visitor(); await other(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" }); await other(`${page}/checkout/save-address`, address); await other(`${page}/checkout/save-delivery`, { option: "so_1" })
  const form = (html: string) => ({ provider: "pp_matlao-paystack_paystack", total: html.match(/name="total"[^>]*value="([^"]+)"/)?.[1] ?? "", day: html.match(/name="day"[^>]*value="([^"]+)"/)?.[1] ?? "" })
  const open = form((await other(`${page}/checkout/pay`)).body); expect(open.day).toBe("2026-12-30")
  const before = shop.back.state; await shop.stop()
  shop = await startShop({ record, env: clockAt("2026-12-29T15:01:00Z") }); Object.assign(shop.back.state, before)
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })).to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  expect(shop.back.state.calls.some((c) => c.path.endsWith("/payment-sessions"))).toBe(false)
  // Past its own hour, the next working day has moved by one. They see the new day first, and can pay for it.
  await shop.stop(); shop = await startShop({ record, env: clockAt("2026-12-29T17:01:00Z") }); Object.assign(shop.back.state, before)
  expect((await other(`${page}/checkout/start`, open)).to).toBe(`${site}${page}/checkout/pay?error=day`)
  const again = (await other(`${page}/checkout/pay?error=day`)).body; expect(plain(again)).toContain("the delivery comes on another day"); expect(plain(again)).toContain("Pay now and it arrives on Thursday 31 December.")
  expect((await other(`${page}/checkout/start`, form(again))).to).toContain("pay.localhost")
})

it("shows Medusa's own short name and extra day of delivery only where the record switches them on", async () => {
  // The first of January is closed by everybody's list, and Medusa opens it again.
  const says = { so_1: { order_by: "17:00", counted_from: "payment", included: true, arrives: "next_working_day", closed_weekdays: ["sunday"], closed: [{ date: "2027-01-01", name: "New Year" }], open: [{ date: "2027-01-01", name: "" }], timezone: "Africa/Accra", short_name: { en: "On our next round" } } }
  for (const fromMedusa of [false, true]) {
    shop = await startShop({ record: { delivery: { ways: ["order"], days: ["mon", "tue", "wed", "thu", "fri", "sat"], closed: ["2027-01-01"], fromMedusa } }, env: clockAt("2026-12-31T09:00:00Z") }); Object.assign(shop.back.state, { told: true, says })
    const go = visitor(); await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" }); await go(`${page}/checkout/save-address`, address)
    for (const at of ["products/paint", "checkout/delivery"]) {
      const body = plain((await go(`${page}/${at}`)).body)
      expect(body, at).toContain(fromMedusa ? "arrives on Friday 1 January." : "arrives on Saturday 2 January."); expect(body.includes("On our next round"), at).toBe(fromMedusa)
    }
    await shop.stop()
  }
})
