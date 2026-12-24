// Lists, filters and the product page, in the built app with a pretend Medusa. Build first, as for tests/web.
import { afterAll, beforeAll, expect, it } from "vitest"
import { startShop, visitor } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>
const get = async (path: string) => visitor()(`/shop/gh/en${path}`)
const titles = (body: string) => [...body.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1])

const thing = (n: number, more: Record<string, unknown> = {}, price: number | null = n, stock = 5) => ({
  id: `prod_t${n}`, title: `Tin ${n}`, handle: `tin-${n}`, description: "<p>Good <b>tin</b><script>alert(1)</script></p>", thumbnail: null, images: [], created_at: `2026-01-${String(n).padStart(2, "0")}`,
  metadata: { cetech_brand: n % 2 ? "Odd" : "Even", cetech_specifications: [{ name: "Finish", value: n > 20 ? "Gloss" : "Matt" }], cetech_documents: [{ title: "Data sheet", url: "https://files.test/a.pdf" }, { title: "Bad", url: "javascript:alert(1)" }] },
  categories: [{ id: "c_paint", name: "Paint", handle: "paint" }], options: [], collection_id: n < 3 ? "col_1" : null,
  variants: [{ id: `v_${n}`, title: "One", sku: `T${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [], prices: [], ...(price === null ? {} : { calculated_price: { calculated_amount: price, currency_code: "ghs" } }) }], ...more,
})
const size = (id: string, value: string, amount: number, stock: number) => ({ id, title: value, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [{ option_id: "o1", value }], prices: [], calculated_price: { calculated_amount: amount, currency_code: "ghs" } })

beforeAll(async () => {
  shop = await startShop()
  shop.back.state.categories = [{ id: "c_home", name: "Home", handle: "home", parent_category_id: null, rank: 0, description: "Everything for the house." }, { id: "c_paint", name: "Paint", handle: "paint", parent_category_id: "c_home", rank: 0 }]
  shop.back.state.collections = [{ id: "col_1", title: "Best", handle: "best" }]
  shop.back.state.more = [...Array.from({ length: 27 }, (_, i) => thing(i + 1)), thing(28, {}, null), thing(29, {}, 3000, 0),
    thing(30, { handle: "bucket", title: "Bucket", options: [{ id: "o1", title: "Size", values: [{ value: "4L" }, { value: "20L" }, { value: "50L" }] }], variants: [size("b4", "4L", 40, 0), size("b20", "20L", 100, 3), size("b50", "50L", 200, 9)] })]
})
afterAll(() => shop?.stop())

it("shows a category with everything under it, and the way to it", async () => {
  const { status, body } = await get("/categories/home")
  expect(status).toBe(200)
  expect(body).toContain("Everything for the house."); expect(titles(body)).toHaveLength(24); expect(body).toContain('href="/shop/gh/en/categories/paint"')
  expect((await get("/categories/paint")).body).toMatch(/aria-current="page">Paint</)
})
it("sorts and filters on the server, by address alone", async () => {
  expect(titles((await get("/categories/paint?sort=price-asc")).body).slice(0, 3)).toEqual(["Tin 1", "Tin 2", "Tin 3"])
  expect(titles((await get("/categories/paint?sort=price-desc")).body)[0]).toBe("Bucket") // Tin 29 costs more, but is out of stock
  const narrowed = (await get("/categories/paint?brand=Even&min=20&stock=1&s.Finish=Gloss&sort=price-asc")).body
  expect(titles(narrowed)).toEqual(["Tin 22", "Tin 24", "Tin 26", "Bucket"])
  expect(narrowed).toContain("Clear all filters")
})
it("tells crawlers to leave filtered and sorted links alone", async () => {
  const { body } = await get("/categories/paint?brand=Even")
  for (const [a] of body.matchAll(/<a [^>]*href="[^"]*\?[^"]*"[^>]*>/g)) if (/[?;&](brand|sort|stock|min|max|s\.)/.test(a)) expect(a).toContain("nofollow")
})
it("helps when nothing is left, and when nothing is found", async () => {
  const { status, body } = await get("/categories/paint?min=9000000")
  expect(status).toBe(200); expect(body).toContain("Nothing matches these filters."); expect(body).toContain("Clear all filters")
})
it("finds a product by its brand, its code and a slip of the pen, and says when it is only close", async () => {
  expect(titles((await get("/search?q=odd&stock=1")).body)).toContain("Tin 1")
  expect(titles((await get("/search?q=T12")).body)).toEqual(["Tin 12"])
  expect(titles((await get("/search?q=bukcet")).body)).toEqual(["Bucket"])
  const close = (await get("/search?q=yellow+bucket")).body
  expect(titles(close)).toEqual(["Bucket"]); expect(close).toContain("These are the closest.")
  expect((await get("/search?q=zzzzzz")).body).toContain("Nothing matches")
})

it("shows a collection, and sends old search addresses to the search page", async () => {
  expect(titles((await get("/collections/best")).body).sort()).toEqual(["Tin 1", "Tin 2"])
  expect((await get("?q=a%20b")).to).toBe("http://company.localhost:4000/shop/gh/en/search?q=a+b")
})
it("opens a product on a size that can be bought, and shows one that can't as sold out", async () => {
  const { body } = await get("/products/bucket")
  expect(body).toContain("GH₵100.00"); expect(body).toContain("Left in stock: 3"); expect(body).toMatch(/name="variant" value="b20"/); expect(body).toMatch(/max="3"/)
  const four = (await get("/products/bucket?v=b4")).body
  expect(four).toContain("Out of stock"); expect(four).not.toMatch(/name="variant"/)
})
it("offers several sizes in one form, without the ones that are gone", async () => {
  const { body } = await get("/products/bucket")
  expect(body).toContain('name="q.b20"'); expect(body).toContain('name="q.b50"'); expect(body).not.toContain('name="q.b4"')
  // The basket takes exactly the fields this page sends.
  const form = body.match(/<details class="panel sizes">.*?<\/details>/s)![0], names = [...form.matchAll(/name="([^"]+)"/g)].map((m) => m[1]!)
  expect(names).toEqual(["handle", "q.b20", "q.b50"])
  const go = visitor()
  expect((await go(form.match(/action="([^"]+)"/)![1]!, { handle: "bucket", "q.b20": "2", "q.b50": "3" })).to).toMatch(/\/basket$/)
  expect((await go("/shop/gh/en/basket/count")).body).toBe('{"count":5}')
})
it("keeps the catalogue's tags but not its scripts, and links only safe files", async () => {
  const { body } = await get("/products/tin-3")
  expect(body).toContain("<p>Good <strong>tin</strong></p>"); expect(body).toContain('href="https://files.test/a.pdf"'); expect(body).not.toMatch(/href="javascript:/)
})
it("offers no account in a shop without sign-in", async () => expect((await get("")).body).not.toContain("/gh/en/account"))

it("says when a price is missing instead of showing nought", async () => {
  const { body } = await get("/products/tin-28")
  expect(body).toContain("Price on request"); expect(body).not.toContain("GH₵0")
})

// The third test shop has the bloom design, and the same goods.
const bloom = async (path = "") => visitor()(`/gh/en${path}`, undefined, { port: 3100, host: "spring.localhost:3100" })
it("draws the bloom home page: pictures for categories, the newest product, no more than one first picture", async () => {
  shop.back.state.categories.push({ id: "c_wood", name: "Wood", handle: "wood", parent_category_id: null, rank: 1 })
  shop.back.state.more.push(thing(31, { thumbnail: "http://127.0.0.1:4950/a.jpg", images: [{ url: "http://127.0.0.1:4950/a.jpg" }], created_at: "2027-01-01", categories: [{ id: "c_wood" }] }))
  const { status, body } = await bloom()
  expect(status).toBe(200)
  expect(body).toContain('data-design="bloom"'); expect(body.replace(/<!-- -->/g, "")).toContain("<h1>Spring Beauty Ghana</h1>"); expect(body).toContain("Gentle care for skin and hair.")
  expect(body.match(/<h1/g)).toHaveLength(1); expect(body.match(/<img [^>]*fetchPriority="high"/g)).toHaveLength(1)
  const names = body.match(/<nav class="names".*?<\/nav>/s)![0]
  expect(names).toContain('href="/gh/en/categories/wood"'); expect(names).toContain("a.webp")
})
it("searches, sorts and sells in the bloom design as everywhere", async () => {
  expect((await bloom()).body).toMatch(/id="find"[^>]*popover.*?<form role="search" action="\/gh\/en\/search"/s)
  expect(titles((await bloom("/categories/paint?sort=price-asc")).body).slice(0, 2)).toEqual(["Tin 1", "Tin 2"])
  const { body } = await bloom("/products/tin-3")
  expect(body).toMatch(/<details class="facts"><summary><h2>Specifications/); expect(body).toMatch(/<details class="facts" open=""><summary><h2>Description/); expect(body).toMatch(/name="variant" value="v_3"/)
})
it("leads the studio design with a product and shows each category by one of its own", async () => {
  const south = async (path: string) => (await visitor()(path, undefined, { port: 3100, host: "south.localhost:3100" })).body
  const home = await south("/gh/en")
  expect(home).toContain('data-design="studio"')
  expect(home.match(/<h1/g)).toHaveLength(1)
  expect(home).toMatch(/class="lead"[\s\S]*href="\/gh\/en\/products"/)
  expect(home).toMatch(/class="rounds"[\s\S]*href="\/gh\/en\/categories\/home"/)
  expect(home.match(/<img [^>]*fetchPriority="high"/g)).toHaveLength(1)
})
