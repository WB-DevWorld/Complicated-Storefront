// The quick stop: PAYMENTS_CLOSED on the server, without a new release.
import { afterAll, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>> | undefined
afterAll(() => shop?.stop())

const page = "/shop/gh/en", pay = { provider: "pp_matlao-paystack_paystack", total: "1150" }
async function toThePayPage() {
  const go = visitor()
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  await go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  return go
}

it("starts no payment any more, keeps baskets, and still gives an order to whoever paid", async () => {
  shop = await startShop()
  const paid = await toThePayPage(), late = await toThePayPage()
  const sent = (await paid(`${page}/checkout/start`, pay)).to!
  expect(sent).toContain("pay.localhost")
  const before = shop.back.state
  await shop.stop()

  shop = await startShop({ env: { PAYMENTS_CLOSED: "yes" } })
  Object.assign(shop.back.state, before)
  expect(JSON.parse((await late("/healthz", undefined, { port: 3100, host: "north-host.localhost:3100" })).body)).toMatchObject({ ok: true, payments: "closed" })
  // The form was open before, or is made by hand.
  const started = () => shop!.back.state.calls.filter((c: { path: string }) => c.path.endsWith("/payment-sessions")).length, asked = started()
  expect((await late(`${page}/checkout/start`, pay)).to).toBe(`${site}${page}/basket`)
  for (const step of ["", "/delivery", "/pay"]) expect((await late(`${page}/checkout${step}`)).to, step).toBe(`${site}${page}/basket`)
  const basket = await late(`${page}/basket`)
  expect(basket.status).toBe(200); expect(basket.body).toContain("Paint"); expect(basket.body).toContain("can’t pay here for a short while"); expect(basket.body).not.toMatch(/<a class="button"[^>]*\/checkout"/)
  // The shop goes on: people look around and fill their basket.
  expect((await late(`${page}/products/paint`)).body).toContain("/basket/add")
  expect((await late(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })).status).toBe(303)

  expect(asked).toBe(1); expect(started()).toBe(asked)

  shop.back.state.paidCarts.add(sent.split("/")[3]!)
  expect((await paid("/shop/payment/return")).to).toBe(`${site}${page}/order`)
  expect((await paid(`${page}/order`)).body).toContain("GH₵1,150.00")
})

it("lists no ways to pay in Volt's basket while nobody can pay", async () => {
  const basket = async (env: Record<string, string>) => {
    await shop?.stop(); shop = await startShop({ design: "volt", env })
    const go = visitor(); await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" }); return (await go(`${page}/basket`)).body
  }
  const open = await basket({}); expect(open).toContain('aria-label="Ways to pay"'); expect(open).toContain(`href="${page}/checkout"`)
  const closed = await basket({ PAYMENTS_CLOSED: "yes" })
  expect(closed).toContain("can’t pay here for a short while"); expect(closed).not.toContain('aria-label="Ways to pay"'); expect(closed).not.toContain(`href="${page}/checkout"`)
})
