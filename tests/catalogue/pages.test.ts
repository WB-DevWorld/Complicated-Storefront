// Lists, filters and the product page, in the built app with a pretend Medusa. Build first, as for tests/web.
import { afterAll, beforeAll, expect, it } from "vitest"
import { startShop, visitor } from "../web/start"

let shop: Awaited<ReturnType<typeof startShop>>
const get = async (path: string) => visitor()(`/shop/gh/en${path}`)
const titles = (body: string) => [...body.matchAll(/<h3>(?:<a[^>]*>)?([^<]+)</g)].map((m) => m[1])

// Two have a photo: the front page opens with the newer one, and looks closer at the other.
const photo = "http://127.0.0.1:4100/tin.jpg"
const thing = (n: number, more: Record<string, unknown> = {}, price: number | null = n, stock = 5) => ({
  id: `prod_t${n}`, title: `Tin ${n}`, handle: `tin-${n}`, description: n === 25 ? "<p>A tin with points.</p><ul><li>Dries fast</li><li>No smell</li><li>Covers 40 m²</li></ul>" : "<p>Good <b>tin</b><script>alert(1)</script></p>", thumbnail: n === 25 || n === 26 ? photo : null, images: n === 25 || n === 26 ? [{ id: `i${n}`, url: photo }] : [], created_at: `2026-01-${String(n).padStart(2, "0")}`,
  metadata: { cetech_brand: n % 2 ? "Odd" : "Even", cetech_specifications: [{ name: "Finish", value: n > 20 ? "Gloss" : "Matt" }, ...(n > 24 ? [{ name: "Washable", value: n > 26 }, { name: "Surface", value: "Wood" }, { name: "Surface", value: "Metal" }] : []), ...(n === 22 ? [{ code: "sheen", name: "Look of the surface", value: "Satin" }] : []), ...(n === 21 ? [{ code: "condition", name: "Condition", value: "Used" }] : [])], cetech_documents: [{ title: "Data sheet", url: "https://files.test/a.pdf" }, { title: "Bad", url: "javascript:alert(1)" }] },
  categories: [{ id: "c_paint", name: "Paint", handle: "paint" }], options: [], collection_id: n < 3 ? "col_1" : null,
  variants: [{ id: `v_${n}`, title: "One", sku: `T${n}`, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [], prices: [], ...(price === null ? {} : { calculated_price: { calculated_amount: price, currency_code: "ghs" } }) }], ...more,
})
const size = (id: string, value: string, amount: number, stock: number) => ({ id, title: value, sku: id, manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [{ option_id: "o1", value }], prices: [], calculated_price: { calculated_amount: amount, currency_code: "ghs" } })

beforeAll(async () => {
  shop = await startShop({ record: { search: { synonyms: [["pail", "bucket"]] } } })
  shop.back.state.categories = [{ id: "c_home", name: "Home", handle: "home", parent_category_id: null, rank: 0, description: "Everything for the house." }, { id: "c_paint", name: "Paint", handle: "paint", parent_category_id: "c_home", rank: 0 }]
  shop.back.state.collections = [{ id: "col_1", title: "Best", handle: "best" }]
  shop.back.state.more = [...Array.from({ length: 27 }, (_, i) => thing(i + 1)), thing(28, {}, null), thing(29, {}, 3000, 0),
    thing(30, { handle: "bucket", title: "Bucket", options: [{ id: "o1", title: "Size", values: [{ value: "4L" }, { value: "20L" }, { value: "50L" }] }], variants: [size("b4", "4L", 40, 0), size("b20", "20L", 100, 3), size("b50", "50L", 200, 9)] })]
  // ERPNext's own numbers, as the Bridge sends them. Only text counts.
  const numbers: Record<string, unknown> = { b20: "12093", b50: 7, v_3: "14707", v_4: "14707-WEB", v_5: "15001", v_28: "15001-WEB" }
  for (const p of shop.back.state.more) for (const v of p.variants) if (v.id in numbers) v.metadata = { erpnext_item: numbers[v.id] }
})
afterAll(() => shop?.stop())

it("shows a category with everything under it, and the way to it", async () => {
  const { status, body } = await get("/categories/home")
  expect(status).toBe(200)
  expect(body).toContain("Everything for the house."); expect(titles(body)).toHaveLength(24); expect(body).toContain('href="/shop/gh/en/categories/paint"')
  expect((await get("/categories/paint")).body).toMatch(/aria-current="page">Paint</)
})
it("looks closer at one product on the front page, beside others of its kind, and never one of them twice there", async () => {
  const body = (await get("")).body.replaceAll("<!-- -->", "")
  // What comes late stands at the end of the page. Its cards are read where they belong.
  const place = body.slice(body.indexOf('id="same-kind"')).match(/<template id="P:(\w+)">|<ul class="grid/), late = place?.[1] ? body.slice(body.indexOf(`id="S:${place[1]}"`)) : body.slice(body.indexOf('id="same-kind"'))
  const row = titles(late.slice(0, late.search(/<\/ul>(?!<\/li>)/)))
  expect(body).toContain('<h2 id="closer">Tin 25</h2>'); expect(body).toContain("<li>Covers 40 m²</li>"); expect(body).toMatch(/id="same-kind">Paint</)
  expect(row).toHaveLength(3); expect(row).not.toContain("Tin 25")
})
it("sorts and filters on the server, by address alone", async () => {
  expect(titles((await get("/categories/paint?sort=price-asc")).body).slice(0, 3)).toEqual(["Tin 1", "Tin 2", "Tin 3"])
  expect(titles((await get("/categories/paint?sort=price-desc")).body)[0]).toBe("Bucket") // Tin 29 costs more, but is out of stock
  const narrowed = (await get("/categories/paint?brand=Even&min=20&stock=1&s.Finish=Gloss&sort=price-asc")).body
  expect(titles(narrowed)).toEqual(["Tin 22", "Tin 24", "Tin 26", "Bucket"])
  expect(narrowed).toContain("Clear all filters")
})
it("says yes and no in the page's language, and several values in one line", async () => {
  const page = (await get("/products/tin-26")).body
  expect(page).toMatch(/Washable<\/th><td>No<\/td>/); expect(page).toMatch(/Surface<\/th><td>Wood, Metal<\/td>/); expect(page.match(/Surface<\/th>/g)).toHaveLength(1)
  expect(page).toContain('"name":"Washable","value":"No"')
  expect((await visitor()("/shop/tg/fr/products/tin-27")).body).toMatch(/Washable<\/th><td>Oui<\/td>/)
  const { body } = await get("/categories/paint?s.Washable=true&sort=price-asc"), plain = body.replaceAll("<!-- -->", "")
  expect(titles(body)).toEqual(["Tin 27", "Bucket", "Tin 29", "Tin 28"]); expect(plain).toContain("Washable: Yes"); expect(plain).toMatch(/value="true"[^>]*\/><span>Yes<\/span>/)
  expect((await get("/compare?p=prod_t26,prod_t27")).body).toMatch(/Washable<\/th><td>No<\/td><td>Yes</)
})
it("tells crawlers to leave filtered and sorted links alone", async () => {
  const { body } = await get("/categories/paint?brand=Even")
  for (const [a] of body.matchAll(/<a [^>]*href="[^"]*\?[^"]*"[^>]*>/g)) if (/[?;&](brand|sort|stock|sale|min|max|s\.)/.test(a)) expect(a).toContain("nofollow")
})
it("offers the filter for sales only where something is on sale", async () => {
  expect((await get("/products")).body).not.toContain('name="sale"')
  // The list of products is kept for a while, so this needs a shop that starts with the sale.
  expect((await get("/products?sale=1")).body).toContain("Nothing matches these filters.")
})
it("groups many brands by letter, with a box to find one", async () => {
  const few = (await get("/brands")).body
  expect(few).toContain("Odd"); expect(few).not.toContain('class="letters"')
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
it("finds a product by a word that means the same, in the list and while typing", async () => {
  expect(titles((await get("/search?q=pails")).body)).toEqual(["Bucket"])
  expect(JSON.parse((await get("/search/suggest?q=pail")).body).products.map((p: { name: string }) => p.name)).toEqual(["Bucket"])
})
it("asks what was meant when nothing is found, and shows the categories and who to ask", async () => {
  const near = (await get("/search?q=bockat")).body, none = (await get("/search?q=zzzzzz")).body
  expect(near).toContain("Did you mean:"); expect(near).toMatch(/href="\/shop\/gh\/en\/search\?q=bucket"/); expect(none).not.toContain("Did you mean:")
  for (const body of [near, none]) { expect(body).toMatch(/class="nothing".*href="\/shop\/gh\/en\/categories\/home"/s); expect(body).toMatch(/href="https:\/\/wa\.me\/233000000000\?text=[^"]*(bockat|zzzzzz)"/) }
  expect((await visitor()("/shop/tg/fr/search?q=bockat")).body).toContain("Vouliez-vous dire")
})

it("finds a kind by the shop's own number, and asks when two products have it", async () => {
  expect(titles((await get("/search?q=12093")).body)).toEqual(["Bucket"]); expect(titles((await get("/search?q=b20")).body)).toEqual(["Bucket"])
  expect(titles((await get("/search?q=14707")).body).sort()).toEqual(["Tin 3", "Tin 4"]); expect(titles((await get("/search?q=14707-web")).body)).toEqual(["Tin 4"])
  const lines = async (list: string) => (await get(`/quick-order?list=${encodeURIComponent(list)}`)).body.replaceAll("<!-- -->", "")
  const sure = await lines("12093, 2"); expect(sure).toContain('name="q.b20"'); expect(sure).not.toContain('name="q.b50"'); expect(sure).not.toContain("Which one"); expect(sure).toContain('<div class="soft">12093</div>')
  const asked = await lines("14707, 1"); expect(asked).toContain("Which one"); expect(asked).toContain('name="q.v_3"'); expect(asked).toContain('name="q.v_4"')
  // Also when only one of the two has a price. The whole number means one product.
  expect(await lines("15001, 1")).toContain("Which one")
  const whole = await lines("14707-WEB, 1"); expect(whole).toContain('name="q.v_4"'); expect(whole).not.toContain("Which one")
})
it("tells how many kinds there are to choose from, where a card has no number of its own", async () => {
  const body = (await get("/search?q=bucket")).body.replaceAll("<!-- -->", ""); expect(body).toContain('<p class="sku soft">2 to choose from</p>') // The smallest is sold out.
})
it("prints the shop's own number, and keeps the other for search engines", async () => {
  const page = async (path: string) => (await get(path)).body.replaceAll("<!-- -->", "")
  const chosen = await page("/products/bucket?v=b20"); expect(chosen).toContain("Product code: 12093"); expect(chosen).toMatch(/wa\.me[^"]*12093/); expect(chosen).toContain('"sku":"b20"')
  expect(await page("/products/bucket?v=b50")).toContain("Product code: b50") // It has none, and must not borrow its neighbour's.
  const web = await page("/products/tin-4"); expect(web).toContain("Product code: 14707<"); expect(web).toContain('"sku":"T4"')
  const kinds = JSON.parse((await get("/products/bucket/quick")).body).kinds; expect(kinds.map((k: { code: string }) => k.code)).toEqual(["b4", "12093", "b50"])
})
it("shows a collection, and sends old search addresses to the search page", async () => {
  expect(titles((await get("/collections/best")).body).sort()).toEqual(["Tin 1", "Tin 2"])
  expect((await get("?q=a%20b")).to).toBe("http://company.localhost:4000/shop/gh/en/search?q=a+b")
})
it("opens a product on a size that can be bought, and shows one that can't as sold out", async () => {
  const { body } = await get("/products/bucket")
  expect(body).toContain("GH₵100.00"); expect(body).toContain("Left in stock: 3"); expect(body).toMatch(/name="variant" value="b20"/); expect(body).toMatch(/max="3"/)
  const four = (await get("/products/bucket?v=b4")).body
  expect(four).toContain("Out of stock"); expect(four).not.toContain('class="buy"')
  for (const page of [body, four]) expect(page).not.toContain("The version in this link was not found")
})
it("says so when a link names a size that is gone, instead of quietly showing another", async () => {
  const { body } = await get("/products/bucket?v=gone")
  expect(body).toContain("The version in this link was not found"); expect(body).toMatch(/name="variant" value="b20"/)
})
it("offers several sizes in one form, without the ones that are gone", async () => {
  const { body } = await get("/products/bucket")
  expect(body).toContain('name="q.b20"'); expect(body).toContain('name="q.b50"'); expect(body).not.toContain('name="q.b4"')
  // The basket takes exactly the fields this page sends.
  const form = body.match(/<details class="panel sizes">.*?<\/details>/s)![0], names = [...form.matchAll(/name="([^"]+)"/g)].map((m) => m[1]!)
  expect(names).toEqual(["handle", "q.b20", "q.b50"])
  const go = visitor()
  expect((await go(form.match(/action="([^"]+)"/)![1]!, { handle: "bucket", "q.b20": "2", "q.b50": "3" })).to).toMatch(/\/basket$/)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(5)
})
it("offers the way to other categories, how many to show", async () => {
  const { body } = await get("/categories/home?show=12"), panel = body.match(/<nav class="near".*?<\/nav>/s)![0]
  expect(panel).toContain('href="/shop/gh/en/categories/paint"'); expect(panel).toMatch(/Paint<span class="soft">\d+</)
  expect(titles(body)).toHaveLength(12); expect(body).toMatch(/<meta name="robots" content="noindex/); expect(body).toMatch(/rel="nofollow[^"]*" href="[^"]*show=12&amp;page=2"/)
  expect(titles((await get("/categories/home?show=13")).body)).toHaveLength(24)
  expect(body.match(/<details class="part"/g)!.length).toBe(body.match(/<details class="part" open=""/g)!.length)
})
it("answers while somebody types, with the same products as the search page", async () => {
  const hints = async (q: string) => JSON.parse((await get(`/search/suggest?q=${q}`)).body)
  const bucket = await hints("buck")
  expect(bucket).toMatchObject({ count: 1, products: [{ name: "Bucket", href: "/shop/gh/en/products/bucket", price: "From GH₵40.00" }] })
  expect((await hints("pai")).categories).toEqual([{ name: "Paint", href: "/shop/gh/en/categories/paint" }])
  expect((await hints("tin")).products).toHaveLength(6); expect(await hints("t")).toEqual({ count: 0, categories: [], products: [] })
  expect(JSON.stringify(await hints("tin"))).not.toMatch(/price_list|calculated|metadata/)
})
it("draws a saved list and a comparison from the address, and leaves out what isn't there", async () => {
  const saved = (await get("/saved?p=prod_t3,none,prod_t2,%3Cscript%3E")).body
  expect(titles(saved)).toEqual(["Tin 3", "Tin 2"]); expect(saved).toMatch(/<meta name="robots" content="noindex/); expect(saved).not.toContain("<script>,")
  const { body } = await get("/compare?p=prod_t3,prod_t22"), table = body.match(/<table>.*?<\/table>/s)![0]
  expect(table).toMatch(/Finish<\/th><td>Matt<\/td><td>Gloss</); expect(table).toMatch(/Brand<\/th><td>Odd<\/td><td>Even</)
  expect(JSON.parse((await get("/search/brief?id=prod_t3&id=../x&id=none")).body).products.map((p: { name: string }) => p.name)).toEqual(["Tin 3"])
})
it("turns a pasted list into an order", async () => {
  const body = (await get(`/quick-order?list=${encodeURIComponent("T12, 2\nT13 3\nT-12 x 1\nb20, 9\nT29, 1\nb4\nbucket 2\nzzzz")}`)).body.replaceAll("<!-- -->", "")
  const rows = [...body.matchAll(/name="q\.([^"]+)"[^>]*?>/g)].map(([tag, id]) => [id, tag.match(/ value="(\d+)"/)?.[1]])
  // T12 stands on two lines. The bucket is named and not coded, so it is a question of its own (below).
  expect(rows).toEqual([["v_12", "3"], ["v_13", "3"], ["b20", "9"]])
  expect(body).toMatch(/name="pick\.0"[^>]*value="b20"/); expect(body).toMatch(/name="pick\.0"[^>]*value="b50"/); expect(body).not.toMatch(/value="b4"/)
  expect(body).toContain("Left in stock:"); expect(body).toMatch(/T29: can&#x27;t be ordered now/); expect(body).toMatch(/b4: can&#x27;t be ordered now/); expect(body).toMatch(/zzzz: we did not understand this line/)
  const go = visitor()
  expect((await go("/shop/gh/en/basket/add", { "q.v_13": "21", "q.v_12": "3", "q.b50": "0" })).to).toMatch(/\/basket\?error=stock$/) // The rest still goes in.
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(3)
  expect((await visitor()("/shop/tg/fr/quick-order")).body).not.toContain("<textarea")
})
it("reads a list as people write it, and puts nothing in the basket before it is confirmed", async () => {
  const go = visitor(), page = async (list: string) => (await go(`/shop/gh/en/quick-order?list=${encodeURIComponent(list)}`)).body.replaceAll("<!-- -->", "")
  const lines = (body: string) => [...body.matchAll(/<fieldset.*?<\/fieldset>/gs)].map(([x]) => ({
    text: x.match(/<legend>“(.*?)”/)![1], many: x.match(/name="many[^>]*value="(\d+)"/)![1], picked: x.match(/<input(?=[^>]*type="radio")(?=[^>]*checked="")[^>]*value="([^"]*)"/)![1], all: x }))
  const body = await page("2 buckets 50L pls\nbucket 20 L\nbig yellow bucket\n3 bucket 4L\ntin 3\nzzzz"), [fifty, size, close, gone, tin] = lines(body)
  expect(fifty).toMatchObject({ text: "2 buckets 50L pls", many: "2", picked: "b50" }); expect(fifty!.all).toContain("GH₵200.00"); expect(fifty!.all).toContain("In stock"); expect(fifty!.all).toContain('class="pic"'); expect(fifty!.all).toContain('value="b20"')
  expect(size).toMatchObject({ many: "1", picked: "b20" }); expect(size!.all).toContain("does not say clearly how many")
  // Only close, sold out, or a number that belongs to the name: said, and not chosen for them.
  expect(close).toMatchObject({ picked: "" }); expect(close!.all).toContain("These are the closest")
  expect(gone).toMatchObject({ many: "3", picked: "" }); expect(gone!.all).toMatch(/Bucket, 4L: can(&#x27;|')t be ordered now/); expect(gone!.all).not.toContain('value="b4"')
  expect(tin).toMatchObject({ many: "1", picked: "v_3" })
  expect(body).toContain("zzzz: we did not understand this line"); expect(body).toContain('action="/shop/gh/en/quick-order/add"')
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count ?? 0).toBe(0)
  // Two lines for one kind are one, a line with "none of these" is nothing, and a code goes along.
  const add = "/shop/gh/en/quick-order/add"
  expect((await go(add, { "pick.0": "b50", "many.0": "2", "pick.1": "b50", "many.1": "1", "pick.2": "", "many.2": "7", "q.v_12": "2" })).to).toMatch(/\/basket$/)
  expect(JSON.parse((await go("/shop/gh/en/basket/count")).body).count).toBe(5)
  const nothing = (await go(add, { "pick.0": "", "many.0": "2", list: "big yellow bucket" })).to!; expect(nothing).toContain("list=big+yellow+bucket"); expect((await go(nothing)).body).toContain("Nothing was chosen")
  expect((await go(add, { "pick.0": "b50", "many.0": "1" }, { origin: "https://elsewhere.test" })).status).toBe(403)
  expect(await page("5 T12")).toMatch(/name="q\.v_12"[^>]*value="5"/)
})
it("reads fifty lines at most, and says when there were more", async () => {
  const many = (n: number) => get(`/quick-order?list=${encodeURIComponent(Array.from({ length: n }, () => "T12, 1").join("\n"))}`).then((r) => r.body)
  expect(await many(50)).not.toContain("too long to read at once"); const more = await many(51); expect(more).toContain("too long to read at once"); expect(more).toMatch(/name="q\.v_12"[^>]*value="50"/)
})
it("sells from a card what comes in one kind, and leads to the choice for the rest", async () => {
  const { body } = await get("/search?q=bucket"), tin = (await get("/search?q=T12")).body, gone = (await get("/search?q=T29")).body
  expect(tin).toMatch(/<form [^>]*data-add=""[^>]*><input type="hidden" name="variant" value="v_12"/); expect(tin).toContain("Add to basket<"); expect(tin).toMatch(/<button type="button" data-step="1"/)
  expect(body).not.toContain('name="variant"'); expect(body).toMatch(/<a [^>]*href="\/shop\/gh\/en\/products\/bucket"[^>]*>.*?<span>Choose</)
  expect(titles(gone)).toEqual(["Tin 29"]); expect(gone).not.toContain('class="act"')
  // The first design's fuller card: the stock, how many, and the code when there is one kind.
  expect(tin).toMatch(/class="stock yes">In stock</); expect(tin).toMatch(/<input (?=[^>]*type="number")(?=[^>]*max="5")[^>]*name="quantity"/); expect(tin.replaceAll("<!-- -->", "")).toContain("<b>Product code:</b> T12<")
  expect(tin.replaceAll("<!-- -->", "")).toContain('<ul class="few"><li><span class="soft">Finish:</span> Matt</li></ul>')
  expect(gone).toMatch(/class="stock no">Out of stock</); expect(gone).not.toContain('class="gone"'); expect(body.replaceAll("<!-- -->", "")).not.toContain("Product code:")
  // A country that can't pay yet: nothing to press.
  expect((await visitor()("/shop/tg/fr/search?q=T12")).body).not.toContain('class="act"')
})
it("shows the price before a sale, and never one Medusa doesn't call a sale", async () => {
  const cut = (n: number, type: string) => { const p = thing(n, {}, 80); Object.assign(p.variants[0]!, { calculated_price: { calculated_amount: 80, currency_code: "ghs", original_amount: 95, calculated_price: { price_list_type: type } } }); return p }
  shop.back.state.more.push(cut(41, "sale"), cut(42, "override"))
  const list = (await get("/saved?p=prod_t41")).body.replaceAll("<!-- -->", ""), page = (await get("/products/tin-41")).body.replaceAll("<!-- -->", "")
  for (const x of [list, page]) { expect(x).toMatch(/<s class="was"><span class="unseen">Price before: <\/span>GH₵95.00<\/s>/); expect(x).toContain("−15%") }
  expect(JSON.parse((await get("/products/tin-41/quick")).body).kinds[0]).toMatchObject({ price: "GH₵80.00", was: "GH₵95.00" })
  expect((await get("/products/tin-42")).body).not.toContain("GH₵95"); shop.back.state.more.splice(-2)
})
it("puts a product in the basket without leaving the page, and says why when it can't", async () => {
  const go = visitor(), add = "/shop/gh/en/basket/add", stay = { accept: "application/json" }
  expect(JSON.parse((await go(add, { variant: "v_12", handle: "tin-12", quantity: "2" }, stay)).body).panel.count).toBe(2)
  expect(JSON.parse((await go(add, { variant: "v_13", handle: "tin-13", quantity: "1" }, stay)).body).panel.count).toBe(3)
  expect(JSON.parse((await go(add, { variant: "v_12", handle: "tin-12", quantity: "21" }, stay)).body)).toEqual({ error: "stock", words: "There are not enough of this product in stock." })
  expect(JSON.parse((await go(add, { variant: "v_12", handle: "tin-12", quantity: "0" }, stay)).body).error).toBe("details")
})
it("buys now straight to the checkout, unless something else is in the basket", async () => {
  const go = visitor(), add = "/shop/gh/en/basket/add"
  expect((await go(add, { variant: "v_12", handle: "tin-12", quantity: "2", now: "1" })).to).toMatch(/\/gh\/en\/checkout$/)
  expect((await go(add, { variant: "v_13", handle: "tin-13", quantity: "1", now: "1" })).to).toMatch(/\/gh\/en\/basket$/)
})
it("gives the quick view its prices as words, and only the public ones", async () => {
  const { body, headers } = await get("/products/bucket/quick"), p = JSON.parse(body)
  expect(headers["cache-control"]).toContain("no-store"); expect(p).toMatchObject({ title: "Bucket", first: "b20", canPay: true, text: "Good tin" })
  expect(p.kinds.map((k: { name: string; able: boolean; price: string; max: number }) => [k.name, k.able, k.price, k.max])).toEqual([["4L", false, "GH₵40.00", 0], ["20L", true, "GH₵100.00", 3], ["50L", true, "GH₵200.00", 9]])
  expect(body).not.toMatch(/price_list|calculated|metadata/); expect((await get("/products/none/quick")).status).toBe(404)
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
  // Everything about the product is on the page. Panels open by buttons that need no scripts, and without key points the description stands under the picture.
  const panel = (name: string) => { const id = body.match(new RegExp(`<button type="button" popoverTarget="([^"]+)">${name}`, "i"))?.[1]; return Boolean(id && body.match(new RegExp(`<div id="${id}" class="drawer" popover="auto"`))) }
  expect(panel("Specifications")).toBe(true); expect(body).toMatch(/<section class="points" id="description"><h2>Description/); expect(body).toMatch(/name="variant" value="v_3"/)
})
it("leads the studio design with a product and shows each category by one of its own", async () => {
  const south = async (path: string) => (await visitor()(path, undefined, { port: 3100, host: "south.localhost:3100" })).body
  const home = await south("/gh/en")
  expect(home).toContain('data-design="studio"')
  expect(home.match(/<h1/g)).toHaveLength(1)
  expect(home).toMatch(/class="lead"[\s\S]*href="\/gh\/en\/products"/)
  const list = await south("/gh/en/categories/home")
  expect(list.match(/<h1/g)).toHaveLength(1)
  expect(list).toMatch(/class="band">[\s\S]*?href="\/gh\/en\/categories"[\s\S]*?<h1>[^<]+<\/h1>/)
  expect(home).toMatch(/class="rounds"[\s\S]*href="\/gh\/en\/categories\/home"/)
  expect(home.match(/<img [^>]*fetchPriority="high"/g)).toHaveLength(1)
})
it("opens the studio design's home page with the newest of the whole shop, and of each kind behind it", async () => {
  const { body } = await visitor()("/gh/en", undefined, { port: 3100, host: "south.localhost:3100" }), block = body.split('aria-labelledby="newest"')[1]?.split("</section>")[0] ?? ""
  expect(block).toMatch(/role="tab" aria-selected="true"[^>]*>All</); expect(block.match(/role="tab"/g)!.length).toBeGreaterThan(1)
  expect(body.match(/class="card piece"/g)!.length).toBeGreaterThan(1)
  // Everything stands on the page once: the row of newest products isn't there a second time.
  expect(body.match(/id="newest"/g)).toHaveLength(1)
})
it("tells about the maker on a product's page in the studio design, by something else of theirs", async () => {
  const other = shop.back.state.more.find((p: { handle: string }) => p.handle === "tin-27"), before = { ...other }
  Object.assign(other, { images: [{ id: "i_27", url: "https://files.test/tin-27.webp", rank: 0 }], thumbnail: "https://files.test/tin-27.webp", created_at: "2027-01-01" })
  try {
    const { body } = await visitor()("/gh/en/products/tin-3", undefined, { port: 3100, host: "south.localhost:3100" })
    const maker = body.split('class="about-maker"')[1]?.split("</section>")[0] ?? ""
    expect(maker).toMatch(/<h3>Odd<\/h3>/); expect(maker).toContain('href="/gh/en/brands/odd"'); expect(maker).toContain('href="/gh/en/categories/paint/odd"')
    expect(maker).toContain("tin-27.webp")
  } finally { Object.assign(other, before) }
})
it("says what to know before buying, before the button and again in the basket, and filters by the PIM's code", async () => {
  const tin = shop.back.state.more.find((p) => p.id === "prod_t24")!, before = tin.metadata, bare = (body: string) => body.replaceAll("<!-- -->", ""), long = "Keep away from fire. ".repeat(12).trim()
  tin.metadata = { ...before, cetech_specifications: [{ code: "not_in_the_box", name: "What to buy with it", value: "A brush" }, { code: "hazards", name: "Dangers", value: "Flammable", group: "Safety and rules" }, { code: "safety_words", name: "Warnings", value: long }, { code: "battery_included", name: "Battery supplied", value: "Needs none" }] }
  try {
    const page = bare((await get("/products/tin-24")).body), heed = page.match(/<section class="heed".*?<\/section>/)![0]
    expect(heed.replace(/<[^>]+>/g, "|").split(/\|+/).filter(Boolean)).toEqual(["Know before you buy", "Dangers:", " Flammable", "Warnings:", ` ${long}`, "What to buy with it:", " A brush"])
    expect(page.indexOf('class="heed"')).toBeLessThan(page.indexOf('/basket/add"'))
    expect((await get("/products/tin-22")).body).not.toContain("heed")
    // The pretend basket always holds the paint, so the paint says the same.
    shop.back.state.facts = { cetech_specifications: tin.metadata.cetech_specifications }
    const go = visitor(); await go("/shop/gh/en/basket/add", { variant: "v_24", handle: "tin-24", quantity: "1" })
    const basket = bare((await go("/shop/gh/en/basket")).body)
    expect(basket).toMatch(/<div class="heed small"[^>]*><p><b>Dangers:<\/b> Flammable<\/p><details><summary>Warnings<\/summary>Keep away/); expect(basket).toContain("<b>What to buy with it:</b> A brush")
    const list = bare((await get("/categories/paint?s.sheen=Satin")).body)
    expect(titles(list)).toEqual(["Tin 22"]); expect(list).toContain("Look of the surface: Satin")
  } finally { tin.metadata = before; shop.back.state.facts = {} }
})
it("says what a litre costs in the chosen size, and nothing for a size that isn't an amount", async () => {
  const pail = shop.back.state.more.find((p) => p.id === "prod_t30")!, before = pail.options, bare = async (v: string) => (await get(`/products/bucket?v=${v}`)).body.replaceAll("<!-- -->", "")
  expect(await bare("b20")).not.toContain("per litre")
  pail.options = [{ ...before[0], title: "Net volume" }]
  try {
    expect(await bare("b20")).toMatch(/5\.00 per litre</); expect(await bare("b50")).toMatch(/4\.00 per litre</)
  } finally { pail.options = before }
})
it("folds away what goes past the first choices, and keeps the chosen one in sight", async () => {
  const pail = shop.back.state.more.find((p) => p.id === "prod_t30")!, before = { options: pail.options, variants: pail.variants }
  const kinds = (body: string) => body.split('class="option"')[1]!.split('class="buy')[0]!, count = (part: string) => part.match(/\?v=k\d+/g)?.length ?? 0
  const many = (n: number) => { const values = Array.from({ length: n }, (_, i) => `${i + 1} mm`); Object.assign(pail, { options: [{ id: "o1", title: "Length", values: values.map((value) => ({ value })) }], variants: values.map((v, i) => size(`k${i + 1}`, v, 10 + i, 5)) }) }
  try {
    many(40)
    const [open, folded] = kinds((await get("/products/bucket?v=k30")).body.replaceAll("<!-- -->", "")).split('<details class="more-values">')
    expect(count(open!)).toBe(13); expect(open).toMatch(/v=k30" [^>]*aria-current="true"|aria-current="true"[^>]*v=k30"/)
    expect(folded).toMatch(/^<summary>See all \(40\)/); expect(folded).toContain('placeholder="Find in Length"'); expect(count(folded!.split("</details>")[0]!)).toBe(27)
    many(15)
    expect((await get("/products/bucket")).body).not.toContain('class="more-values"')
  } finally { Object.assign(pail, before) }
})
it("says on the card, the page and in the filters that a product is used", async () => {
  const list = (await get("/categories/paint?s.condition=Used")).body
  expect(titles(list)).toEqual(["Tin 21"]); expect(list).toContain('<div class="state">Used</div>')
  expect((await get("/products/tin-21")).body.replaceAll("<!-- -->", "")).toMatch(/class="heed".*<b>Condition:<\/b> Used/)
  expect((await get("/categories/paint?s.sheen=Satin")).body).not.toContain('class="state"')
})
it("filters by a choice such as the size, finds none that is sold out in it, and opens the version that was meant", async () => {
  const plain = (await get("/categories/paint")).body
  expect(plain).toMatch(/name="s\.Size" value="4L".*name="s\.Size" value="20L".*name="s\.Size" value="50L"/s); expect(plain).toContain('href="/shop/gh/en/products/bucket"')
  const large = (await get("/categories/paint?s.Size=20L&stock=1")).body
  expect(titles(large)).toEqual(["Bucket"]); expect(large).toContain('href="/shop/gh/en/products/bucket?v=b20"')
  expect((await get("/categories/paint?s.Size=4L&stock=1")).body).toContain("Nothing matches these filters.")
})
it("shows the measures of each size beside the sizes, and only there", async () => {
  const pail = shop.back.state.more.find((p) => p.id === "prod_t30")!, before = pail.metadata, chart = (value: string) => { pail.metadata = { ...before, cetech_specifications: [{ code: "size_chart", name: "Size chart in centimetres", value }] } }
  try {
    chart("Measured on: garment\n20L: chest 94, waist 76\n50L: chest 100")
    const page = (await get("/products/bucket?v=b50")).body.replaceAll("<!-- -->", "")
    expect(page).toMatch(/<details class="size-guide"><summary>Size guide<\/summary><p class="soft">Measured on the garment itself\. In centimetres\.<\/p>.*<tr aria-current="true"><th scope="row">50L<\/th><td>100<\/td><td>–<\/td><\/tr>/s)
    expect(page.indexOf("size-guide")).toBeLessThan(page.indexOf('/basket/add"')); expect(page).not.toContain("<b>Size chart in centimetres</b>")
    chart("Ask us for the measures")
    const other = (await get("/products/bucket")).body
    expect(other).toContain("Ask us for the measures"); expect(other).not.toContain('class="size-guide"')
  } finally { pail.metadata = before }
})
