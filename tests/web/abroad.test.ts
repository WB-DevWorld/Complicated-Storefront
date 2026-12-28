// Selling to another country than the one the goods leave from, in dollars, charged in cedis. See shop.test.ts for how to run it.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
const at = "/shop/us/en", [north] = JSON.parse(readFileSync("config/test.json", "utf8")), [paystack, test] = north.payments
const address = { email: "ann@example.test", name: "Ann Test", phone: "+1 202 555 0100", address_1: "1 Test Street", address_2: "", city: "Austin", province: "Texas", postal_code: "78701" }
const charge = { currency_code: "ghs", amount: 1141.72, rate: 11.8929, rate_date: "2026-12-24" }
async function toPay(go: ReturnType<typeof visitor>, quantity = "10") {
  await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity })
  await go(`${at}/checkout/save-address`, address)
  await go(`${at}/checkout/save-delivery`, { option: "so_1" })
}
const start = { provider: paystack.provider, total: "140" }

// Medusa's test payment stands for a way that is not said to take dollars.
beforeAll(async () => {
  const { currencies: _, ...plain } = test
  shop = await startShop({ record: { payments: [{ ...paystack, chargedIn: "ghs" }, plain], abroad: { us: { duties: "customer", goodsFrom: 50, goodsTo: 100 } } } })
})
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.charge = null; shop.back.state.facts = { cetech_handling: { sent_abroad: "yes" } } })

it("asks for an address as the carrier needs it there", async () => {
  const go = visitor(); await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  const form = (await go(`${at}/checkout`)).body
  expect(form).toContain("<option>Texas</option>"); expect(form).toContain("State<select"); expect(form).not.toContain("digital address")
  for (const postal_code of ["", "787"]) {
    expect((await go(`${at}/checkout/save-address`, { ...address, postal_code })).to).toBe(`${site}${at}/checkout?error=details`)
    expect((await go(`${at}/checkout?error=details`)).body).toContain("complete postal code")
  }
  expect((await go(`${at}/checkout/save-address`, address)).to).toBe(`${site}${at}/checkout/delivery`)
})

it("says who pays import duty, and offers only a way that takes dollars", async () => {
  const go = visitor(); await toPay(go)
  expect((await go(`${at}/basket`)).body).toContain("Import duty and tax are not in this total")
  const pay = (await go(`${at}/checkout/pay`)).body.replaceAll("<!-- -->", "")
  expect(pay).toContain("Import duty and tax are not in this total"); expect(pay).toContain("Charged in Ghanaian Cedi (GHS)")
  expect(pay).toContain(`value="${paystack.provider}"`); expect(pay).not.toContain(`value="${test.provider}"`); expect(pay).toContain("Austin, Texas 78701")
  expect((await go(`${at}/checkout/start`, { ...start, provider: test.provider })).to).toBe(`${site}${at}/checkout/pay?error=details`)
})

it("shows the exact amount in cedis before the payment page", async () => {
  shop.back.state.charge = { ...charge, amount: 1665.01 }
  const go = visitor(); await toPay(go)
  expect((await go(`${at}/checkout/start`, start)).to).toBe(`${site}${at}/checkout/amount`)
  const page = (await go(`${at}/checkout/amount`)).body.replaceAll("<!-- -->", "")
  expect(page).toContain("GH₵1,665.01"); expect(page).toContain("$140.00 at the rate of December 24, 2026"); expect(page).toMatch(/GHS\s11\.8929/)
  expect(page).toMatch(/href="http:\/\/pay\.localhost:9922\/cart_/)
})

it("sends nobody to pay an amount that is missing or doesn't belong to the basket", async () => {
  for (const wrong of [null, charge, { ...charge, amount: 1665.01, currency_code: "ngn" }]) {
    shop.back.state.charge = wrong
    const go = visitor(); await toPay(go); await go(`${at}/checkout/start`, start)
    expect((await go(`${at}/checkout/amount`)).to).toBe(`${site}${at}/checkout/pay?error=pay_no_answer`)
  }
  // Without a payment there is nothing to show.
  const go = visitor(); await toPay(go)
  expect((await go(`${at}/checkout/amount`)).to).toBe(`${site}${at}/checkout/pay`)
})

it("sends an order only within the worth that was decided", async () => {
  for (const [quantity, fits] of [["5", false], ["6", true], ["11", true], ["12", false]] as const) {
    const go = visitor(); await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity })
    const { status, to } = await go(`${at}/checkout`)
    if (fits) expect(status, quantity).toBe(200); else expect(to, quantity).toBe(`${site}${at}/basket?error=worth`)
    // Nor by a form made by hand.
    if (!fits) expect((await go(`${at}/checkout/start`, start)).to).not.toMatch(/pay\.localhost|amount/)
  }
  const go = visitor(); await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  const page = (await go(`${at}/basket?error=worth`)).body.replaceAll("<!-- -->", "")
  expect(page).toContain("order of this value"); expect(page).toContain("worth at least $50.00"); expect(page).toContain("worth at most $100.00")
})

it("changes nothing at home", async () => {
  const go = visitor(), home = "/shop/gh/en"
  await go(`${home}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  await go(`${home}/checkout/save-address`, { ...address, province: "Greater Accra", postal_code: "" }); await go(`${home}/checkout/save-delivery`, { option: "so_1" })
  const pay = (await go(`${home}/checkout/pay`)).body
  expect(pay).not.toContain("Import duty"); expect(pay).not.toContain("Charged in"); expect(pay).toContain(`value="${test.provider}"`)
  expect((await go(`${home}/checkout/start`, { ...start, total: "170" })).to).toMatch(/^http:\/\/pay\.localhost/)
})

it("names at the foot of the page only the ways a customer there is offered", async () => {
  const foot = async (country: string) => { const { body } = await visitor()(`/shop/${country}/en`); return body.slice(body.indexOf('<footer class="foot"')).split("</footer>")[0]! }
  const home = await foot("gh"), abroad = await foot("us")
  for (const way of [paystack, test]) expect(home).toContain(`<li>${way.label.en}</li>`)
  expect(abroad).toContain(`<li>${paystack.label.en}</li>`); expect(abroad).not.toContain(test.label.en)
})
