// What customers ask. The pages and the shop beside it are tested in dashboard/tests, once with this back end and once without.
import { createHash } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { afterAll, beforeAll, expect, it } from "vitest"
import { z } from "zod"
import { Database, Rounds } from "../src/platform/index.js"
import * as ours from "../src/service/shapes.js"
import { STEP_WORDS } from "../src/service/to-erpnext.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database
beforeAll(async () => { on = await startBackend(); db = on.app.get(Database) })
afterAll(() => on.stop())
const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/service/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const print = (x: string) => createHash("sha256").update(x).digest("base64url")
const fresh = (words: string, more: object = {}) => ({ do: "new", shop: "north", same: print(words), kind: "question", topic: "product", name: "Ama Secret", email: "Ama@Example.test", words, lang: "en", country: "gh", ...more })
const kofi = { id: 7, name: "Kofi Helper" }, act = (ref: string, body: object, shop = "north") => ask("requests/act", { shop, ref, person: kofi, body })
const other = (path: string) => import(new URL(path, import.meta.url).href) as Promise<Record<string, unknown>>

it("takes exactly what the shop sends, and calls the steps as the pages do", async () => {
  // Read only to compare: the shop and the dashboard are other apps, so their types stay out.
  const shop = await other("../../src/settings/support.ts")
  expect(z.toJSONSchema(ours.requestSchema)).toEqual(z.toJSONSchema(shop.requestSchema as z.ZodType))
  for (const name of ["STAGES", "STATES", "WAYS_BACK", "OPEN_STEPS", "MESSAGE", "SHORT", "WORDS", "INNER"] as const) if (name in shop) expect(ours[name], name).toEqual(shop[name])
  expect(STEP_WORDS).toEqual((await other("../../dashboard/src/components/request-words.ts")).STEP_WORDS)
})

it("answers only the dashboard, and never repeats what a customer wrote in a refusal", async () => {
  for (const what of ["ask", "mails", "requests", "requests/one", "requests/act", "requests/all", "wants", "wants/act", "history", "history/taken"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  const wrong = await ask("ask", fresh("x", { country: "Ama Secret" })); expect(wrong.status).toBe(400); expect(JSON.stringify(wrong.body)).not.toContain("Secret")
})

it("keeps the same message once, and two shops apart", async () => {
  const told = await Promise.all(Array.from({ length: 6 }, () => ask("ask", fresh("Is it heavy?")))), refs = new Set(told.map((t) => t.body.talk.ref)), [ref] = refs as Set<string>
  expect(refs.size).toBe(1)
  expect((await ask("ask", { do: "look", shop: "south", ref })).body.talk).toBeNull(); expect((await ask("requests/one", { shop: "south", ref })).body.request).toBeNull()
  expect(await act(ref!, { do: "close" }, "south")).toEqual({ status: 404, body: { error: "There is no such request in this shop." } })
  expect((await act(ref!, { do: "constructor" })).status).toBe(400)
  // Two colleagues answer at the same moment: the second sees that something new is there.
  const { list: [first] } = (await ask("requests/one", { shop: "north", ref })).body.request
  expect((await Promise.all([1, 2].map((n) => act(ref!, { do: "answer", words: `Answer ${n}`, seen: first.id })))).map((a) => a.status).sort()).toEqual([200, 409])
  expect((await ask("mails", { shops: ["north"] })).body.mails).toMatchObject([{ shop: "north", to: "ama@example.test" }]); expect((await ask("mails", { shops: ["south"] })).body.mails).toEqual([])
})

it("gives each line of the history until it is taken, and none for what was refused", async () => {
  const { lines } = (await ask("history", {})).body
  expect(lines).toMatchObject([{ shop: "north", staff: 7, who: "Kofi Helper", what: "request", words: expect.stringMatching(/^Answered request \w{8}$/) }])
  expect((await ask("history", {})).body.lines).toEqual(lines)
  expect((await ask("history/taken", { ids: lines.map((l: { id: string }) => l.id) })).status).toBe(204); expect((await ask("history", {})).body.lines).toEqual([])
})

it("lets no other area read what customers wrote", async () => {
  for (const area of ["sales", "measuring", "marketing", "insight"] as const) await expect(db.as(area, (tx) => tx.query("select * from service.requests"))).rejects.toThrow(/permission denied/)
})

it("sends a wish to ERPNext once, though several workers are there", async () => {
  const got: { id: string; body: string }[] = []
  const erpnext = createServer((request, response) => {
    let body = ""; request.on("data", (x) => (body += x)); request.on("end", () => {
      if (request.method === "POST") got.push({ id: JSON.parse(body).request_id, body })
      setTimeout(() => response.end(JSON.stringify({ message: request.method === "POST" ? { received: true } : Object.fromEntries(got.map((g) => [g.id, { status: "on_order", material_request: "MAT-1" }])) })), 50)
    })
  })
  await new Promise<void>((done) => erpnext.listen(0, "127.0.0.1", done))
  await ask("ask", fresh("Tell me", { kind: "wanted", wanted: { missing: "back", title: "Drill", variant: "variant_drill", sku: "DR-18", quantity: 3, buyer: "bulk", quiet: true } }))
  // An outside business's goods never go there, whether the shop says so or only our id does.
  await ask("ask", fresh("A pot", { kind: "wanted", wanted: { missing: "back", title: "Pot", variant: "variant_pot", sku: "KP-7", outside: true, quantity: 1, buyer: "retail", quiet: true } }))
  await ask("ask", fresh("A bowl", { kind: "wanted", wanted: { missing: "back", title: "Bowl", variant: "variant_bowl", sku: "ver_5f40f03e-10e9-42af-bc2a-09993f1a76cd", quantity: 1, buyer: "retail", quiet: true } }))
  Object.assign(process.env, { ERPNEXT_URL: `http://127.0.0.1:${(erpnext.address() as AddressInfo).port}`, ERPNEXT_LOGINS: "north=key:secret", ERPNEXT_SECONDS: "3600" })
  try {
    const rounds = on.app.get(Rounds), again = () => db.pool.query("update platform.rounds set began_at = now() - interval '1 day'")
    await Promise.all([rounds.due(), rounds.due(), rounds.due()]); expect(got).toHaveLength(1)
    expect(JSON.parse(got[0]!.body)).toMatchObject({ sku: "DR-18", quantity: 3, customers: 1, missing: "sold_out", buying_as: ["bulk"] }); expect(got[0]!.body).not.toMatch(/Secret|example/i)
    await rounds.due(); await again(); await rounds.due(); expect(got).toHaveLength(1)
    expect((await ask("wants", { shop: "north", view: "open", most: 50 })).body.list).toMatchObject([{ title: "Drill", outside: false, step: "buying", material: "MAT-1", people: 1, pieces: 3 }, { title: "Pot", outside: true, step: "asked", material: null }, { title: "Bowl", outside: true, step: "asked", material: null }])
    expect((await ask("history", {})).body.lines).toMatchObject([{ who: null, what: "want", words: "Asked for: ERPNext has “Drill” on Material Request MAT-1, now “We are buying it”" }])
  } finally { for (const x of ["ERPNEXT_URL", "ERPNEXT_LOGINS", "ERPNEXT_SECONDS"]) delete process.env[x]; erpnext.close() }
})
