import { readdirSync, readFileSync } from "node:fs"
import { dirname, join, normalize, relative } from "node:path"
import { fileURLToPath } from "node:url"
import { expect, it } from "vitest"
import { AREAS } from "../src/platform/database.js"

/**
 * Which area may use which. NestJS alone doesn't keep areas apart, so this list does. An area may always use the
 * platform. Everything else is a line here, which a reviewer sees. Two areas that need each other speak by events.
 * One line for each area, so that two pull requests about different areas don't collide.
 */
const MAY_USE: Record<string, string[]> = {
  platform: [],
  registry: [],
  engine: [],
  receiving: ["registry", "messages"],
  plans: ["registry"],
  opening: ["registry", "engine", "receiving", "plans"],
  parts: ["registry", "engine", "receiving", "plans", "ledger", "sales"],
  delivery: ["registry", "engine", "parts", "sales"],
  sales: ["registry"],
  measuring: ["registry"],
  service: ["registry", "messages"],
  messages: [],
  ledger: ["registry", "plans"],
  marketing: ["registry"],
  partners: ["registry", "sales"],
  stock: ["registry"],
  insight: ["registry", "engine", "sales", "marketing", "measuring", "parts", "stock"],
  catalogue: ["registry", "engine", "plans", "stock"],
  search: ["registry"],
  sellers: ["registry", "parts", "ledger", "messages", "receiving"],
  joining: ["registry"],
  privacy: ["registry", "opening", "joining", "service", "messages", "partners", "sales", "parts", "sellers"],
}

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
    for (const [, other] of f.text.matchAll(/\.(?:as|within|inside|inShop)\((?:[\w.{} ,:]+,\s*)?"(\w+)"/g)) if (other !== f.area) found.push(`${f.name} works with the rights of ${other}`)
    if (f.name.endsWith(".ts") && f.area !== "platform" && /\bdb\.as\(/.test(f.text) && !FOR_ALL.has(f.name)) found.push(`${f.name} reaches every business. Use db.within, or give a reason in FOR_ALL`)
  }
  return found
}

/** Files that may use `db.as`, which reaches every business at once, and why. */
const FOR_ALL = new Map([
  ["catalogue/offers.service.ts", "Search goes through the public offers of all stores. A seller and a store go through `within`"],
  ["sellers/pictures.service.ts", "Only to delete old pictures of every store, in a round. What a person does goes through db.within"],
  ["sellers/whose.ts", "Finds the store of a person's application or of a link, and nothing else"],
  ["registry/registry.service.ts", "Others ask it before anybody knows whose the id is"], ["registry/rights.ts", "The same. It finds out whose it is, and lets nobody else through"], ["registry/people.ts", "The same, and a link names nobody"], ["registry/listed.ts", "The dashboard names every brand and shop at once"],
  ["measuring/totals.service.ts", "One batch has the visits of every shop"], ["partners/partners.service.ts", "The dashboard takes the history of every shop"], ["service/requests.service.ts", "The same, and the emails that wait in every shop"], ["service/answers.ts", "Emails of every shop"],
  ["service/trade.ts", "Requests that wait in every shop"], ["messages/messages.controller.ts", "Writes one email, whose shop decides whose it is"],
  ["marketing/spending.service.ts", "Goes by the sales channel, whose business may not be known yet"],
  ["stock/stock.service.ts", "Goes by the sales channel, whose business may not be known yet, and reads every channel in a round. Whoever asks for a shop has checked that the channel is its own"],
  ["sales/look.ts", "Reads the orders of every store"], ["sales/sales.service.ts", "The same"], ["messages/sending.ts", "Emails of every shop"],
  ["engine/engine.service.ts", "Makes what every store needs, in jobs"], ["parts/see.ts", "Reads the orders of every store, in jobs and rounds"], ["parts/parts.service.ts", "Only for the reports and the history. What a person does goes through db.within"],
  ["delivery/options.service.ts", "Only for the history. What a person does goes through db.within"], ["delivery/trips.service.ts", "Follows the trips of every store, in a round"],
  ["sales/whole.ts", "Reads the orders of every store"],
  ...["service", "messages", "partners", "parts", "sellers", "registry", "opening", "joining"].map((area): [string, string] => [`${area}/privacy.ts`, "Finds one person in every store, for the platform's owner alone (privacy/privacy.service.ts asks who it is)"]),
  ["ledger/store.ts", "What the platform's own staff ask, the nightly comparison, and money that moves between two businesses"],
  ["search/filling.ts", "A copy of what every shopper may see, over all stores, with nothing that belongs to one business alone"], ["search/finding.ts", "The same"],
  ["receiving/receiving.service.ts", "Says which account counts to whoever has only a place, and what waits for the platform's look"],
  ["plans/plans.service.ts", "Says a store's fee to whoever has only the store, and writes every store's month"],
  ["joining/joining.service.ts", "Whoever wants a store of their own asks the platform, in any shop. Also the history, and deleting what is old"],
  ["opening/opening.service.ts", "Shows the platform where Medusa refused something"],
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
