import { expect, it } from "vitest"
import { openOrder, orderLink, sealOrder, stillOpen } from "@/lib/order-link"

process.env.SESSION_SECRET = "test-only"
const north = { id: "north" }, south = { id: "south" }, id = "order_01JZ0000000000000000000000"

it("opens only what this shop made, and never shows Medusa's id", () => {
  const link = sealOrder(north, id)
  expect(openOrder(north, link)).toBe(id)
  expect(openOrder(south, link)).toBeNull()
  expect(Buffer.from(link, "base64url").toString("latin1")).not.toContain("order_")
  expect(orderLink("https://a.test/shop/gh/en", north, id)).toMatch(/^https:\/\/a\.test\/shop\/gh\/en\/order\/[\w-]+$/)
})
it("refuses a link changed at any place, cut, longer, or made up", () => {
  const link = sealOrder(north, id)
  for (let i = 0; i < link.length; i++) expect(openOrder(north, link.slice(0, i) + (link[i] === "A" ? "B" : "A") + link.slice(i + 1)), `letter ${i}`).toBeNull()
  for (const bad of ["", id, link.slice(0, -1), link.slice(0, 30), `${link}A`, `${link}=`, "A".repeat(80), "x".repeat(5000)]) expect(openOrder(north, bad)).toBeNull()
})
it("refuses every link once the server's secret has changed", () => {
  const link = sealOrder(north, id)
  process.env.SESSION_SECRET = "another"; expect(openOrder(north, link)).toBeNull(); process.env.SESSION_SECRET = "test-only"
})
it("ends half a year after the order", () => {
  const now = Date.parse("2026-12-24T00:00:00Z")
  expect(stillOpen("2026-07-01T00:00:00Z", now)).toBe(true); expect(stillOpen("2026-06-01T00:00:00Z", now)).toBe(false)
  for (const none of [undefined, "", "soon"]) expect(stillOpen(none, now)).toBe(false)
})
