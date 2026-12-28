// A shop where several businesses sell: one basket, one payment, a delivery for each of them, and an order that says whose is what.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { board, KEY } from "./board.mjs"
import { site, startShop, visitor } from "./start"

const BOARD = 4940, page = "/shop/gh/en", AMA = "plc_00000000-0000-4000-8000-00000000000a", KOFI = "plc_00000000-0000-4000-8000-00000000000b"
let shop: Awaited<ReturnType<typeof startShop>>, desk: ReturnType<typeof board>
const goods = (name: string, place: string, seller: string | undefined, price: number) => ({ id: `prod_${name}`, handle: `goods-${name}`, title: `Goods of ${name}`, description: null, thumbnail: null, images: [], categories: [], created_at: "2026-01-01T00:00:00Z", metadata: { core: { offer: `off_${name}`, place, seller } },
  variants: [{ id: `variant_${name}`, title: "One", sku: name, manage_inventory: true, allow_backorder: false, inventory_quantity: 20, metadata: null, calculated_price: { calculated_amount: price, currency_code: "ghs" } }] })
const way = (id: string, name: string, amount: number, code: string, description = "") => ({ id, name, amount, type: { code, description } })
beforeAll(async () => {
  desk = board(BOARD)
  shop = await startShop({ record: { marketplace: true, returnRequests: true }, env: { SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY } })
})
afterAll(async () => { await shop?.stop(); desk?.server.close() })
beforeEach(() => {
  Object.assign(desk.state, { down: false, parts: {}, back: [], over: false, lost: false })
  Object.assign(shop.back.state, { paid: true, more: [goods("ama", AMA, "Ama Crafts", 40), goods("kofi", KOFI, "Kofi Tools", 25)],
    sellers: { [AMA]: [way("so_ama", "Delivery by Ama", 30, "ama-delivery-standard", "Two days"), way("so_ama_pick", "Pick up at Ama", 0, "ama-pickup")], [KOFI]: [way("so_kofi", "Delivery by Kofi", 17, "kofi-delivery-standard"), way("so_kofi_bus", "Kofi by bus", 9, "kofi-delivery-station")] } })
})
const address = { email: "ama@example.test", first_name: "Ama", last_name: "Test", phone: "+233 20 000 0000", address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" }
async function basket(...names: string[]) {
  const go = visitor()
  for (const n of names) await go(`${page}/basket/add`, { variant: `variant_${n}`, handle: `goods-${n}`, quantity: "1" })
  expect((await go(`${page}/checkout/save-address`, address)).to).toBe(`${site}${page}/checkout/delivery`)
  return go
}
/** One panel of the delivery page for each seller, with the choices in it. */
const panels = (body: string) => [...body.matchAll(/<fieldset><legend>([^<]*)<\/legend>(.*?)<\/fieldset>/gs)].map((m) => ({ seller: m[1], choices: [...m[2]!.matchAll(/name="(option\d*)"[^>]*value="([^"]+)"/g)].map((c) => `${c[1]} ${c[2]}`), body: m[2]! }))
const words = (body: string) => body.replace(/<script.*?<\/script>/gs, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
const total = (body: string) => body.match(/name="total" value="([^"]+)"/)![1]!
/** From the basket to the order, whose id it gives. */
async function bought(go: ReturnType<typeof visitor>, chosen: Record<string, string> = { option: "so_ama", option1: "so_kofi" }) {
  expect((await go(`${page}/checkout/save-delivery`, chosen)).to).toBe(`${site}${page}/checkout/pay`)
  const pay = await go(`${page}/checkout/pay`); await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: total(pay.body) }); await go("/shop/payment/return")
  const placed = await go(`${page}/order`); expect(placed.status).toBe(200)
  return { placed, id: [...shop.back.state.orders.keys()].at(-1)!, link: placed.body.match(/href="[^"]*(\/shop\/gh\/en\/order\/[^"/]+)"/)![1]! }
}

it("asks for a delivery of each seller, and names them from the basket to the order", async () => {
  const go = await basket("ama", "kofi"), before = words((await go(`${page}/basket`)).body)
  expect(words((await go(`${page}/products/goods-ama`)).body)).toContain("Sold by Ama Crafts")
  for (const x of ["Sold by Ama Crafts", "Sold by Kofi Tools", "Each seller sends its own part", "Delivery by Ama", "Delivery by Kofi"]) expect(before).toContain(x)
  // A payment can't begin before each has one.
  expect((await go(`${page}/checkout/pay`)).to).toBe(`${site}${page}/checkout/delivery`)
  const { body } = await go(`${page}/checkout/delivery`)
  expect(panels(body).map(({ seller, choices }) => ({ seller, choices }))).toEqual([{ seller: "Ama Crafts", choices: ["option so_ama", "option so_ama_pick"] }, { seller: "Kofi Tools", choices: ["option1 so_kofi", "option1 so_kofi_bus"] }])
  expect(panels(body)[0]!.body).toContain("1 × Goods of ama")
  for (const some of [[["option", "so_ama"]], [["option", "so_ama"], ["option1", "so_ama_pick"]]]) expect((await go(`${page}/checkout/save-delivery`, some)).to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  const { placed, id, link } = await bought(go)
  expect(shop.back.state.orders.get(id).shipping_methods.map((m: any) => m.shipping_option_id)).toEqual(["so_ama", "so_kofi"]); expect(shop.back.state.orders.get(id).total).toBe(40 + 25 + 30 + 17)
  for (const x of ["Sold by Ama Crafts", "Sold by Kofi Tools"]) expect(words(placed.body)).toContain(x)
  // Without our back end the order still says whose the goods are.
  expect(words((await go(link)).body)).toMatch(/Your order, seller by seller .*Ama Crafts .*1 × Goods of ama .*Kofi Tools .*1 × Goods of kofi/)
})

it("shows on the last step what each seller brings and costs", async () => {
  const go = await basket("ama", "kofi"); await go(`${page}/checkout/save-delivery`, { option: "so_ama_pick", option1: "so_kofi" })
  const said = words((await go(`${page}/checkout/pay`)).body)
  expect(said).toMatch(/Ama Crafts Pick up at Ama Free Kofi Tools Delivery by Kofi GH₵17\.00/); expect(said).toContain("2 deliveries")
})

it("keeps the bus station of the seller who sends by bus", async () => {
  const go = await basket("ama", "kofi")
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_ama", option1: "so_kofi_bus", station1: "" })).to).toBe(`${site}${page}/checkout/delivery?error=station`)
  await go(`${page}/checkout/save-delivery`, { option: "so_ama", option1: "so_kofi_bus", station1: "Circle" })
  expect([...shop.back.state.carts.values()].at(-1).shipping_address.address_2).toBe("Bus station: Circle")
})

it("charges nothing for a seller whose goods were taken out, and asks again when one is added", async () => {
  const go = await basket("ama"); expect(panels((await go(`${page}/checkout/delivery`)).body)).toEqual([])
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_ama" })).to).toBe(`${site}${page}/checkout/pay`)
  await go(`${page}/basket/add`, { variant: "variant_kofi", handle: "goods-kofi", quantity: "1" })
  expect((await go(`${page}/checkout/pay`)).to).toBe(`${site}${page}/checkout/delivery`)
  // Ama's goods go, and her delivery stays on the basket until Medusa looks at it again.
  const cart = [...shop.back.state.carts.values()].at(-1); await go(`${page}/basket/update`, { line: cart.lines[0].id, quantity: "0" }); expect(cart.ways.map((w: any) => w.id)).toEqual(["so_ama"])
  expect((await go(`${page}/checkout/pay`)).to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  expect((await go(`${page}/checkout/save-delivery`, { option: "so_kofi" })).to).toBe(`${site}${page}/checkout/pay`); expect(cart.ways.map((w: any) => w.id)).toEqual(["so_kofi"])
  expect(total((await go(`${page}/checkout/pay`)).body)).toBe(String(25 + 17))
})

it("carries every seller's delivery into the copy of a basket that went to the payment page", async () => {
  shop.back.state.paid = false; const go = await basket("ama", "kofi"); await go(`${page}/checkout/save-delivery`, { option: "so_ama", option1: "so_kofi" })
  await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total: total((await go(`${page}/checkout/pay`)).body) }); const first = [...shop.back.state.carts.values()].at(-1)
  await go(`${page}/basket/add`, { variant: "variant_ama", handle: "goods-ama", quantity: "1" })
  const copy = [...shop.back.state.carts.values()].at(-1); expect(copy.id).not.toBe(first.id); expect(copy.ways.map((w: any) => w.id)).toEqual(["so_ama", "so_kofi"])
})

it("sells the shop's own goods beside those of others, and says so when a seller doesn't deliver", async () => {
  Object.assign(shop.back.state.sellers!, { [KOFI]: [] })
  const go = await basket("ama", "kofi"), { body } = await go(`${page}/checkout/delivery`)
  expect(words(body)).toContain("This seller has no delivery choice for this address yet"); expect(body).not.toMatch(/<button[^>]*>Continue/)
  const own = await basket("1", "ama"), [first] = panels((await own(`${page}/checkout/delivery`)).body); expect(first).toMatchObject({ seller: "Seller Ltd", choices: [] })
})

it("shows each seller's parcels and answers, and sends a return to that seller once", async () => {
  const go = await basket("ama", "kofi"), { id, link } = await bought(go), items = shop.back.state.orders.get(id).items, prt = `prt_${randomUUID()}`, at = "2026-12-28T10:00:00.000Z"
  const part = (over: object) => ({ id: `prt_${randomUUID()}`, seller: "Ama Crafts", own: false, state: "ready", deliveryBy: "Delivery by Ama", lines: [{ line: items[0].id, pieces: 1, back: 1 }], parcels: [], returns: [], refunded: 0, returnable: false, returnUntil: null, ...over })
  const kofi = { id: prt, seller: "Kofi Tools", state: "delivered", deliveryBy: "Delivery by Kofi", lines: [{ line: items[1].id, pieces: 1, back: 1 }], parcels: [{ lines: [{ line: items[1].id, pieces: 1 }], carrier: "Rider One", tracking: "T9", state: "delivered", at }], returnable: true, returnUntil: "2027-01-11T10:00:00.000Z" }
  desk.state.parts[id] = [part({}), part(kofi)]
  const seen = await go(link), said = words(seen.body)
  expect(said).toMatch(/Ama Crafts Status: Being prepared/); expect(said).toMatch(/Kofi Tools Status: Delivered/); expect(said).toContain("Sent with Rider One. Number: T9"); expect(said).toContain("until Monday 11 January")
  expect(seen.body.match(/\/return\?part=[\w-]+(?=")/g)).toEqual([`/return?part=${prt}`]); expect(seen.body).not.toContain(`${link}/return"`)
  const form = await go(`${link}/return?part=${prt}`), key = form.body.match(/name="key" value="([^"]+)"/)![1]!, ask = { part: prt, key, [`r.${items[1].id}`]: "1", reason: "late", condition: "opened", note: "It hums" }
  expect(words(form.body)).toContain("Goods of kofi"); expect(form.body).not.toContain(`name="r.${items[0].id}"`)
  // No more than can come back, and nothing of another seller.
  for (const wrong of [{ ...ask, [`r.${items[1].id}`]: "2" }, { ...ask, [`r.${items[0].id}`]: "1" }, { ...ask, key: "x" }]) expect((await go(`${link}/return/send`, wrong)).to).toContain("error=return_details")
  expect(desk.state.back).toEqual([])
  const sent = await go(`${link}/return/send`, ask); await go(`${link}/return/send`, ask)
  expect(desk.state.back).toEqual([{ shop: "north", order: id, part: prt, lines: [{ line: items[1].id, pieces: 1 }], reason: "other", condition: "opened", note: "It hums", key }]); expect(words((await go(sent.to!)).body)).toContain("The seller has your request")
  desk.state.over = true; expect(words((await go((await go(`${link}/return/send`, ask)).to!)).body)).toContain("can’t be sent back any more"); desk.state.over = false
  // Nobody knows whether it arrived: the form comes back with the same key, and with what was typed.
  desk.state.lost = true; const again = await go((await go(`${link}/return/send`, ask)).to!); desk.state.lost = false
  expect(again.body).toContain(`name="key" value="${key}"`); expect(again.body).toContain("It hums"); expect((await go(`${link}/return/send`, ask)).to).toContain("sent="); expect(desk.state.back).toHaveLength(1)
  desk.state.parts[id] = [part({}), part({ ...kofi, returns: [{ id: "rtn_1", lines: [{ line: items[1].id, pieces: 1 }], state: "refused", answer: "It is meant to hum", at }], returnable: false, refunded: 550 })]
  const later = words((await go(link)).body); expect(later).toContain("The seller’s answer: It is meant to hum"); expect(later).toContain("Paid back to you: GH₵5.50")
})

it("sells and shows orders while the dashboard and our back end are away", async () => {
  desk.state.down = true
  const go = await basket("ama", "kofi"), { link, id } = await bought(go); shop.back.state.orders.get(id).items[0].detail = { fulfilled_quantity: 1, delivered_quantity: 1 }
  const said = words((await go(link)).body); expect(said).toMatch(/Ama Crafts Status: Delivered/); expect(said).toMatch(/Kofi Tools 1 × Goods of kofi/); expect(said).not.toContain("Ask to return something")
})
