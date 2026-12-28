// Who may see and change where a store's money goes, its plan, and whether it is open. The dashboard looks too, but this side doesn't rest on it.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it, vi } from "vitest"
import { Plans } from "../src/plans/index.js"
import type { Right } from "../src/registry/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { twoShops } from "./two-shops.js"

let two: Awaited<ReturnType<typeof twoShops>>, rights: Rights, store = "", place = "", business = ""
const boss = randomUUID(), bank = { currency: "GHS", bank: "MTN", account: "0244000111" }
beforeAll(async () => { two = await twoShops(); rights = two.on.app.get(Rights); ({ store, business } = two.whom.north); place = (await two.on.app.get(Registry).store(two.whom.north.store))!.own; vi.stubEnv("OWNER_PERSON_ID", boss) })
afterAll(async () => { vi.unstubAllEnvs(); await two.on.stop() })
const as = (person: string | undefined, what: string, body: object) => two.post(what, body, undefined, person)

/** What a business does itself, and the right that each asks for. */
const OWN = (): [string, object, Right][] => [
  ["receiving/list", { place }, "account.see"], ["receiving/look", { place, ...bank }, "account.change"], ["receiving/add", { place, ...bank, nameThere: "Hello" }, "account.change"], ["receiving/choose", { place, account: two.made.north.account }, "account.change"], ["receiving/take-back", { place }, "account.change"],
  ["plans/of", { store }, "plan.see"], ["plans/choose", { store, plan: two.plan }, "plan.change"],
  ["opening/connection", { store }, "store.open"], ["opening/open", { store, address: "https://north.example.com" }, "store.open"], ["opening/pause", { store }, "store.open"],
]
/** What only the platform's owner does. */
const OURS = (): [string, object][] => [
  ["receiving/main", { business, currency: "GHS" }], ["receiving/status", { business, account: two.made.north.account, status: "stopped" }], ["receiving/waiting", {}],
  ["plans/all", {}], ["plans/rates", {}], ["plans/rate", { base: "USD", currency: "GHS", rate: 12 }], ["plans/change", { plan: two.plan, words: "x" }], ["plans/give", { business, store, plan: two.plan }], ["plans/settle", { business, charge: two.made.north.charge, how: "paid", why: "x" }],
  ["plans/make", { name: "x", words: "", terms: { currency: "GHS", price: 0, percent: 0, fixed: 0, trialDays: 0, marketplace: false, limits: { products: null, people: null, domains: null } } }], ["opening/again", { business, store }], ["opening/waiting", {}], ["opening/stuck", {}],
]
/** Our own refusal of a person. What the area itself refuses afterwards has other words. */
const NOT = /You may not do this|only the platform's owner|or it isn't yours|suspended or closed/i

it("answers nobody without a person, and a stranger as if there were nothing", async () => {
  for (const [what, body] of [...OWN(), ...OURS(), ["opening/free", { key: "north" }], ["opening/begin", {}], ["plans/offered", {}], ["receiving/banks", {}]] as [string, object][]) expect((await as(undefined, what, body)).status, what).toBe(401)
  for (const [what, body] of OWN()) for (const who of [randomUUID(), two.owners.south]) expect((await as(who, what, body)).status, what).toBe(404)
})

it("asks for exactly one right for each step, and a colleague with every other right isn't enough", async () => {
  for (const [what, body, right] of OWN()) {
    const [holds, lacks] = [randomUUID(), randomUUID()], others = (["account.see", "account.change", "plan.see", "plan.change", "store.open", "store.people", "money.see"] as Right[]).filter((r) => r !== right)
    await rights.give(holds, { store: two.whom.north.store }, { rights: [right] }, "test"); await rights.give(lacks, { store: two.whom.north.store }, { rights: others }, "test")
    expect((await as(lacks, what, body)).status, what).toBe(403); expect((await as(holds, what, body)).text, what).not.toMatch(NOT)
  }
})

it("keeps the platform's own steps from a business's owner", async () => {
  for (const [what, body] of OURS()) expect((await as(two.owners.north, what, body)).status, what).toBe(403)
  for (const [what, body] of OURS()) expect((await as(boss, what, body)).text, what).not.toMatch(NOT)
})

it("writes down the person who asked, and takes no name from the request", async () => {
  expect((await as(two.owners.north, "plans/choose", { store, plan: two.plan, by: "somebody-else" })).status).toBe(400)
  const plans = two.on.app.get(Plans), { id: plan } = await plans.make({ by: "test", name: "Second", words: "", terms: { currency: "GHS", price: 0, percent: 100, fixed: 0, trialDays: 0, introMonths: 0, introPrice: 0, marketplace: true, limits: { products: null, people: null, domains: null } } }); await plans.change(plan, { by: "test", offered: true })
  expect((await as(two.owners.north, "plans/choose", { store, plan })).status).toBe(200)
  expect((await two.db.pool.query("select chosen_by as by from plans.held where store = $1 order by id desc limit 1", [store])).rows).toEqual([{ by: two.owners.north }])
  // The platform's owner stopped the account further up.
  const { history } = JSON.parse((await as(two.owners.north, "receiving/list", { place })).text); expect(history.map((h: { who: string }) => h.who)).toContain(boss)
})

it("lets a suspended business look and change nothing", async () => {
  await two.on.app.get(Registry).changeBusiness(two.whom.north.business, { status: "suspended", by: "test" })
  for (const [what, body, right] of OWN()) expect((await as(two.owners.north, what, body)).status, what).toBe(right.endsWith(".see") ? 200 : 403)
})
