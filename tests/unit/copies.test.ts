import { expect, test } from "vitest"
import { choose, places, settingsOf, stamp } from "../../recovery/copies/plan.mjs"

// The rest of the copies is tried with a real database and a real bucket: recovery/try-copies.mjs.
test("the first copy of a day and of a month is kept longer", () => {
  const at = new Date("2028-01-18T09:15:30.123Z")
  expect(stamp(at)).toBe("20280118T091530Z")
  expect(places(at, undefined)).toEqual(["recent", "daily", "monthly"])
  expect(places(at, "20280118T000001Z")).toEqual(["recent"])
  expect(places(at, "20280117T235959Z")).toEqual(["recent", "daily"])
  expect(places(at, "20271218T091530Z")).toEqual(["recent", "daily", "monthly"])
  // The same day of the month, a year later.
  expect(places(at, "20270118T091530Z")).toEqual(["recent", "daily", "monthly"])
})

test("the copy from before something went wrong is found by its time", () => {
  const all = ["20280117T230000Z", "20280118T090000Z", "20280118T091500Z", "20280118T093000Z"].map((time) => ({ time, path: "" }))
  expect(choose(all, "newest")?.time).toBe("20280118T093000Z")
  expect(choose(all, "20280118T0915")?.time).toBe("20280118T091500Z")
  expect(choose(all, "20280118T0914")?.time).toBe("20280118T090000Z")
  expect(choose(all, "20280117")?.time).toBe("20280117T230000Z")
  expect(choose(all, "20280116")).toBeUndefined()
})

test("only the service's own settings are kept, written as a compose file reads them", () => {
  expect(settingsOf({ KEEP_B: `a "word", a $sign, a \\ and\nmore`, KEEP_A: "1", KEEP_EMPTY: "", COPIES_KEY: "secret", PGPASSWORD: "secret" }))
    .toBe(`A="1"\nB="a \\"word\\", a \\$sign, a \\\\ and\\nmore"\n`)
})
