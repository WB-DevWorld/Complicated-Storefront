import { expect, test } from "vitest"
import { minorFrom } from "../../src/lib/typed-money"

test("reads money as people type it, and refuses what could be two amounts", () => {
  for (const [typed, minor] of [["12.50", 1250], ["12,50", 1250], ["12,5", 1250], ["1,250", 125_000], ["1 250", 125_000], ["1\u202f250,", null], ["1,250.50", 125_050], ["1,250,000", 125_000_000], ["1250", 125_000], [" 7 ", 700], ["0", 0], ["0.07", 7], ["1.005", null],
    ["1.250,00", null], ["12,50,00", null], ["1,25,000", null], ["-5", null], ["", null], ["abc", null], ["1e3", null], ["12 50", null], ["1,250,5", null], ["99999999999", null]] as const) expect(minorFrom(typed, 2), typed).toBe(minor)
  // Without small coins, a point can only be a slip.
  expect(minorFrom("5,000", 0)).toBe(5000); expect(minorFrom("5.000", 0)).toBeNull(); expect(minorFrom("5000", 0)).toBe(5000)
})
