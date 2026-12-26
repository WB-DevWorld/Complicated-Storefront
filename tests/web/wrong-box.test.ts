import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop() })
afterAll(() => shop?.stop())

const page = "/shop/gh/en", right = { email: "ama@example.test", name: "Ama Serwaa Mensah", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "By the school", city: "Tema", province: "Greater Accra", postal_code: "GA-1" }
type Go = ReturnType<typeof visitor>
const start = async () => { const go = visitor(); await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" }); return go }
const send = (go: Go, more: Record<string, string>, at = page) => go(`${at}/checkout/save-address`, { ...right, ...more })
const box = (html: string, name: string) => html.match(new RegExp(`<(?:input|select)[^>]*name="${name}"[^>]*>`))![0]
const alert = (html: string) => html.match(/role="alert">(.*?)<\/p>/)?.[1]?.replaceAll("<!-- -->", "")

it("keeps every other box when one is wrong, names it and says what it wants", async () => {
  const go = await start(), { to } = await send(go, { phone: "12" })
  expect(to).toBe(`${site}${page}/checkout?error=details`)
  const { body } = await go(`${page}/checkout?error=details`)
  // One box for the whole name, and in Ghana one for the address.
  const fresh = (await (await start())(`${page}/checkout`)).body, form = fresh.match(/<form[^>]*save-address.*?<\/form>/s)![0]
  expect([...form.matchAll(/ name="(\w+)"/g)].map((m) => m[1])).toEqual(["name", "phone", "email", "address_1", "city", "province"]); expect(box(form, "email")).toContain("required")
  for (const [name, value] of Object.entries({ ...right, phone: "12" })) if (!["province", "postal_code"].includes(name)) expect(box(body, name)).toContain(`value="${value}"`)
  expect(body).toMatch(/<option selected="">Greater Accra<\/option>/)
  expect(alert(body)).toBe("Please check: Phone."); expect(body, "Ghana has no postcodes").not.toContain('name="postal_code"')
  expect(box(body, "phone")).toMatch(/aria-invalid="true"/); expect(box(body, "phone")).toContain('aria-describedby="wrong-phone"'); expect(box(body, "phone")).toMatch(/autofocus/i)
  expect(body).toMatch(/id="wrong-phone"[^>]*>Please write your whole phone number/)
  expect(box(body, "email")).not.toContain("aria-invalid")
  // Nobody else sees it, nothing of it is readable in the cookie, and it is gone once the address is right.
  expect((await (await start())(`${page}/checkout?error=details`)).body).not.toContain("Mensah")
  const kept = () => [...go.jar].find(([name]) => name.includes("typed"))
  expect(kept()![1]).not.toContain("Mensah"); expect(Buffer.from(kept()![1], "base64url").toString("latin1")).not.toContain("Mensah")
  expect((await send(go, {})).to).toBe(`${site}${page}/checkout/delivery`); expect(kept()).toBeUndefined()
  expect([...shop.back.state.carts.values()].some((c) => c.shipping_address?.first_name === "Ama Serwaa" && c.shipping_address.last_name === "Mensah")).toBe(true)
})
it("doesn't take a business for the invoice while that is switched off", async () => {
  const go = await start(); expect((await send(go, { business: "Test Ltd", tin: "C0001234567" })).to).toBe(`${site}${page}/checkout/delivery`)
  expect([...shop.back.state.carts.values()].at(-1).metadata).toEqual({ storefront: "north", locale: "en" })
  // Not even a wrong one stands in the way.
  expect((await send(go, { business: "", tin: "x".repeat(300) })).to).toBe(`${site}${page}/checkout/delivery`)
})
it("names every wrong box, and puts the cursor in the first", async () => {
  const go = await start(); await send(go, { email: "ama@", city: " ", province: "Atlantis", address_1: "x".repeat(300) })
  const { body } = await go(`${page}/checkout?error=details`)
  expect(alert(body)).toBe("Please check: Email, Address, Town or city, Region.")
  expect(body.match(/ autofocus/gi)).toHaveLength(1); expect(box(body, "email")).toMatch(/autofocus/i)
  for (const words of ["whole email address", "at most 200", "Please fill this in", "Please choose your region"]) expect(body).toContain(words)
  // Too much for a cookie: the boxes are still marked.
  await send(go, Object.fromEntries(Object.keys(right).map((k) => [k, "é".repeat(5000)])))
  expect((await go(`${page}/checkout?error=details`)).body).toContain('id="wrong-phone"')
})
it("gives the basket, each step of the checkout and a page that isn't there a title of its own", async () => {
  const go = await start(), title = async (path: string) => (await go(path)).body.match(/<title>(.*?)<\/title>/)?.[1]?.replaceAll("&#x27;", "'")
  expect(await title(`${page}/basket`)).toMatch(/^Basket \| /); expect(await title(`${page}/checkout`)).toMatch(/^Checkout: Your details \| /)
  await send(go, {}); expect(await title(`${page}/checkout/delivery`)).toMatch(/^Checkout: Delivery \| /)
  await go(`${page}/checkout/save-delivery`, { option: "so_1" }); expect(await title(`${page}/checkout/pay`)).toMatch(/^Checkout: Payment \| /)
  expect(await title(`${page}/waiting`)).toMatch(/^We are checking your payment \| /)
  for (const gone of ["/nowhere", "/products/nowhere"]) expect(await title(page + gone), gone).toMatch(/^This page does not exist/)
})
