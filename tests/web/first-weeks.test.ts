// A shop on its first day: a few products, some without a photo, and no categories yet. Build first, as for the other tests here.
import { afterAll, beforeAll, expect, it } from "vitest"
import { startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
const go = visitor(), page = async (path: string) => (await go(`/shop/gh/en${path}`)).body.replaceAll("<!-- -->", "")
const points = "<p>A strong saw.</p><ul><li>Cuts wood</li><li>Folds shut</li><li>Weighs 300 g</li></ul>", photo = (n: number) => `http://127.0.0.1:4100/saw-${n}.jpg`
const saw = (n: number, brand: string, description: string, picture = true, specs = 0) => ({
  id: `prod_s${n}`, title: `Saw ${n}`, handle: `saw-${n}`, description, thumbnail: picture ? photo(n) : null, images: picture ? [{ id: `i${n}`, url: photo(n) }] : [], created_at: `2026-01-0${n}`, updated_at: "2026-01-09T00:00:00Z",
  metadata: { cetech_brand: brand, cetech_specifications: Array.from({ length: specs }, (_, i) => ({ name: `Fact ${i}`, value: `Value ${i}` })) }, categories: [], options: [], collection_id: null,
  variants: [{ id: `v_s${n}`, title: "One", sku: `S${n}`, manage_inventory: false, allow_backorder: false, options: [], prices: [], calculated_price: { calculated_amount: 40 + n, original_amount: 40 + n, currency_code: "ghs" } }],
})
beforeAll(async () => {
  shop = await startShop()
  shop.back.state.more = [saw(5, "Ash", points), saw(4, "Birch", "<p>No list.</p>"), saw(3, "Cedar", points, false), saw(2, "Birch", points), saw(1, "Ash", "<p>Plain.</p>", true, 9)]
  // What the PIM can say beside the words and the table, for one of them.
  Object.assign(shop.back.state.more[1]!, { subtitle: "Cuts branches.", external_id: "SAW-4" })
  Object.assign(shop.back.state.more[1]!.metadata, { cetech_model: "B-4", cetech_key_features: { en: ["Stays sharp"], fr: ["Reste affûtée"] }, cetech_applications: ["Pruning"], cetech_questions: [{ question: "Is it safe?", answer: "It locks." }], cetech_related: { needs: ["SAW-4", "SAW-5", "NOBODY"] } })
  Object.assign(shop.back.state.more[0]!, { external_id: "SAW-5" })
})
afterAll(() => shop?.stop())

it("looks closer at one product that has a photo and points of its own, and names the brands", async () => {
  const body = await page(""), closer = body.match(/<section[^>]*spotlit.*?<\/section>/s)?.[0] ?? ""
  // Not the one in the opening, nor the one without a list, nor the one without a photo.
  expect(closer).toContain('<h2 id="closer">Saw 2</h2>'); expect(closer).toContain("<li>Folds shut</li>"); expect(closer).toContain('href="/shop/gh/en/products/saw-2"')
  expect(body).toContain('id="makers-row"'); for (const brand of ["Ash", "Birch", "Cedar"]) expect(body).toContain(`<strong>${brand}</strong>`)
})
it("puts the words under the picture, and a long table of facts below", async () => {
  const short = await page("/products/saw-2"), long = await page("/products/saw-1")
  expect(short).toMatch(/class="product tucked".*class="told".*id="description".*<\/article>/s); expect(short).not.toContain('class="under"')
  expect(long).toMatch(/class="told".*id="description".*<\/article>.*class="under".*id="specs"/s)
  expect(long.match(/id="description"/g)).toHaveLength(1)
})
it("tells what the PIM knows about a product, and what goes with it, once", async () => {
  const body = await page("/products/saw-4")
  expect(body).toContain('<p class="brief">Cuts branches.</p>'); expect(body).toMatch(/id="features".*<li>Stays sharp<\/li>/s)
  expect(body).toMatch(/Model<\/th><td>B-4</); expect(body).toMatch(/Suitable for<\/th><td>Pruning</); expect(body).toMatch(/id="questions".*<dt>Is it safe\?<\/dt><dd>It locks\.</s)
  // Never the product itself, a code nobody has, or the same product again among the others like it.
  const cards = [...body.matchAll(/<h3>([^<]+)</g)].map((m) => m[1])
  expect(body).toMatch(/goes-with"><h2>You may also need</); expect(cards.filter((c) => c === "Saw 5")).toHaveLength(1); expect(cards).not.toContain("Saw 4")
  const without = await page("/products/saw-2"); for (const part of ["brief", "highlights", "asks", "goes-with"]) expect(without).not.toContain(`class="${part}"`)
  expect(JSON.parse((await go("/shop/gh/en/products/saw-4/quick")).body).text).toBe("Cuts branches.")
  expect((await go("/shop/tg/fr/products/saw-4")).body).toContain("Reste affûtée")
})
it("sends ways on with an address that doesn't exist", async () => {
  // The browser draws this page; tests/access looks at it there.
  const { status, body } = await go("/shop/gh/en/nothing-here")
  expect(status).toBe(404); expect(body).toContain("ways-on"); expect(body).toContain("nothing missing")
})
