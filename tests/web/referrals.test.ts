// A referral link, followed to the order that came of it.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { APP, site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { referrals: { days: 30 } } }) })
afterAll(() => shop?.stop())
beforeEach(() => { shop.back.state.paid = false })

const page = "/shop/gh/en", KEPT = "sf_north_ref"
type Go = ReturnType<typeof visitor>
const add = (go: Go) => go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
const address = (go: Go) => go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
const marks = () => ([...shop.back.state.carts.values()].at(-1) as { metadata: Record<string, string> }).metadata

it("marks the basket with the code of the link, and the order's basket still has it", async () => {
  const go = visitor()
  const { status, body, headers } = await go(`${page}/products/paint?ref=KOFI2345`)
  expect(status).toBe(200); expect(String(headers["set-cookie"])).toMatch(/sf_north_ref=KOFI2345\.\d+~.*Max-Age=2592000.*HttpOnly.*SameSite=lax/i)
  // Search engines are told the address without it.
  expect(body).toContain(`<link rel="canonical" href="${site}${page}/products/paint"`)
  await add(go); await address(go)
  expect(marks()).toMatchObject({ storefront: "north", locale: "en", referral_code: "KOFI2345", referral_at: expect.stringMatching(/^\d{4}-.*Z$/) })
  await go(`${page}/checkout/save-delivery`, { option: "so_1" })
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: "170" })
  // A basket whose payment page is open is set aside. Its copy says the same.
  const before = shop.back.state.carts.size; await add(go)
  expect(shop.back.state.carts.size).toBe(before + 1); expect(marks()).toMatchObject({ referral_code: "KOFI2345" })
})

it("counts the newest link, and leaves alone what is no code", async () => {
  const go = visitor()
  await go(`${page}?ref=FIRST234`); await go(`${page}?ref=SECOND23`)
  for (const other of ["producthunt", "newslett", "ABC", "TOOLONG123", "A%20B2345", ""]) await go(`${page}?ref=${other}`)
  expect(go.jar.get(KEPT)).toMatch(/^SECOND23\./)
  await add(go); await address(go); expect(marks().referral_code).toBe("SECOND23")
})

it("keeps nothing for somebody who came without a link, and takes no code made by hand", async () => {
  const go = visitor(); await go(page); expect(go.jar.has(KEPT)).toBe(false)
  go.jar.set(KEPT, `KOFI2345.${Math.floor(Date.now() / 1000)}~made-up`)
  await add(go); await address(go); expect(marks()).toEqual({ storefront: "north", locale: "en" })
})

it("does nothing in a shop that follows no links", async () => {
  const go = visitor(), { status, headers } = await go("/gh/en?ref=KOFI2345", undefined, { port: APP, host: "south.localhost:3100" })
  expect(status).toBe(200); expect(headers["set-cookie"]).toBeUndefined()
})
