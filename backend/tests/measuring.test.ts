import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { z } from "zod"
import { batchShape } from "../src/measuring/shapes.js"
import { Database } from "../src/platform/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const dayOf = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10)
const call = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/measuring/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => (await call(what, body)).json()
const row = (shop: string, more: object = {}) => ({ shop, day: dayOf(0), country: "gh", steps: { visit: 3, basket: 2, order: 1 }, sources: { search: 3 }, emptyFor: { "purple ladder": 2, "kofi mensah": 1 }, ...more })
const batch = (...totals: object[]) => ({ batch: randomUUID(), totals }), bare = { steps: {}, sources: {}, emptyFor: {} }

it("takes exactly the batch the shop sends", async () => {
  // The shop's own rules, read only to compare. The shop is another app, so its types stay out.
  const { totalsSchema } = (await import(new URL("../../src/settings/measure.ts", import.meta.url).href)) as { totalsSchema: z.ZodType }
  expect(z.toJSONSchema(batchShape)).toEqual(z.toJSONSchema(totalsSchema))
})

it("answers only the dashboard, and refuses what has no place", async () => {
  expect((await call("add", batch(row("door")), "wrong")).status).toBe(401)
  for (const wrong of [{ email: "ama@example.test" }, { emptyFor: { "ama@example.test": 1 } }, { steps: { visit: -1 } }, { day: "today" }]) {
    const answer = await call("add", batch(row("door", wrong)))
    expect(answer.status).toBe(400); expect(await answer.text()).not.toContain("ama@")
  }
  const key = process.env.BACKEND_KEY
  for (const none of ["", "short"]) { process.env.BACKEND_KEY = none; expect((await call("report", { shop: "door", days: 7 }, none)).status).toBe(404) }
  process.env.BACKEND_KEY = key
  expect((await ask("report", { shop: "door", days: 7 })).steps).toEqual({})
})

it("adds a batch once, however often it comes, and many at the same time without losing one", async () => {
  const one = batch(row("once")), others = Array.from({ length: 12 }, () => batch(row("once", { sources: {}, emptyFor: {} }), row("once", { ...bare, country: null, steps: { visit: 1 } })))
  expect((await Promise.all([one, one, one, ...others].map((b) => call("add", b)))).map((a) => a.status)).toEqual(Array(15).fill(204))
  const all = await ask("report", { shop: "once", days: 7 })
  expect(all).toMatchObject({ steps: { visit: 51, basket: 26, order: 13 }, sources: [["search", 3]], countries: ["gh"] })
  expect(all.days).toHaveLength(7); expect(all.days[0]).toEqual({ day: dayOf(0), visit: 51, basket: 26, order: 13 })
  expect((await ask("report", { shop: "once", days: 7, country: "gh" })).steps.visit).toBe(39)
  expect((await ask("report", { shop: "other", days: 7 })).steps).toEqual({})
})

it("shows words only once they were searched three times, and keeps a flood of them out", async () => {
  await call("add", batch(row("words")))
  expect((await ask("report", { shop: "words", days: 7 })).words).toEqual([])
  await call("add", batch(row("words", { ...bare, emptyFor: { "purple ladder": 1 } })))
  expect((await ask("report", { shop: "words", days: 7 })).words).toEqual([["purple ladder", 3]])
  expect((await ask("all", { shop: "words" })).filter((r: { kind: string }) => r.kind === "words").map((r: { name: string }) => r.name)).toEqual(["purple ladder"])
  const letters = (n: number) => [...String(n).padStart(4, "0")].map((d) => "abcdefghij"[Number(d)]).join("")
  for (const at of [0, 600]) expect((await call("add", batch(row("flood", { ...bare, steps: { visit: 1 }, emptyFor: Object.fromEntries(Array.from({ length: 600 }, (_, i) => [letters(at + i), 3])) })))).status).toBe(204)
  expect((await db.pool.query("select count(*)::int n from measuring.totals where shop = 'flood' and kind = 'words'")).rows[0].n).toBe(1000)
  expect((await ask("report", { shop: "flood", days: 1 })).steps.visit).toBe(2)
})

it("takes a large batch, as after a time without a way to it", async () => {
  const large = batch(...Array.from({ length: 2000 }, (_, i) => row("large", { ...bare, day: dayOf(i % 60), country: null, steps: { visit: 1 }, reads: Object.fromEntries(Array.from({ length: 20 }, (_, n) => [`articles/${"a".repeat(40)}-${n}`, 1])) })))
  expect(JSON.stringify(large).length).toBeGreaterThan(1_000_000)
  expect((await call("add", large)).status).toBe(204)
  expect((await ask("report", { shop: "large", days: 90 })).steps.visit).toBe(2000)
})

it("adds up pieces sold over each shop's own days, from the number it shows", async () => {
  await call("add", batch(row("sold", { ...bare, sold: { prod_1: 4, prod_2: 1 } }), row("sold", { ...bare, country: "ng", sold: { prod_1: 3 } }), row("sold", { ...bare, day: dayOf(40), sold: { prod_1: 50 } })))
  expect(await ask("sold", { shops: [{ shop: "sold", days: 30, least: 5 }, { shop: "none", days: 30, least: 1 }] })).toEqual({ shops: { sold: { prod_1: 7 }, none: {} } })
  expect(await ask("sold", { shops: [{ shop: "sold", days: 90, least: 1 }] })).toEqual({ shops: { sold: { prod_1: 57, prod_2: 1 } } })
  expect(await ask("sold", { shops: [] })).toEqual({ shops: {} })
})

it("tells which texts were read and what brought people there", async () => {
  await call("add", batch(row("texts", { ...bare, reads: { "articles/how-to": 5, "pages/about": 1 }, landed: { "search articles/how-to": 2, "ai articles/how-to": 1 }, led: { "articles/how-to": 1 } })))
  expect(await ask("reads", { shop: "texts", days: 7 })).toEqual([{ name: "articles/how-to", reads: 5, led: 1, landed: [["search", 2], ["ai", 1]] }, { name: "pages/about", reads: 1, led: 0, landed: [] }])
})

it("takes over what the dashboard counted, as often as it comes, beside what is counted here", async () => {
  const had = (count: number, more: object = {}) => ({ shop: "carried", day: dayOf(0), country: "gh", kind: "step", name: "visit", count, ...more })
  await call("add", batch(row("carried", { ...bare, steps: { visit: 2 } })))
  for (const n of [10, 10, 12]) expect((await call("carry", { rows: [had(n), had(5, { country: "" }), had(9, { kind: "words", name: "old words", day: dayOf(100) })] })).status).toBe(204)
  await call("add", batch(row("carried", { ...bare, steps: { visit: 1 } })))
  expect((await ask("report", { shop: "carried", days: 365 }))).toMatchObject({ steps: { visit: 20 }, words: [] })
})
