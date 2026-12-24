import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { asPreview } from "@/lib/published"
import { resolve } from "@/lib/resolve"
import { addressOf, counter, payloadOf, viewSchema, visitorAddress } from "@/visitors/umami"

const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const website = "0b0e3c1e-6a53-4c0a-9d1d-2f3a4b5c6d7e", visitors = { urlEnv: "VISITS_URL", websiteId: website }
const [shop, other] = parseStorefronts([{ ...north, visitors }, south]) as [any, any]
const base = shop.publicPath, sent = (view: object) => payloadOf(shop, website, viewSchema.parse(view))

beforeEach(() => { process.env.VISITS_URL = "https://visits.test" })
afterEach(() => { delete process.env.VISITS_URL })

it("is on only where the record names a website and the server has the address, and never for a draft", () => {
  expect(counter(shop)).toEqual({ url: "https://visits.test", website })
  expect(counter(other)).toBeUndefined(); expect(counter({ ...shop, preview: true })).toBeUndefined(); expect(counter(asPreview(shop, "https://preview.test"))).toBeUndefined()
  delete process.env.VISITS_URL; expect(counter(shop)).toBeUndefined()
})
it("has one address in the shop", () => expect(resolve([shop], shop.hosts[0], `${base}/visits`)).toMatchObject({ kind: "page", path: `/s/${shop.id}/visits` }))

describe("the page's address", () => {
  it.each([
    ["/gh/en", "/gh/en"], ["/gh/en/products/paint-5l", "/gh/en/products/paint-5l"], ["/gh/en/categories/paint/", "/gh/en/categories/paint"], ["/gh/en/checkout/pay", "/gh/en/checkout/pay"],
    // Behind these stand an order, a person or a link that opens one.
    ["/gh/en/order/order_01ABC/secret", "/gh/en/order"], ["/gh/en/account/orders/order_01ABC", "/gh/en/account"], ["/gh/en/newsletter/confirm/pass", "/gh/en/newsletter"], ["/gh/en/search/ama@example.test", "/gh/en/search"],
    ["/gh/en/products/ama@example.test", "/gh/en/products"], ["/gh/en/nothing/ama", "/gh/en/other"],
  ])("%s is told as %s", (path, told) => expect(addressOf(shop, base + path)).toBe(base + told))
  it.each(["/elsewhere/gh/en", `${base}x/gh/en`, `${base}/ghana/en`, base])("%s is not counted", (path) => expect(addressOf(shop, path)).toBeNull())
})
describe("what brought somebody", () => {
  it("keeps campaign words and drops the search and the advertisers' numbers", () =>
    expect(sent({ path: `${base}/gh/en`, query: "?q=ama+mensah&gclid=abc&fbclid=def&utm_source=facebook&utm_medium=social&utm_campaign=ama@example.test&utm_term=x" })?.url).toBe(`${base}/gh/en?utm_source=facebook&utm_medium=social`))
  it("keeps the other website's name, never the page there or the shop's own", () => {
    expect(sent({ path: `${base}/gh/en`, from: "https://mail.test/inbox/ama?id=1" })?.referrer).toBe("https://mail.test/")
    expect(sent({ path: `${base}/gh/en`, from: `${shop.publicOrigin}/x` })?.referrer).toBe(""); expect(sent({ path: `${base}/gh/en`, from: "android-app://x" })?.referrer).toBe("")
  })
})
it("refuses a report with anything else in it", () => {
  for (const more of [{ email: "a@b.test" }, { screen: "big" }, { language: "en; x" }, { path: "x".repeat(401) }]) expect(viewSchema.safeParse({ path: base, ...more }).success).toBe(false)
})
it("takes the visitor's address from whoever may say it", () => {
  const h = (o: Record<string, string>) => new Headers(o)
  expect(visitorAddress(shop, h({ "x-client-ip": "192.0.2.1", "cf-connecting-ip": "192.0.2.2" }))).toBe("192.0.2.1")
  expect(visitorAddress(shop, h({ "x-forwarded-for": "192.0.2.3" }))).toBeUndefined()
  const open = { ...shop, edgeKeyEnv: undefined }
  expect(visitorAddress(open, h({ "x-forwarded-for": "made-up, 192.0.2.3" }))).toBe("192.0.2.3"); expect(visitorAddress(open, h({ "x-forwarded-for": "made-up" }))).toBeUndefined(); expect(visitorAddress(open, h({}))).toBeUndefined()
})
