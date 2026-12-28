import { expect, it } from "vitest"
import { Refused } from "@/lib/medusa"
import { errorCode, stepFor } from "@/lib/page"
import { text } from "@/lib/text"

const refused = (message: string, code = "", type = "not_allowed") => errorCode(new Refused(400, type, message, code))

it.each([
  ["total_changed", "total", "checkout/pay"], ["no_price", "no_price", "basket"], ["no_delivery", "delivery_again", "checkout/delivery"], ["insufficient_inventory", "stock", "basket"],
])("reads Medusa's code %s before its message, and names the step and the words for it", (code, ours, step) => {
  // The message of another reason must not win.
  for (const message of ["", "Anything at all", "Not sold in this shop: \"Paint\""]) expect(refused(message, code)).toBe(ours)
  expect(stepFor(ours)).toBe(step)
  for (const lang of ["en", "fr"] as const) expect(text(lang)).toHaveProperty(`e_${ours}`)
})

it("still understands the messages that come without a code", () => {
  expect(refused("An offer in this basket has changed or ended. Read the basket again.")).toBe("total")
  expect(refused("Variants with IDs variant_1 do not have a price", "", "invalid_data")).toBe("no_price")
  expect(refused("Anything at all", "a_code_of_tomorrow")).toBe("refused")
  expect(stepFor("refused")).toBe("checkout/pay")
})
