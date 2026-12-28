import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { choose, fits, foldersOf, places, present, roomFor, settingsOf, stamp } from "../../recovery/copies/plan.mjs"
import { publish } from "../../deploy/release.mjs"
import { keptOf, render, shopsOf } from "../../deploy/render.mjs"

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

test("a missing database is a fault, unless it may not be made yet", () => {
  const wanted = ["dashboard", "backend?"]
  expect(present(wanted, ["dashboard", "backend"])).toEqual({ names: ["dashboard", "backend"], missing: [] })
  expect(present(wanted, ["dashboard"])).toEqual({ names: ["dashboard"], missing: ["backend"] })
  expect(() => present(wanted, ["dashboard"], ["dashboard", "backend"])).toThrow("no database backend")
  expect(() => present(wanted, ["backend"])).toThrow("no database dashboard")
  expect(() => present(["dashbord"], [])).toThrow("no database dashbord")
  expect(() => present(["a?"], [])).toThrow("none of the databases"); expect(present([], [])).toEqual({ names: [], missing: [] })
})

test("folders are named, and a name can't become a path", () => {
  expect(foldersOf("marks=/marks  pictures=/a/b")).toEqual([{ name: "marks", path: "/marks" }, { name: "pictures", path: "/a/b" }]); expect(foldersOf()).toEqual([])
  for (const wrong of ["/marks", "marks=marks", "../x=/marks", "a.b=/marks"]) expect(() => foldersOf(wrong)).toThrow("FOLDERS looks like")
})

test("a copy stops before it fills the disk", () => {
  const GB = 1024 ** 3
  expect(() => fits(roomFor(GB, false), 2 * GB, 9 * GB)).not.toThrow()
  expect(() => fits(roomFor(GB, true), 2 * GB, 9 * GB)).toThrow("COPIES_SPACE allows 2048 MB")
  expect(() => fits(roomFor(GB, false), 2 * GB, 2.5 * GB)).toThrow("are free")
})

test("the shops and the newsletter have the same, with their folders read-only and named as their volumes", () => {
  const shops = shopsOf("staging").map((s: object) => ({ ...s, orderEmails: {} })), copies = publish({}, "1".repeat(40), "x/y:1")
  for (const [text, volume] of [[render("staging", copies, shops), "order-email-marks"], [readFileSync("deploy/newsletter/compose.yml", "utf8"), "uploads"]] as const) {
    const [before = "", rest = ""] = text.split("\n  elsewhere:\n"), service = rest.split("\n\n")[0]!
    for (const name of keptOf(before)) expect(service).toContain(`\n      KEEP_${name}: \${${name}:-}`)
    expect(service).toMatch(new RegExp(`source: ${volume}, target: (/\\w+), read_only: true, volume: \\{nocopy: true\\}[^]*FOLDERS: ${volume}=\\1\\n`))
    expect(service).not.toContain("KEEP_COPIES_"); expect(service).toContain("profiles: [elsewhere]"); expect(service).toMatch(/image: \S+@sha256:[0-9a-f]{64}\n/)
    expect(before).not.toMatch(/^\s+elsewhere: \{condition/m)
  }
  // A shop that sends no emails has no such folder, and production's file has none of this yet.
  expect(render("staging", copies, shops.map((s: object) => ({ ...s, orderEmails: undefined })))).not.toMatch(/FOLDERS|order-email-marks/)
  expect(render("production", copies)).not.toContain("elsewhere")
})

test("every setting the dashboard's service asks for is in its copies, and nothing waits for them", () => {
  const text = render("dashboard-staging", publish({}, "1".repeat(40), "x/y:1")), [before = "", rest = ""] = text.split("\n  elsewhere:\n"), service = rest.split("\n\n")[0]!
  const asked = new Set([...before.matchAll(/(?<!\$)\$\{([A-Z_]+)/g)].map(([, name]) => name))
  expect(asked.size).toBeGreaterThan(25)
  for (const name of [...asked, "DASHBOARD_SUBNET", "COMPOSE_PROFILES"]) expect(service).toContain(`\n      KEEP_${name}: \${${name}:-}`)
  expect(service).not.toContain("KEEP_COPIES_"); expect(service).toContain("profiles: [elsewhere]"); expect(service).not.toMatch(/RELEASE|volumes|depends_on/)
  expect(before).not.toMatch(/^\s+elsewhere: \{condition/m)
})
