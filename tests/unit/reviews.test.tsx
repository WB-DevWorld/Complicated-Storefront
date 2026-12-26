import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { judge } from "@/auth/bought"
import { parseStorefronts } from "@/lib/config"
import type { Bought, Product } from "@/lib/medusa"
import { place } from "@/lib/page"
import { mayWrite, sorted } from "@/lib/reviews"
import { ProductData } from "@/seo/structured"

const [north] = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))
const NOW = Date.parse("2026-12-24T12:00:00Z")
const order = (id: string, daysAgo: number, payment_status: string, fulfillment_status = "not_fulfilled", product = "p1") => ({ id, created_at: new Date(NOW - daysAgo * 86_400_000).toISOString(), payment_status, fulfillment_status, items: [{ product_id: product }] }) as unknown as Bought
const verdict = (...orders: Bought[]) => judge(orders, "p1", NOW)

describe("who may review", () => {
  it("is somebody whose order arrived, or was paid some days ago", () => {
    expect(verdict(order("a", 0, "captured", "delivered"))).toEqual({ state: "may", order: "a" })
    expect(verdict(order("a", 6, "captured"))).toEqual({ state: "may", order: "a" })
    // Paid on delivery, and refunded after it arrived: they had it.
    expect(verdict(order("a", 1, "refunded", "delivered"))?.state).toBe("may")
  })
  it("is nobody without the product, the payment or the time", () => {
    expect(verdict()).toBeNull(); expect(verdict(order("a", 9, "captured", "delivered", "p2"))).toBeNull()
    expect(verdict(order("a", 9, "authorized"))?.state).toBe("unpaid"); expect(verdict(order("a", 9, "refunded"))?.state).toBe("unpaid")
    expect(verdict(order("a", 9, "canceled"))).toBeNull(); expect(verdict({ ...order("a", 9, "captured", "canceled"), status: "canceled" })).toBeNull()
    // Only its packing was undone: the order stands, and was paid long enough ago.
    expect(verdict({ ...order("a", 9, "captured", "canceled"), status: "pending" })?.state).toBe("may")
    expect(verdict(order("a", 1, "captured"), order("b", 2, "captured"))).toEqual({ state: "early", from: new Date(NOW + 3 * 86_400_000) })
  })
  it("needs a shop that takes reviews, and a dashboard to keep them", () => {
    expect(mayWrite(north!)).toBe(false)
    Object.assign(process.env, { SETTINGS_URL: "http://x", SETTINGS_KEY: "x" })
    expect(mayWrite(north!)).toBe(true); expect(mayWrite({ ...north!, preview: true })).toBe(false); expect(mayWrite({ ...north!, reviews: false })).toBe(false)
  })
})

describe("the rating", () => {
  const review = (stars: number, more = {}) => ({ product: "p1", stars, words: "Good </script>", name: "Ama", lang: "en", at: "2026-12-24T10:00:00.000Z", ...more })
  it("counts each shop's and each product's reviews alone", () => {
    const all = sorted({ shops: { north: [review(5), review(4), review(4), review(1, { product: "p2" })], south: [review(1)] } })
    expect(all.get("north")!.get("p1")).toMatchObject({ average: 4.3, count: 3 }); expect(all.get("north")!.get("p2")).toMatchObject({ average: 1, count: 1 }); expect(all.get("south")!.get("p1")!.count).toBe(1)
    expect(() => sorted({ shops: { north: [review(6)] } })).toThrow()
  })
  it("reaches search engines on the whole product, and not at all without a review", () => {
    const variant = (id: string) => ({ id, title: id, sku: id, manage_inventory: false, allow_backorder: false, calculated_price: { calculated_amount: 5, currency_code: "ghs" } })
    const p = { id: "p1", title: "Paint", handle: "paint", description: null, thumbnail: null, images: [], metadata: null, variants: [variant("a"), variant("b")] } as unknown as Product
    const rating = sorted({ shops: { north: [review(5)] } }).get("north")!.get("p1")!, html = (r: typeof rating | null) => renderToStaticMarkup(ProductData({ where: place(north!, "gh", "en"), product: p, rating: r })!)
    const made = JSON.parse(/<script[^>]*>(.*)<\/script>/s.exec(html(rating))![1]!)
    expect(made).toMatchObject({ "@type": "ProductGroup", aggregateRating: { ratingValue: 5, reviewCount: 1 }, review: [{ author: { "@type": "Person", name: "Ama" }, datePublished: "2026-12-24", reviewBody: "Good </script>", reviewRating: { ratingValue: 5, bestRating: 5 } }] })
    expect(made.hasVariant[0].aggregateRating).toBeUndefined(); expect(html(null)).not.toContain("ating")
  })
})
