import { expect, test } from "vitest"
import { ready } from "../../deploy/ready-to-sell.mjs"

const shop = { publicOrigin: "https://company.test", publicPath: "/shop", hosts: ["shop.company.test"], defaultLanguage: "en", checkoutCountries: ["gh"], payments: [{ provider: "x", hosts: ["pay.test"] }] }
const home = "https://company.test/shop/gh/en"
const offer = { "@type": "Offer", price: 10, priceCurrency: "GHS", availability: "https://schema.org/InStock", seller: { name: "Seller Ltd" } }
const page = (more: object = {}, rest = '<form action="/shop/gh/en/basket/add"></form><section class="panel sending"></section><img class="pic" src="/shop/media/1.webp"/>') =>
  `<script type="application/ld+json">${JSON.stringify({ "@type": "Product", name: "Paint", description: "Good", image: ["x"], offers: offer, ...more })}</script>${rest}`
/** A shop that is ready, with some answers changed. */
async function faults(change: Record<string, string | number> = {}, record: object = {}) {
  const answers: Record<string, string | number> = {
    "https://shop.company.test/healthz": '{"ok":true}', [home]: "", [`${home}/products`]: '<a href="/shop/gh/en/products/paint">', [`${home}/products/paint`]: page(), "https://company.test/shop/media/1.webp": "picture",
    ...Object.fromEntries(["returns", "contact", "privacy", "delivery"].map((p) => [`${home}/pages/${p}`, ""])), ...change,
  }
  const get = async (url: string) => {
    const a = answers[url] ?? 404
    return new Response(typeof a === "string" ? a : "", { status: typeof a === "number" ? a : 200, headers: { "content-type": url.endsWith(".webp") ? "image/webp" : "text/html", "content-security-policy": "form-action 'self' https://pay.test" } })
  }
  return (await ready({ ...shop, ...record }, { get, log: () => {} })).join("; ")
}

test("a shop that can sell passes, on every page of its products", async () => {
  expect(await faults()).toBe("")
  expect(await faults({ [`${home}/products?page=2`]: '<a href="/shop/gh/en/products/brush">', [`${home}/products/brush`]: page({ offers: { ...offer, price: 0 } }) })).toMatch(/^brush: a price/)
})

test("what stops a sale is named", async () => {
  expect(await faults({}, { payments: [] })).toMatch(/lets a country pay/)
  expect(await faults({ "https://shop.company.test/healthz": '{"ok":true,"payments":"closed"}' })).toMatch(/closed on the server/)
  expect(await faults({ [home]: '<aside class="shopnotice">This is a test shop.</aside>' })).toMatch(/test shop/)
  for (const p of ["returns", "contact", "privacy", "delivery"]) expect(await faults({ [`${home}/pages/${p}`]: 404 })).toMatch(new RegExp(`the ${p} page`))
  expect(await faults({ [`${home}/products`]: "" })).toMatch(/there are products/)
  expect(await faults({ [`${home}/products?page=2`]: 500 })).toMatch(/page 2/)
  const product = (html: string) => faults({ [`${home}/products/paint`]: html })
  expect(await product("")).toMatch(/no price/)
  expect(await product(page({ offers: { ...offer, seller: undefined } }))).toMatch(/no seller/)
  expect(await product(page({ image: undefined }))).toMatch(/no picture/)
  expect(await product(page({}, '<form action="/shop/gh/en/basket/add"></form>'))).toMatch(/no delivery choices/)
  expect(await product(page({ offers: { ...offer, availability: "https://schema.org/OutOfStock" } }))).toBe("something is in stock")
  expect(await faults({ "https://company.test/shop/media/1.webp": 404 })).toMatch(/picture does not load/)
})
