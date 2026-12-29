// Themes that draw their own basket and checkout. In each of them a customer without scripts goes through all of it to the payment
// page, and sends exactly what the forms on each page hold, as a browser would.
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { site, startShop, visitor } from "./start"

const at = "/shop/gh/en", CUSTOMER = { name: "Ama Mensah", phone: "+233 20 000 0000", email: "ama@example.test", address_1: "1 Test Street", city: "Tema", province: "Greater Accra" }
/** What shows that the theme drew the page, and not the usual one: a line of the basket, and the first step. */
const THEMES = [["atlas", /class="cart-line"/, /class="phase" data-at="now"/], ["folio", /class="volumes"/, /class="folios"/]] as const

const plain = (html: string) => html.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#x27;", "'")
const attr = (tag: string, name: string) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return m && plain(m[1]!) }
/** What the page's form with this address sends when nobody touches it: its boxes, the choices already made, and hidden fields. */
function formOf(html: string, action: string) {
  const form = html.match(new RegExp(`<form[^>]*action="${at}${action}"[^>]*>.*?</form>`, "s"))?.[0]
  if (!form) throw new Error(`no form for ${action}`)
  expect(form.slice(0, form.indexOf(">")), action).toMatch(/method="post"/i)
  const sent: Record<string, string> = {}
  for (const [tag] of form.matchAll(/<input[^>]*>/g)) {
    const name = attr(tag, "name")
    if (name && (!/type="(radio|checkbox)"/.test(tag) || /\schecked/.test(tag))) sent[name] = attr(tag, "value") ?? ""
  }
  for (const [, name, inside] of form.matchAll(/<select[^>]*name="([^"]+)"[^>]*>(.*?)<\/select>/gs)) sent[name!] = inside!.match(/<option[^>]*\sselected[^>]*>([^<]*)/)?.[1] ?? ""
  return { form, sent }
}
/** The page in words, without its scripts. */
const words = (html: string) => plain(html.replace(/<script.*?<\/script>/gs, "").replaceAll("<!-- -->", "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "))
/** Whole baskets, addresses and products from Medusa have these names in them. None may reach a browser component. */
const WHOLE = /\\?"(shipping_address|first_name|calculated_price|public_amount|original_total|item_subtotal)\\?":/

describe.each(THEMES)("in the design %s", (design, line, step) => {
let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ design, record: { discountCodes: true, buyerDetails: true, shareBasket: true } }) })
afterAll(() => shop?.stop())

it("takes a customer without scripts from the basket to the payment page", async () => {
  const go = visitor(), open = async (path: string) => { const r = await go(at + path); expect(r.status, path).toBe(200); expect(r.body, `${path} hands whole data to the browser`).not.toMatch(WHOLE); return r.body }
  expect(words(await open("/basket"))).toContain("Your basket is empty.")

  await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "10" })
  const basket = await open("/basket"); expect(basket).toMatch(line); expect(words(basket)).toMatch(/Subtotal GH₵1,100\.00 Delivery Not chosen yet Total GH₵1,100\.00/)
  expect(words(basket)).toContain("Seller Ltd"); expect(basket).toContain(`href="${at}/checkout"`)
  // Another number, with the box and the button that are there without scripts.
  const one = formOf(basket, "/basket/update"); expect(one.sent).toHaveProperty("line"); expect((await go(`${at}/basket/update`, { line: one.sent.line!, quantity: "4" })).to).toContain("/basket")
  expect(words(await open("/basket"))).toContain("Total GH₵480.00"); await go(`${at}/basket/update`, { line: one.sent.line!, quantity: "10" })

  // 1. Who and where.
  const first = await open("/checkout"), who = formOf(first, "/checkout/save-address")
  expect(first).toMatch(step); expect(Object.keys(who.sent).sort()).toEqual(["address_1", "business", "city", "email", "name", "phone", "province", "tin"])
  // Something wrong comes back in words beside its box, with what was typed.
  const back = await go(`${at}/checkout/save-address`, { ...who.sent, ...CUSTOMER, email: "ama@" }); expect(back.to).toContain("error=details")
  const again = (await go(back.to!)).body; expect(again).toContain('id="wrong-email"'); expect(formOf(again, "/checkout/save-address").sent).toMatchObject({ ...CUSTOMER, email: "ama@" })
  expect((await go(`${at}/checkout/save-address`, { ...formOf(again, "/checkout/save-address").sent, email: CUSTOMER.email })).to).toBe(`${site}${at}/checkout/delivery`)

  // 2. How it is sent.
  const second = await open("/checkout/delivery"), how = formOf(second, "/checkout/save-delivery")
  expect(words(second)).toContain("Ama Mensah 1 Test Street Tema, Greater Accra"); expect(second).toContain(`href="${at}/checkout"`)
  expect(how.form).toContain('value="so_1"'); expect(how.form).toContain('value="so_bus"'); expect(how.sent).toEqual({ station: "" })
  const bus = await go(`${at}/checkout/save-delivery`, { ...how.sent, option: "so_bus" }); expect(bus.to).toContain("error=station")
  const missing = formOf((await go(bus.to!)).body, "/checkout/save-delivery"); expect(missing.sent.option).toBe("so_bus"); expect(missing.form).toMatch(/<input(?=[^>]*name="station")[^>]*aria-invalid="true"/)
  expect((await go(`${at}/checkout/save-delivery`, { ...missing.sent, option: "so_1" })).to).toBe(`${site}${at}/checkout/pay`)

  // 3. Paying: the amount the customer has seen goes along, and who sells stands in the form's own step.
  const third = await open("/checkout/pay"), pay = formOf(third, "/checkout/start")
  expect(words(third)).toMatch(/Next day GH₵50\.00/); expect(words(pay.form)).toContain("Pay GH₵1,150.00"); expect(words(pay.form)).toContain("Seller Ltd"); expect(words(pay.form)).toContain("VAT")
  expect(pay.sent).toMatchObject({ total: "1150", provider: "pp_matlao-paystack_paystack" })
  // Another amount than the shop's stops the customer before they pay.
  expect((await go(`${at}/checkout/start`, { ...pay.sent, total: "1" })).to).toContain("error=total")
  expect((await go(`${at}/checkout/start`, pay.sent)).to).toMatch(/^http:\/\/pay\.localhost:9922\/cart_/)
})
it("opens the order in short, with its box, when a discount code is refused", async () => {
  const go = visitor()
  await go(`${at}/basket/add`, { variant: "variant_1", handle: "paint", quantity: "1" }); await go(`${at}/checkout/save-address`, CUSTOMER); await go(`${at}/checkout/save-delivery`, { option: "so_1" })
  const code = formOf((await go(`${at}/checkout/pay`)).body, "/basket/code"); expect(code.sent).toMatchObject({ at: "pay" })
  const back = await go(`${at}/basket/code`, { ...code.sent, code: "NONE" }), { body } = await go(back.to!)
  expect(body).toMatch(/<details class="inshort" open/); expect(body).toContain('role="alert"')
  // The same in the basket: its box is never folded away then.
  const there = formOf((await go(`${at}/basket`)).body, "/basket/code"), refused = await go(`${at}/basket/code`, { ...there.sent, code: "NONE" }), page = (await go(refused.to!)).body
  expect(page).toContain('role="alert"'); expect(page.slice(0, page.indexOf('class="code"'))).not.toMatch(/<details(?![^>]*\sopen)[^>]*>(?:(?!<\/details>).)*$/s)
})
})
