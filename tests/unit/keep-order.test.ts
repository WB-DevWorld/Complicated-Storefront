import { expect, it } from "vitest"
import { samePhone } from "@/auth/keep-order"

it("takes one phone number in every way people write it, and nothing too short to tell", () => {
  for (const typed of ["+233 20 123 4567", "020 123 4567", "00233201234567", "(020) 123-4567"]) expect(samePhone(typed, "+233201234567"), typed).toBe(true)
  for (const typed of ["020 123 4568", "4567", "", null, undefined]) expect(samePhone(typed, "+233201234567"), String(typed)).toBe(false)
  expect(samePhone("", "")).toBe(false); expect(samePhone("4567", "4567")).toBe(false)
})
