import { afterAll, beforeAll, expect, it } from "vitest"
import { startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
// Nobody has prices for Côte d'Ivoire here, not even borrowed ones: "tg" has none either.
beforeAll(async () => {
  shop = await startShop({ record: { priceCountry: "tg", checkoutCountries: ["gh"] }, content: { home: [{ kind: "newest" }, { kind: "promises", promises: [{ icon: "delivery", title: { en: "Pay by card", fr: "Payez par carte" }, text: {} }] }] } })
})
afterAll(() => shop?.stop())
const get = async (path: string) => { const r = await visitor()(`/shop${path}`); return { ...r, body: r.body.replaceAll("<!-- -->", "") } }

it("tells a country without prices where the shop sells, and leads there", async () => {
  const { status, body } = await get("/ci/fr")
  expect(status).toBe(200); expect(body).toMatch(/<h1>Pour le moment, cette boutique vend seulement ici : Ghana\.<\/h1>/); expect(body).toMatch(/class="button" [^>]*href="\/shop\/gh\/en"/)
  expect(body).not.toContain("Payez par carte"); expect(body).not.toContain("Revenez bientôt"); expect(body).toContain('data-away="true"')
  const list = (await get("/ci/en/products")).body; expect(list).toContain("For now, this shop sells only in Ghana."); expect(list).toContain('href="/shop/gh/en/products"')
  const quick = (await get("/ci/en/quick-order")).body; expect(quick).toContain("sells only in Ghana"); expect(quick).not.toContain("<textarea")
})
it("keeps a product's link useful there, and out of the search engines", async () => {
  const [{ handle }] = (await (await fetch("http://127.0.0.1:4900/store/products?region_id=x&limit=1&offset=0")).json()).products
  const { status, body } = await get(`/ci/en/products/${handle}`)
  expect(status).toBe(200); expect(body).toContain("<h1>Paint &lt;b&gt;</h1>"); expect(body).toContain(`href="/shop/gh/en/products/${handle}"`); expect(body).toMatch(/<meta name="robots" content="noindex/)
  expect((await get("/ci/en/products/never-was")).status).toBe(404)
})
it("changes nothing where the shop sells", async () => {
  const { body } = await get("/gh/en"); expect(body).not.toContain('data-away="true"'); expect(body).not.toContain("sells only in"); expect(body).toContain("Pay by card")
})
