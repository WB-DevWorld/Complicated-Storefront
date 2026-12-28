// A campaign link, followed to the order that came of it.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { APP, site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { campaigns: { days: 30 }, referrals: { days: 30 } } }) })
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.paid = false })

const page = "/shop/gh/en", KEPT = "sf_north_from"
type Go = ReturnType<typeof visitor>
const add = (go: Go) => go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
const address = (go: Go) => go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
const marks = () => ([...shop.back.state.carts.values()].at(-1) as { metadata: Record<string, string> }).metadata
const FACEBOOK = { campaign_source: "facebook", campaign_medium: "paid", campaign_name: "paint_week", campaign_at: expect.stringMatching(/^\d{4}-.*Z$/) }

it("marks the basket with the campaign, beside a referral link, and the order's basket still has both", async () => {
  const go = visitor()
  const { status, body, headers } = await go(`${page}/products/paint?utm_source=Facebook&utm_medium=paid&utm_campaign=Paint%20Week`)
  expect(status).toBe(200); expect(String(headers["set-cookie"])).toMatch(/sf_north_from=facebook!paid!paint_week!\d+~.*Max-Age=2592000.*HttpOnly.*SameSite=lax/i)
  expect(body).toContain(`<link rel="canonical" href="${site}${page}/products/paint"`)
  await go(`${page}?ref=KOFI2345`); await go(page)
  await add(go); await address(go)
  expect(marks()).toMatchObject({ storefront: "north", locale: "en", referral_code: "KOFI2345", ...FACEBOOK })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "170" })
  // A basket whose payment page is open is set aside. Its copy says the same.
  const before = shop.back.state.carts.size; await add(go)
  expect(shop.back.state.carts.size).toBe(before + 1); expect(marks()).toMatchObject({ referral_code: "KOFI2345", ...FACEBOOK })
})

it("counts the newest campaign, and none of the earlier one's words stay beside it", async () => {
  const go = visitor()
  await go(`${page}?utm_source=facebook&utm_medium=paid&utm_campaign=paint_week`); await add(go); await address(go)
  await go(`${page}?utm_source=flyer`); await go(`${page}?utm_source=ama%40example.test`); await address(go)
  expect(marks()).toEqual({ storefront: "north", locale: "en", campaign_source: "flyer", campaign_at: FACEBOOK.campaign_at })
})

it("keeps nothing for somebody who came without a campaign, and takes none made by hand", async () => {
  const go = visitor(); await go(page); expect(go.jar.has(KEPT)).toBe(false)
  go.jar.set(KEPT, `facebook!paid!paint_week!${Math.floor(Date.now() / 1000)}~made-up`)
  await add(go); await address(go); expect(marks()).toEqual({ storefront: "north", locale: "en" })
})

it("does nothing in a shop that follows no campaigns", async () => {
  const go = visitor(), { status, headers } = await go("/gh/en?utm_source=facebook", undefined, { port: APP, host: "south.localhost:3100" })
  expect(status).toBe(200); expect(headers["set-cookie"]).toBeUndefined()
})
