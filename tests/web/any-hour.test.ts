// The owner, 26 December 2026: buying is never tied to hours or holidays. A closed day or a missed hour may only
// change what the shop says about delivery. So somebody orders and pays at the worst times, by a shifted clock.
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>> | undefined
afterEach(() => shop?.stop())

/** The server's clock starts at this time and goes on from there. */
function clockAt(time: string) {
  const file = join(mkdtempSync(join(tmpdir(), "clock-")), "clock.mjs")
  writeFileSync(file, `const now = Date.now, ahead = Date.parse(${JSON.stringify(time)}) - now()
Date.now = () => now() + ahead
globalThis.Date = new Proxy(Date, { construct: (Real, a, made) => Reflect.construct(Real, a.length ? a : [now() + ahead], made), apply: () => new Date().toString() })`)
  return { NODE_OPTIONS: `--import=${file}` }
}
const page = "/shop/gh/en", plain = (html: string) => html.replaceAll("<!-- -->", "")

it.each([
  ["late in the evening, after every hour", "2026-12-29T23:30:00Z", ["Too late for today: it goes the next working day."]],
  ["on a Sunday, when nothing is delivered", "2027-01-03T10:00:00Z", ["No delivery today: it goes the next working day."]],
  ["on a holiday", "2027-01-01T12:00:00Z", ["No delivery today: it goes the next working day.", "Friday 1 January"]],
])("takes an order and its payment %s", async (_, time, words) => {
  shop = await startShop({ record: { delivery: { ways: ["order", "rider"], days: ["mon", "tue", "wed", "thu", "fri", "sat"], closed: ["2027-01-01"] } }, env: clockAt(time) })
  shop.back.state.told = true
  const go = visitor()
  expect(plain((await go(`${page}/products/paint`)).body)).toContain("/basket/add")
  await go(`${page}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" })
  expect((await go(`${page}/checkout`)).status).toBe(200)
  await go(`${page}/checkout/save-address`, { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  // Every choice is still there, and the words tell the day.
  const { body } = await go(`${page}/checkout/delivery`), said = plain(body)
  for (const id of ["so_pickup", "so_1", "so_same", "so_rider"]) expect(body, id).toContain(`value="${id}"`)
  for (const w of words) expect(said).toContain(w)
  for (const option of ["so_1", "so_same"]) expect((await go(`${page}/checkout/save-delivery`, { option })).to, option).toBe(`${site}${page}/checkout/pay`)
  const total = (await go(`${page}/checkout/pay`)).body.match(/name="total"[^>]*value="([^"]+)"/)?.[1] ?? ""
  expect((await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total })).to).toContain("pay.localhost")
})
