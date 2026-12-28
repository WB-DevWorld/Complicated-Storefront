// Who may do what: for the platform, a business, a store and a seller's place.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Database, newPlaceId, newStoreId, type Whom } from "../src/platform/index.js"
import { ALL_RIGHTS, type At, type Holds, Registry, type Right, RIGHTS, Rights } from "../src/registry/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

const by = "test", owner = randomUUID(), refused = (status: number) => ({ status })
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, registry: Registry, rights: Rights
let host: { business: string }, market: At & { store: string }, own: At, seat: At, rival: At, sellerBusiness: Whom["business"], hostBusiness: Whom["business"]
const has = async (person: string, at: At) => { const all: Right[] = []; for (const r of ALL_RIGHTS) if (await rights.may(person, r, at)) all.push(r); return all }
const held = (level: "place" | "store") => ALL_RIGHTS.filter((r) => RIGHTS[r] === level)
const person = async (at?: At, holds: Holds = { owner: true }) => { const id = randomUUID(); if (at) await rights.give(id, at, holds, by); return id }

beforeAll(async () => {
  process.env.OWNER_PERSON_ID = owner
  on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); rights = on.app.get(Rights)
  const make = (name: string) => registry.makeBusiness({ name, country: "GH", by })
  const [h, s, r] = [await make("Host"), await make("Seller"), await make("Rival")], store = await registry.makeStore({ business: h.id, key: "market", name: "Market", kind: "marketplace", by })
  const place = (business: typeof h.id, handle: string) => registry.makePlace({ store: store.id, business, name: handle, handle, by })
  hostBusiness = h.id; sellerBusiness = s.id; host = { business: h.id }; market = { store: store.id }; own = { place: store.own }; seat = { place: (await place(s.id, "seller")).id }; rival = { place: (await place(r.id, "rival")).id }
})
afterAll(async () => { delete process.env.OWNER_PERSON_ID; await on.stop() })

it("gives an owner everything of the own business, and nothing of any other", async () => {
  const boss = await person(host as At), seller = await person(seat)
  expect(await has(boss, market)).toEqual([...ALL_RIGHTS]); expect(await has(boss, own)).toEqual(held("place")); expect(await has(boss, seat)).toEqual([])
  // A seller's owner has nothing to say in the store, and nothing at another seller's.
  expect(await has(seller, seat)).toEqual(held("place")); for (const at of [market, own, rival, host as At]) expect(await has(seller, at)).toEqual([])
  expect(await rights.must(seller, "offers.edit", seat)).toEqual({ business: sellerBusiness, host: hostBusiness, ...seat, ...market })
})

it("answers a foreign id as if there were no such thing, and says no only to somebody who works there", async () => {
  const seller = await person(seat), helper = await person(seat, { rights: ["offers.see"] })
  const answers = await Promise.all([rival, market, { place: newPlaceId() }, { store: newStoreId() }].map((at) => rights.must(seller, "offers.see", at).catch((e) => [e.status, e.words])))
  expect(new Set(answers.map(String)).size).toBe(1); expect(answers[0]).toEqual([404, "There is no such page, or it isn't yours"])
  await expect(rights.must(helper, "offers.edit", seat)).rejects.toMatchObject(refused(403)); expect(await has(helper, seat)).toEqual(["offers.see"])
  for (const nobody of ["", "test", "' or true", owner.toUpperCase()]) await expect(rights.must(nobody, "offers.see", seat)).rejects.toMatchObject(refused(404))
})

it("keeps somebody of one store out of the business's other stores, and lets the last day end it", async () => {
  const second = await registry.makeStore({ business: hostBusiness!, key: "second", name: "Second", by }), until = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const clerk = await person(market, { rights: ["sellers.see", "offers.edit"], lastDay: until(0) })
  expect(await has(clerk, market)).toEqual(["offers.edit", "sellers.see"]); expect(await has(clerk, own)).toEqual(["offers.edit"])
  for (const at of [{ store: second.id }, { place: second.own }, host as At, seat]) expect(await has(clerk, at)).toEqual([])
  expect(await rights.mine(clerk)).toMatchObject([{ store: market.store, place: null, owner: false }])
  await rights.give(clerk, market, { rights: ["sellers.see"], lastDay: until(-1) }, by); expect(await has(clerk, market)).toEqual([]); expect(await rights.mine(clerk)).toEqual([])
})

it("lets nobody give, take or keep more than they have", async () => {
  const boss = await person(seat), chief = await person(seat, { rights: ["seller.people", "offers.see"] }), helper = await person(seat, { rights: ["offers.see"] }), stranger = await person(rival), friend = await person()
  await rights.give(friend, seat, { rights: ["offers.see"] }, chief)
  for (const [who, to, holds, status] of [[chief, friend, { rights: ["offers.edit"] }, 403], [chief, chief, { owner: true }, 403], [chief, boss, { rights: ["offers.see"] }, 403], [helper, friend, { rights: ["offers.see"] }, 403], [stranger, friend, { rights: ["offers.see"] }, 404],
    [boss, friend, { rights: ["sellers.decide"] }, 400], [boss, friend, { rights: [] }, 400], [boss, "Ama", { owner: true }, 400]] as [string, string, Holds, number][]) await expect(rights.give(to, seat, holds, who), JSON.stringify(holds)).rejects.toMatchObject(refused(status))
  await expect(rights.take(boss, seat, chief)).rejects.toMatchObject(refused(403)); await expect(rights.take(friend, seat, stranger)).rejects.toMatchObject(refused(404)); await expect(rights.take(stranger, seat, stranger)).rejects.toMatchObject(refused(404))
  await rights.take(friend, seat, friend); expect(await has(friend, seat)).toEqual([])
})

it("never leaves a place without an owner, also when two leave at once", async () => {
  const { store } = market, business = await registry.makeBusiness({ name: "Two", country: "GH", by }), at = { place: (await registry.makePlace({ store: store as never, business: business.id, name: "Two", handle: "two", by })).id }
  const [a, b] = [await person(at), await person(at)], left = await Promise.allSettled([rights.take(a, at, a), rights.take(b, at, b)])
  expect(left.map((x) => x.status).sort()).toEqual(["fulfilled", "rejected"]); const [last] = await rights.people(at); expect(last).toMatchObject({ owner: true })
  await expect(rights.give(last!.person, at, { rights: ["offers.see"] }, last!.person)).rejects.toMatchObject(refused(409))
  // The owner of the whole business is one too.
  await person({ business: business.id }); await rights.take(last!.person, at, last!.person); expect(await rights.people(at)).toEqual([])
})

it("lets a suspended business only look, and the platform's staff go on", async () => {
  const seller = await person(rival), staff = randomUUID(), business = (await registry.place((rival as { place: never }).place))!.business
  await expect(rights.staff(staff, ["seller.see"], seller)).rejects.toMatchObject(refused(404)); await rights.staff(staff, ["seller.see", "seller.close"], owner)
  await registry.changeBusiness(business, { status: "suspended", by })
  expect(await has(seller, rival)).toEqual(held("place").filter((r) => r.endsWith(".see"))); await expect(rights.must(seller, "offers.edit", rival)).rejects.toMatchObject(refused(403)); await expect(rights.give(randomUUID(), rival, { owner: true }, seller)).rejects.toMatchObject(refused(403))
  expect(await has(staff, rival)).toEqual(["seller.see", "seller.close"]); expect(await has(owner, rival)).toEqual([...ALL_RIGHTS]); expect(await rights.isPlatform(staff)).toBe(true); expect(await rights.isPlatform(seller)).toBe(false)
  await rights.staff(staff, [], owner); expect(await has(staff, rival)).toEqual([]); expect(await rights.isPlatform(staff)).toBe(false)
})

it("lets a suspended or closed place finish what is open, and begin nothing", async () => {
  const seller = await person(seat), id = (seat as { place: never }).place, staff = randomUUID(); await rights.staff(staff, ["offers.edit"], owner)
  for (const status of ["suspended", "closed"] as const) {
    await registry.changePlace(id, { status, by })
    expect(await has(seller, seat), status).toEqual(held("place").filter((r) => r.endsWith(".see") || ["orders.send", "orders.refund", "seller.disputes", "seller.profile", "seller.close"].includes(r)))
    await expect(rights.must(seller, "offers.edit", seat)).rejects.toMatchObject(refused(403)); expect((await rights.must(seller, "orders.refund", seat)).place).toBe(id); await expect(rights.give(randomUUID(), seat, { rights: ["offers.edit"] }, seller)).rejects.toMatchObject(refused(403))
    expect((await rights.here(seller, seat)).stopped).toBe(true); expect((await rights.decides(seller, seat)).give).toEqual({ owner: false, rights: [] }); expect(await has(staff, seat)).toEqual(["offers.edit"])
  }
  await registry.changePlace(id, { status: "active", by }); expect(await has(seller, seat)).toEqual(held("place")); await rights.staff(staff, [], owner)
})

it("shows a business only its own people, and belongs to the caller's own change", async () => {
  const seen = await db.within({ business: sellerBusiness! }, "registry", (tx) => tx.query<{ business: string }>("select distinct business from registry.people")); expect(seen).toEqual([{ business: sellerBusiness }])
  expect(await db.within({ business: sellerBusiness! }, "registry", (tx) => tx.query("select * from registry.staff"))).toEqual([])
  const someone = randomUUID()
  await db.within({ business: sellerBusiness! }, "sales", async (tx) => { await rights.give(someone, seat, { owner: true }, "sellers", tx); expect(await rights.may(someone, "seller.see", seat, tx)).toBe(true); throw new Error("undo") }).catch(() => {})
  expect(await has(someone, seat)).toEqual([])
})

it("does the same by its addresses, for the person whom the dashboard names", async () => {
  const boss = await person(seat), friend = await person(), stranger = await person(rival)
  const ask = async (who: string, what: string, body: object) => { const a = await fetch(`${on.address}/registry/${what}`, { method: "POST", headers: { authorization: `Bearer ${BACKEND_KEY}`, "x-person": who, "content-type": "application/json" }, body: JSON.stringify(body) }), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
  expect((await ask(boss, "people/give", { at: seat, person: friend, holds: { rights: ["offers.see"], lastDay: "2099-12-31" } })).body).toMatchObject({ person: friend, rights: ["offers.see"], lastDay: "2099-12-31", givenBy: boss })
  expect((await ask(friend, "mine", { name: "Kofi" })).body).toMatchObject({ platform: false, held: [{ ...seat, rights: ["offers.see"], name: "Kofi", names: { business: "Seller", store: "Market", place: "seller" } }] })
  expect((await ask(boss, "people", { at: seat })).body.people.map((x: { person: string }) => x.person)).toEqual(expect.arrayContaining([boss, friend]))
  // Whoever may only look at offers doesn't see who else works there, and a stranger not even that there is such a place.
  expect((await ask(friend, "people", { at: seat })).status).toBe(403); expect((await ask(stranger, "people", { at: seat })).status).toBe(404)
  // Nobody can say in the body who they are, or give a right that there isn't.
  for (const wrong of [{ by: boss }, { person: "Ama" }, { holds: { rights: ["everything"] } }, { holds: { owner: true, rights: ["offers.see"] } }, { at: { ...seat, ...market } }]) expect((await ask(boss, "people/give", { at: seat, person: friend, holds: { owner: true }, ...wrong })).status, JSON.stringify(wrong)).toBe(400)
  expect((await ask(boss, "people/take", { at: seat, person: friend })).status).toBe(204); expect((await ask(friend, "mine", { name: "Kofi" })).body).toEqual({ platform: false, held: [] })
  expect((await ask(boss, "staff", { person: boss, rights: ["seller.see"] })).status).toBe(404); expect((await ask(owner, "staff", { person: friend, rights: ["seller.see"] })).status).toBe(204); expect((await ask(friend, "mine", { name: "Kofi" })).body.platform).toBe(true)
})
