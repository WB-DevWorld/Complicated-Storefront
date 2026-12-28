// A basket with goods of two sellers and of the shop itself, through CETECH Medusa's real code. Start Medusa with tests/real/medusa.sh first.
import { readFileSync } from "node:fs"
import { afterAll, beforeAll, expect, it } from "vitest"
import { site, startShop, visitor } from "../web/start"
import { paystack } from "./paystack.mjs"
import { aPhone, admin, seed } from "./seed.mjs"

const url = process.env.MEDUSA_URL ?? "http://localhost:9000", page = "/shop/gh/en", run = Date.now(), email = `sellers${run}@example.test`
let shop: Awaited<ReturnType<typeof startShop>>, call: Awaited<ReturnType<typeof admin>>
const bank = paystack(9922, url, process.env.PAYSTACK_SECRET_KEY ?? "sk_test_ci_never_charges")
/** What each seller has in Medusa: a shipping profile of its own, two ways to deliver and one product, all marked with its place. */
const sellers: Record<string, { ways: string[]; variant: string; product: string; handle: string }> = {}

beforeAll(async () => {
  call = await admin(url); await seed(call)
  const { sales_channels: [channel] } = await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)
  const { stock_locations } = await call("/admin/stock-locations?fields=id,name,*fulfillment_sets,*fulfillment_sets.service_zones"), location = stock_locations.find((l: { name: string }) => l.name.startsWith("Consolidated"))
  const zone = location.fulfillment_sets.flatMap((f: { service_zones: object[] }) => f.service_zones)[0]
  for (const [name, price, fee] of [["Ama Crafts", 49.99, 30], ["Kofi Tools", 12.5, 17]] as const) {
    const key = name.split(" ")[0]!.toLowerCase(), metadata = { core: { place: `plc_${key}_${run}`, seller: name } }, handle = `goods-${key}-${run}`
    const { shipping_profile } = await call("/admin/shipping-profiles", "POST", { name: `${name} ${run}`, type: "seller" }), ways: string[] = []
    for (const [label, amount, code] of [[`Delivery by ${name}`, fee, `${key}-delivery-standard`], [`Pick up at ${name}`, 0, `${key}-pickup`]] as const)
      ways.push((await call("/admin/shipping-options", "POST", { name: label, service_zone_id: zone.id, shipping_profile_id: shipping_profile.id, provider_id: "manual_manual", price_type: "flat", type: { label, description: "Test", code }, prices: [{ currency_code: "ghs", amount }], rules: [], metadata })).shipping_option.id)
    const { product } = await call("/admin/products", "POST", { title: `Goods of ${name}`, handle, status: "published", options: [{ title: "Size", values: ["One"] }], shipping_profile_id: shipping_profile.id, sales_channels: [{ id: channel.id }], metadata, variants: [{ title: "One", sku: handle, options: { Size: "One" }, manage_inventory: true, prices: [{ currency_code: "ghs", amount: price }] }] })
    const { variants: [v] } = await call(`/admin/products/${product.id}/variants?fields=id,inventory_items.inventory_item_id`)
    await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: location.id, stocked_quantity: 50 })
    sellers[key] = { ways, variant: v.id, product: product.id, handle }
  }
  const [north] = JSON.parse(readFileSync("config/test.json", "utf8"))
  shop = await startShop({ real: { url, key: process.env.MEDUSA_KEY! }, record: { marketplace: true, medusa: { ...north.medusa, salesChannelId: channel.id } } })
}, 60_000)
// Other tests on this Medusa expect the choices of the shop alone.
afterAll(async () => { for (const s of Object.values(sellers)) { await call(`/admin/products/${s.product}`, "POST", { status: "draft" }); for (const id of s.ways) await call(`/admin/shipping-options/${id}`, "DELETE") }; await shop?.stop(); bank.server.close() })

const words = (body: string) => body.replace(/<script.*?<\/script>/gs, "").replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")
const panels = (body: string) => [...body.matchAll(/<fieldset><legend>([^<]*)<\/legend>(.*?)<\/fieldset>/gs)].map((m) => ({ seller: m[1]!, choices: [...m[2]!.matchAll(/name="option\d*"[^>]*value="([^"]+)"/g)].map((c) => c[1]!), of: m[2]!.match(/name="(option\d*)"/)?.[1] }))

/** The basket as Medusa has it. */
const cartOf = async (go: ReturnType<typeof visitor>) => (await (await fetch(`${url}/store/carts/${decodeURIComponent(go.jar.get("sf_north_cart_gh")!).split("~")[0]!}?fields=id,total,*items,*shipping_methods`, { headers: { "x-publishable-api-key": process.env.MEDUSA_KEY! } })).json()).cart

it("takes one payment for goods of two sellers and of the shop, with a delivery of each", async () => {
  const go = visitor(), delivery = () => go(`${page}/checkout/delivery`), { ama, kofi } = sellers as Record<"ama" | "kofi", (typeof sellers)[string]>
  for (const s of [ama, kofi]) await go(`${page}/basket/add`, { variant: s.variant, handle: s.handle, quantity: "2" })
  await go(`${page}/basket/add`, { variant: (await go(`${page}/products/angle-grinder`)).body.match(/name="variant"[^>]*value="([^"]+)"/)![1]!, handle: "angle-grinder", quantity: "1" })
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  const asked = panels((await delivery()).body)
  expect(asked.map((p) => p.seller)).toEqual(["Ama Crafts", "Kofi Tools", "North Tools"]); expect(new Set(asked[0]!.choices)).toEqual(new Set(ama.ways)); expect(new Set(asked[1]!.choices)).toEqual(new Set(kofi.ways))
  // The shop's own part has none of the sellers' choices.
  const own = asked[2]!.choices; expect(own.length).toBeGreaterThan(0); expect(own.filter((id) => [...ama.ways, ...kofi.ways].includes(id))).toEqual([])
  const pickup = own[0]!
  expect((await go(`${page}/checkout/save-delivery`, { option: ama.ways[0]!, option1: kofi.ways[0]!, option2: pickup })).to).toBe(`${site}${page}/checkout/pay`)
  const read = () => cartOf(go)
  expect((await read()).shipping_methods).toHaveLength(3)

  // Kofi's goods are taken out: nobody is charged for bringing them.
  const lines = (await read()).items as { id: string; variant_id: string }[]
  await go(`${page}/basket/update`, { line: lines.find((l) => l.variant_id === kofi.variant)!.id, quantity: "0" })
  const pay = await go(`${page}/checkout/pay`); expect(pay.status).toBe(200); expect((await read()).shipping_methods.map((m: { shipping_option_id: string }) => m.shipping_option_id).sort()).toEqual([ama.ways[0]!, pickup].sort())
  // They come back, and their delivery has to be chosen again.
  await go(`${page}/basket/add`, { variant: kofi.variant, handle: kofi.handle, quantity: "2" }); expect((await go(`${page}/checkout/pay`)).to).toBe(`${site}${page}/checkout/delivery`)
  const again = panels((await delivery()).body), of = (seller: string) => again.find((p) => p.seller === seller)!.of!
  await go(`${page}/checkout/save-delivery`, { [of("Ama Crafts")]: ama.ways[0]!, [of("Kofi Tools")]: kofi.ways[0]!, [of("North Tools")]: pickup })

  const total = (await go(`${page}/checkout/pay`)).body.match(/name="total" value="([^"]+)"/)![1]!, start = await go(`${page}/checkout/start`, { provider: "pp_matlao-paystack_paystack", total }), reference = start.to!.split("/").pop()!
  bank.pay(reference); expect((await go(`/shop/payment/return?reference=${reference}`)).to).toBe(`${site}${page}/order`)
  const placed = await go(`${page}/order`), link = placed.body.match(/href="([^"]+\/order\/[\w-]+)"/)![1]!
  for (const s of ["Ama Crafts", "Kofi Tools", "North Tools"]) expect(words(placed.body)).toContain(`Sold by ${s}`)
  // In another browser, seller by seller, from Medusa alone.
  const seen = words((await visitor()(link)).body).split("seller by seller")[1]!
  for (const goods of ["Ama Crafts 2 × Goods of Ama Crafts", "Kofi Tools 2 × Goods of Kofi Tools", "North Tools 1 × Angle grinder"]) expect(seen).toContain(goods)
  const { orders } = await call(`/admin/orders?q=${encodeURIComponent(email)}&fields=id,total,*shipping_methods`)
  expect(orders).toHaveLength(1); expect(orders[0].total).toBe(Number(total)); expect(orders[0].shipping_methods).toHaveLength(3)
}, 60_000)

it("never lets a seller's delivery stay for goods that left with it", async () => {
  const go = visitor(), { ama, kofi } = sellers as Record<"ama" | "kofi", (typeof sellers)[string]>
  await go(`${page}/basket/add`, { variant: ama.variant, handle: ama.handle, quantity: "1" })
  await go(`${page}/checkout/save-address`, { email, first_name: "Ama", last_name: "Test", phone: aPhone(), address_1: "1 Test Street", address_2: "", city: "Accra", province: "Greater Accra", postal_code: "" })
  await go(`${page}/checkout/save-delivery`, { option: ama.ways[0]! })
  await go(`${page}/basket/add`, { variant: kofi.variant, handle: kofi.handle, quantity: "1" })
  const line = (await cartOf(go)).items.find((l: { variant_id: string }) => l.variant_id === ama.variant).id
  await go(`${page}/basket/update`, { line, quantity: "0" })
  // Medusa itself keeps Ama's delivery here, and would charge both.
  expect((await go(`${page}/checkout/pay`)).to).toBe(`${site}${page}/checkout/delivery?error=delivery_again`)
  await go(`${page}/checkout/save-delivery`, { option: kofi.ways[0]! })
  expect((await go(`${page}/checkout/pay`)).body).toContain('name="total" value="29.5"')
})
