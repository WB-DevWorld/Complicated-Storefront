import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, normalize, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"
import { AREAS } from "../src/platform/database.js"

/**
 * Which area may use which. NestJS alone doesn't keep areas apart, so this list does. An area may always use the
 * platform. Everything else is a line here, which a reviewer sees. Two areas that need each other speak by events.
 */
const MAY_USE: Record<string, string[]> = { platform: [], registry: [], engine: [], ledger: ["registry"], parts: ["registry", "engine", "ledger", "sales"], delivery: ["registry", "engine", "parts", "sales"], sales: [], measuring: [], service: ["messages"], messages: [], marketing: [], partners: ["sales"], insight: ["sales", "marketing"] }

const src = fileURLToPath(new URL("../src", import.meta.url)), migrations = fileURLToPath(new URL("../migrations", import.meta.url))
const filesIn = (folder: string, end: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(end)).map((f) => ({ name: f, area: f.includes("/") ? f.split("/")[0]! : "", text: readFileSync(join(folder, f), "utf8") }))
const code = filesIn(src, ".ts")

/** What breaks the rules in these files. */
function breaks(files: typeof code, rules = MAY_USE) {
  const found: string[] = []
  for (const f of files.filter((x) => x.area)) {
    for (const [, from] of f.text.matchAll(/(?:from|import)\s*\(?\s*"(\.[^"]+)"/g)) {
      const to = relative(src, normalize(join(src, dirname(f.name), from!))), area = to.split("/")[0]!
      if (area === f.area) continue
      if (to !== `${area}/index.js`) found.push(`${f.name} reaches into ${to}: use ${area}/index.js`)
      if (area !== "platform" && !rules[f.area]?.includes(area)) found.push(`${f.name} uses ${area}, which isn't allowed to ${f.area}`)
    }
    // The database refuses this as well. Here it is said before anything runs.
    for (const other of ["platform", ...AREAS]) if (other !== f.area && new RegExp(`\\b(?:from|join|into|update|table)\\s+${other}\\.\\w`, "i").test(f.text)) found.push(`${f.name} names a table of ${other}`)
    for (const [, other] of f.text.matchAll(/\breferences\s+(\w+)\.\w/gi)) if (other !== f.area && other !== "registry") found.push(`${f.name} points to a table of ${other}: only the registry's may be pointed to`)
    for (const [, other] of f.text.matchAll(/\.(?:as|within|inside)\((?:[\w.{} ,:]+,\s*)?"(\w+)"/g)) if (other !== f.area) found.push(`${f.name} works with the rights of ${other}`)
    if (f.name.endsWith(".ts") && f.area !== "platform" && /\bdb\.as\(/.test(f.text) && !FOR_ALL.has(f.name)) found.push(`${f.name} reaches every business. Use db.within, or give a reason in FOR_ALL`)
  }
  return found
}

/** Files that may use `db.as`, which reaches every business at once, and why. */
const FOR_ALL = new Map([
  ["registry/registry.service.ts", "Others ask it before anybody knows whose the id is"],
  ...["marketing/spending.service.ts", "measuring/totals.service.ts", "partners/partners.service.ts", "service/answers.ts", "service/requests.service.ts", "service/wants.service.ts"].map((f) => [f, "From before there were ids of businesses"] as const),
  ["engine/engine.service.ts", "Makes what every store needs, in jobs"], ["parts/see.ts", "Reads the orders of every store, in jobs and rounds"], ["parts/parts.service.ts", "Only for the reports and the history. What a person does goes through db.within"],
  ["delivery/options.service.ts", "Only for the history. What a person does goes through db.within"], ["delivery/trips.service.ts", "Follows the trips of every store, in a round"],
  ["sales/whole.ts", "Reads the orders of every store"], ["sales/look.ts", "Reads the orders of every store"], ["sales/sales.service.ts", "The same"], ["service/to-erpnext.ts", "A job for every store"], ["messages/sending.ts", "The same"],
  ["ledger/store.ts", "What the platform's own staff ask, the nightly comparison, and money that moves between two businesses"],
])

it("keeps every area to its own files and tables", () => expect([...breaks(code), ...breaks(filesIn(migrations, ".sql"))]).toEqual([]))

it("finds each way of breaking the rules", () => {
  const as = (text: string) => breaks([{ name: "sales/x.ts", area: "sales", text }])
  expect(as('import { settingsOf } from "../platform/database.js"')).toHaveLength(1)
  expect(as('import { Spend } from "../marketing/index.js"')).toHaveLength(1)
  expect(as('await tx.query("select * from platform.jobs")')).toHaveLength(1)
  expect(as("create table sales.x (y text references partners.partners)")).toHaveLength(1)
  expect(as("create table sales.x (y text references registry.places)")).toEqual([])
  expect(as('this.db.within(whom, "partners", work)')).toHaveLength(1); expect(as('this.db.as("sales", work)')).toHaveLength(1)
  expect(as('this.db.within({ business }, "sales", work)')).toEqual([])
  expect(as('import { Events } from "../platform/index.js"')).toEqual([])
})

it("knows every area, and lets none depend on each other in a circle", () => {
  expect(Object.keys(MAY_USE).sort()).toEqual([...new Set(code.map((f) => f.area).filter(Boolean))].sort())
  expect(AREAS.toSorted()).toEqual(Object.keys(MAY_USE).filter((a) => a !== "platform").sort())
  const walk = (area: string, way: string[]): void => { expect(way, "a circle").not.toContain(area); for (const next of MAY_USE[area]!) walk(next, [...way, area]) }
  for (const area of Object.keys(MAY_USE)) walk(area, [])
})
