// What a customer can do with a basket and an order besides paying: send the basket to somebody.
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest"
import { APP, site, startShop, visitor } from "./start"

process.env.SESSION_SECRET = "test-only" // The same as the shop's in start.ts.
let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ record: { shareBasket: true } }) })
afterAll(() => shop?.stop())

const page = "/shop/gh/en"
const kind = (id: string, title: string, stock: number) => ({ id, title, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [], prices: [], calculated_price: { calculated_amount: 40, currency_code: "ghs" } })
const bucket = { id: "prod_b", title: "Bucket", handle: "bucket", description: "", thumbnail: null, images: [], metadata: { company_name: "Seller Ltd" }, categories: [], variants: [kind("variant_b4", "Small", 3), kind("variant_b20", "Large", 0)] }
beforeEach(() => { Object.assign(shop.back.state, { more: [bucket], calls: [] }) })
const plain = (html: string) => html.replace(/<!-- -->/g, "")
const changes = () => shop.back.state.calls.filter((c) => c.method !== "GET").map((c) => c.path)
const fields = (html: string) => [...html.matchAll(/<input[^>]*name="(q\.[^"]+)"[^>]*>/g)].map((m) => [m[1]!, m[0].match(/ value="(\d+)"/)?.[1] ?? ""])
const lines = (n = -1) => [...shop.back.state.carts.values()].at(n)!.lines.map((l: { variant: string; quantity: number }) => [l.variant, l.quantity])

it("sends a basket as a link that puts the same goods in another person's own basket", async () => {
  const worker = visitor()
  await worker(`${page}/basket/add`, { variant: "variant_1", quantity: "10" })
  const basket = (await worker(`${page}/basket`)).body, link = basket.match(/readOnly="" value="([^"]+)"/i)![1]!
  expect(link).toBe(`${site}${page}/basket/shared?p=1.10`)
  // The same link in the message for WhatsApp, with the shop's name.
  const chat = new URL(basket.match(/href="(https:\/\/wa\.me\/\?text=[^"]+)"/)![1]!).searchParams.get("text")!
  expect(chat).toBe(`Products picked at North Tools: ${link}`)
  shop.back.state.calls = []
  const payer = visitor(), { status, body, headers } = await payer(link)
  expect(status).toBe(200); expect(plain(body)).toContain("Products picked for you"); expect(body).toMatch(/noindex, nofollow/)
  // Opening it, as a chat's preview does, changes nothing and keeps nothing.
  expect(changes()).toEqual([]); expect(payer.jar.size).toBe(0); expect(headers["set-cookie"]).toBeUndefined()
  expect(fields(body)).toEqual([["q.variant_1", "10"]])
  const before = shop.back.state.carts.size
  expect((await payer(`${page}/basket/add`, Object.fromEntries(fields(body)))).to).toBe(`${site}${page}/basket`)
  expect(shop.back.state.carts.size).toBe(before + 1); expect(lines()).toEqual([["variant_1", 10]])
  expect((await payer(`${page}/basket`)).body).toContain("GH₵1,100.00")
  // The worker's basket is still theirs, and still full.
  expect((await worker(`${page}/basket`)).body).toContain("GH₵1,100.00")
})

it("keeps what the payer has already, and says so first", async () => {
  const payer = visitor()
  await payer(`${page}/basket/add`, { variant: "variant_1", quantity: "1" })
  const { body } = await payer(`${page}/basket/shared?p=b4.2`)
  expect(plain(body)).toContain("Your basket already has products in it")
  expect(lines()).toEqual([["variant_1", 1]])
  await payer(`${page}/basket/add`, Object.fromEntries(fields(body)))
  expect(lines()).toEqual([["variant_1", 1], ["variant_b4", 2]])
})

it("shows today's price and stock, and names what can't be had", async () => {
  const body = plain((await visitor()(`${page}/basket/shared?p=1.2-b4.9-b20.1-old.1`)).body)
  expect(body).toContain("GH₵120.00"); expect(body).toContain("Left in stock: 3")
  expect(fields(body).map(([n]) => n)).toEqual(["q.variant_1", "q.variant_b4"])
  expect(body.match(/Can’t be ordered now.*?<\/ul>/s)![0]).toMatch(/Bucket, Large.*A product that is no longer sold here/s)
  // Nothing left at all: no button to press.
  const none = (await visitor()(`${page}/basket/shared?p=b20.1`)).body
  expect(none).not.toContain("Put these in my basket")
})

it("takes no link it did not make, asks Medusa nothing for it, and shows nothing of it", async () => {
  shop.back.state.calls = []
  for (const p of ["", "1.0", "1.2-1.2", "../carts/cart_1.1", "<script>.1", "x".repeat(4000)]) {
    const { status, body } = await visitor()(`${page}/basket/shared?p=${encodeURIComponent(p)}`)
    expect(status).toBe(200); expect(body, p.slice(0, 20)).toContain("This link is not complete")
  }
  expect(shop.back.state.calls.filter((c) => c.path.includes("variants"))).toEqual([])
})

it("says it in French, and where nobody can pay", async () => {
  expect((await visitor()("/shop/tg/fr/basket/shared?p=1.1")).body).toContain("Des produits choisis pour vous")
})

it("is not there in a shop that did not switch it on", async () => {
  const other = { port: APP, host: "south.localhost:3100" }
  expect((await visitor()("/gh/en/basket/shared?p=1.1", undefined, other)).status).toBe(404)
})
