// The limits in the built app, with and without the website in front.
import { afterAll, beforeAll, expect, it } from "vitest"
import { APP, startShop, visitor } from "./start"

let shop: Awaited<ReturnType<typeof startShop>>
beforeAll(async () => { shop = await startShop({ env: { ADDRESS_FROM: "router" } }) })
afterAll(() => shop?.stop())

const SOUTH = { port: APP, host: "south.localhost:3100" }, CF = "2400:cb00::7"
type Said = Record<string, string>
/** Many at once, and how often each answer came. */
async function many(times: number, ask: (n: number) => Promise<{ status: number }>) {
  const said: Record<number, number> = {}
  for (let n = 0; n < times; n += 20) for (const { status } of await Promise.all(Array.from({ length: Math.min(20, times - n) }, (_, i) => ask(n + i)))) said[status] = (said[status] ?? 0) + 1
  return said
}
/** A form at the shop on its own host name, as its router hands it on. */
const own = (headers: Said) => visitor()("/gh/fr/basket/update", { line: "x" }, { ...SOUTH, origin: "http://south.localhost:3100", headers })
/** Somebody who was here before. Of those who weren't, only a few are let in at once: the last test. */
const known = { cookie: "sf_north_waited=1" }
/** The same through the website in front, which names the visitor. */
const front = (ip: string, headers: Said = {}) => visitor()("/shop/gh/en/basket/update", { line: "x" }, { ip, headers })

it("stops one visitor's hundred forms without a website in front, whatever addresses they make up", async () => {
  expect(await many(100, (n) => own({ "x-forwarded-for": `198.51.100.${n}, 192.0.2.10`, "x-client-ip": `198.51.100.${n}`, "cf-connecting-ip": `198.51.100.${n}`, "x-real-ip": `198.51.100.${n}` }))).toEqual({ 303: 60, 429: 40 })
  // Neither the next visitor nor one whose address was made up is touched.
  for (const ip of ["192.0.2.11", "198.51.100.5"]) expect((await own({ "x-forwarded-for": ip })).status).toBe(303)
})
it("does the same behind Cloudflare without the Worker", async () => {
  expect(await many(100, () => own({ "x-forwarded-for": CF, "cf-connecting-ip": "192.0.2.20" }))).toEqual({ 303: 60, 429: 40 })
  expect((await own({ "x-forwarded-for": CF, "cf-connecting-ip": "192.0.2.21" })).status).toBe(303)
})
it("does the same through the website in front", async () => {
  expect(await many(100, (n) => front("192.0.2.30", { "x-forwarded-for": `198.51.100.${n}`, "cf-connecting-ip": `198.51.100.${n}` }))).toEqual({ 303: 60, 429: 40 })
  expect((await front("192.0.2.31", { "x-forwarded-for": "192.0.2.30", "cf-connecting-ip": "192.0.2.30" })).status).toBe(303)
})
it("stops nobody when nobody trustworthy says who they are, and says so in the log", async () => {
  expect(await many(100, () => own({ "x-forwarded-for": "10.0.1.4" }))).toEqual({ 303: 100 })
  expect(shop.log().split("\n").filter((l) => l.includes('"visitor_unknown"') && l.includes('"south"'))).toHaveLength(1)
})

it("answers too many suggestions as the search box reads them", async () => {
  const ask = () => visitor()("/shop/gh/en/search/suggest?q=paint", undefined, { ip: "192.0.2.40", headers: known })
  expect(await many(910, ask)).toEqual({ 200: 900, 429: 10 })
  const { headers, body } = await ask(); expect(headers["retry-after"]).toBe("60"); expect(JSON.parse(body)).toEqual({ count: 0, categories: [], products: [] })
  // The search itself, and everybody else's suggestions, go on.
  expect((await visitor()("/shop/gh/en/search?q=paint", undefined, { ip: "192.0.2.40" })).status).toBe(200)
  expect((await visitor()("/shop/gh/en/search/suggest?q=paint", undefined, { ip: "192.0.2.41" })).status).toBe(200)
}, 60_000)
it("answers too many searches with a page in the visitor's language, and leaves the rest of the shop open", async () => {
  const go = (path: string, ip = "192.0.2.50") => visitor()(`/shop/${path}`, undefined, { ip, headers: known })
  expect(await many(310, () => go("tg/fr/search?q=paint"))).toEqual({ 200: 300, 429: 10 })
  const { headers, body } = await go("tg/fr/search?q=paint"); expect(headers["retry-after"]).toBe("60"); expect(headers["content-type"]).toContain("text/html"); expect(headers["x-robots-tag"]).toBe("noindex")
  expect(body).toContain('<html lang="fr">'); expect(body).toContain("Patientez une minute"); expect((await go("gh/en/search?q=paint")).body).toContain("Please wait a minute")
  for (const path of ["gh/en", "gh/en/products", "gh/en/products?sort=name", "gh/en/products/paint", "gh/en/search", "gh/en/quick-order"]) expect((await go(path)).status, path).toBe(200)
  expect((await go("gh/en/search?q=paint", "192.0.2.51")).status).toBe(200)
}, 60_000)
it("answers too many quick orders with a page", async () => {
  const go = (ip = "192.0.2.60") => visitor()("/shop/gh/en/quick-order?list=P1%2C2", undefined, { ip, headers: known })
  expect(await many(70, () => go())).toEqual({ 200: 60, 429: 10 }); expect((await go()).body).toContain("Please wait a minute"); expect((await go("192.0.2.61")).status).toBe(200)
}, 60_000)
it("serves whoever is shopping first when very many addresses ask at once, and asks the others to come back", async () => {
  const buyer = visitor(), of = { ip: "192.0.2.70" }
  await buyer("/shop/gh/en/basket/add", { variant: "variant_1", quantity: "2" }, of)
  const flood = Promise.all(Array.from({ length: 300 }, (_, n) => visitor()(`/shop/gh/en/products${n % 3 ? "" : "?sort=name"}`, undefined, { ip: `198.51.${n % 100}.${n % 250}` })))
  const [bought, basket] = await Promise.all([buyer("/shop/gh/en/basket/update", { line: "x" }, of), buyer("/shop/gh/en/basket", undefined, of)])
  expect(bought.status).toBe(303); expect(basket.status).toBe(200); expect(basket.body).toContain("Paint")
  const all = await flood, away = all.filter((x) => x.status === 503)
  expect(away.length).toBeGreaterThan(50); expect(all.length - away.length).toBeGreaterThan(5); expect(all.every((x) => x.status === 200 || x.status === 503)).toBe(true)
  const { headers, body } = away[0]!; expect(headers).toMatchObject({ refresh: "4", "retry-after": "5", "x-shop-closed": "busy", "cache-control": "private, no-store" }); expect(String(headers["set-cookie"])).toContain("sf_north_waited=1; Path=/shop"); expect(body).toContain("One moment, please")
  expect(shop.log().split("\n").filter((l) => l.includes('"shop_busy"'))).toHaveLength(1)
  // A moment later everybody comes in, with or without a cookie, and nothing counts for ever.
  await new Promise((r) => setTimeout(r, 1000)); expect(await many(20, () => visitor()("/shop/gh/en/products", undefined, of))).toMatchObject({ 200: expect.any(Number) }); expect((await visitor()("/shop/gh/en", undefined, of)).status).toBe(200)
}, 60_000)
