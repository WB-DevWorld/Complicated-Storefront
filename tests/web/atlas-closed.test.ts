// While payments are closed, Atlas's basket says so and names no ways to pay beside it.
import { expect, it } from "vitest"
import { startShop, visitor } from "./start"

const card = (html: string) => html.match(/<section class="[^"]*\btally\b.*?<\/section>/s)?.[0] ?? ""

it.each([["", true], ["1", false]])("lists the ways to pay beside the total only while somebody can pay (closed: '%s')", async (closed, pays) => {
  const shop = await startShop({ design: "atlas", env: { PAYMENTS_CLOSED: closed } })
  try {
    const go = visitor(); await go("/shop/gh/en/basket/add", { variant: "variant_1", handle: "paint", quantity: "1" })
    const seen = card((await go("/shop/gh/en/basket")).body)
    expect(seen).toContain("120.00"); expect(seen.includes('class="paymarks"')).toBe(pays)
    expect(seen.includes("/checkout\"")).toBe(pays); expect(seen.includes("pay here for a short while")).toBe(!pays)
  } finally { await shop.stop() }
})
