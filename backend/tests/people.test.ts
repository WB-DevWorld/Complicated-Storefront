// The pages about people: a link that invites, who may write one, and what each page shows.
import { randomUUID } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { type BusinessId, Database, newBusinessId, type StoreId } from "../src/platform/index.js"
import { ALL_RIGHTS, type At, type Holds, People, Registry, RIGHTS, Rights } from "../src/registry/index.js"
import { startBackend } from "./start.js"

const by = "test", platform = { id: randomUUID(), name: "Platform" }, refused = (status: number) => ({ status }), someone = (name: string) => ({ id: randomUUID(), name })
let on: Awaited<ReturnType<typeof startBackend>>, db: Database, registry: Registry, rights: Rights, people: People, business: At & { business: string }, store: At & { store: string }, seat: At & { place: string }
const boss = someone("Ama Boss"), seller = someone("Kofi Pots")
const invite = async (who: typeof boss, at: At, holds: Holds) => (await people.invite(who, at, holds, "Friend")).token
const gone = expect.stringContaining("doesn't work any more")

beforeAll(async () => {
  process.env.OWNER_PERSON_ID = platform.id
  on = await startBackend(); db = on.app.get(Database); registry = on.app.get(Registry); rights = on.app.get(Rights); people = on.app.get(People)
  const h = await registry.makeBusiness({ name: "Host", country: "GH", by }), s = await registry.makeBusiness({ name: "Pots", country: "GH", by }), m = await registry.makeStore({ business: h.id, key: "market", name: "Market", kind: "marketplace", by })
  business = { business: h.id }; store = { store: m.id }; seat = { place: (await registry.makePlace({ store: m.id, business: s.id, name: "Kofi's Pots", handle: "pots", by })).id }
  await rights.give(boss.id, business, { owner: true }, by); await rights.give(seller.id, seat, { owner: true }, by)
})
afterAll(async () => { delete process.env.OWNER_PERSON_ID; await on.stop() })

it("invites somebody once, for exactly what the link says, and knows them by name afterwards", async () => {
  const helper = someone("Esi Helper"), token = await invite(seller, seat, { rights: ["offers.see", "offers.edit"], lastDay: "2099-12-31" })
  expect(await people.look(token)).toEqual({ names: { business: "Pots", store: "Market", place: "Kofi's Pots" }, by: "Kofi Pots", owner: false, rights: ["offers.edit", "offers.see"], lastDay: "2099-12-31" })
  // The database can't give the link back.
  expect(JSON.stringify(await db.as("registry", (tx) => tx.query("select * from registry.invitations")))).not.toContain(token)
  expect(await Promise.allSettled([people.accept(helper, token), people.accept(someone("Too late"), token)]).then((x) => x.map((r) => r.status).sort())).toEqual(["fulfilled", "rejected"])
  const team = await people.team(seller, seat), came = team.people.find((p) => p.person !== seller.id)!
  expect(came).toMatchObject({ rights: ["offers.edit", "offers.see"], lastDay: "2099-12-31", givenBy: seller.id }); expect(["Esi Helper", "Too late"]).toContain(came.name); expect(team.invitations).toEqual([])
  await expect(people.look(token)).rejects.toMatchObject({ words: gone })
})

it("leaves a link worth nothing once whoever wrote it may no longer give it, or withdrew it, or its time is over", async () => {
  const chief = someone("Chief"); await rights.give(chief.id, seat, { rights: ["seller.people", "offers.see"] }, seller.id)
  for (const holds of [{ owner: true }, { rights: ["offers.edit"] }] as Holds[]) await expect(invite(chief, seat, holds)).rejects.toMatchObject(refused(403))
  const first = await invite(chief, seat, { rights: ["offers.see"] }), second = await invite(seller, seat, { rights: ["offers.see"] }), third = await invite(seller, seat, { rights: ["offers.see"] }), last = await invite(seller, seat, { rights: ["offers.see"], lastDay: "2020-01-01" })
  await rights.give(chief.id, seat, { rights: ["offers.see"] }, seller.id)
  await people.withdraw(seller, seat, (await people.team(seller, seat)).invitations.find((i) => i.byName === "Kofi Pots" && !i.lastDay)!.id)
  const works = async (t: string) => people.look(t).then(() => true, () => false); expect([await works(first), await works(second), await works(third), await works(last)]).toEqual([false, true, false, false])
  await db.as("registry", (tx) => tx.query("update registry.invitations set expires_at = now() where used_at is null")); await expect(people.accept(someone("Late"), second)).rejects.toMatchObject({ words: gone })
  // A month later the next invitation clears the old ones away, with the names and notes in them.
  await db.as("registry", (tx) => tx.query("update registry.invitations set expires_at = now() - interval '31 days'")); await invite(seller, seat, { rights: ["offers.see"] }); expect(await db.as("registry", (tx) => tx.query("select count(*)::int n from registry.invitations"))).toEqual([{ n: 1 }]); await people.withdraw(seller, seat, (await people.team(seller, seat)).invitations[0]!.id)
  for (const wrong of ["", "x", "x".repeat(43)]) await expect(people.look(wrong)).rejects.toMatchObject({ words: gone })
})

it("never lets a link take away what somebody has", async () => {
  const token = await invite(seller, seat, { rights: ["offers.see"] })
  await expect(people.accept(seller, token)).rejects.toMatchObject(refused(409)); expect((await people.team(seller, seat)).people[0]).toMatchObject({ person: seller.id, owner: true }); expect(await people.look(token)).toBeTruthy()
})

it("shows on each page what whoever asks may give there, and nothing to a stranger", async () => {
  expect(await people.team(boss, business)).toMatchObject({ names: { business: "Host", store: null, place: null }, stopped: false, give: { owner: true, rights: [...ALL_RIGHTS] }, above: [], inside: [{ id: store.store, name: "Market", in: null }] })
  expect(await people.team(boss, store)).toMatchObject({ names: { business: "Host", store: "Market" }, people: [], above: [{ person: boss.id }], inside: [] })
  expect((await people.team(seller, seat)).give).toEqual({ owner: true, rights: ALL_RIGHTS.filter((r) => RIGHTS[r] === "place") })
  // A store's owner doesn't see who works for a seller there, nor the seller who works in the store.
  for (const [who, at] of [[boss, seat], [seller, store], [seller, business], [someone("Nobody"), store]] as const) for (const ask of [() => people.team(who, at), () => people.withdraw(who, at, 1), () => people.invite(who, at, { rights: ["offers.see"] }, null)]) await expect(ask()).rejects.toMatchObject(refused(404))
  const clerk = someone("Clerk"); await rights.give(clerk.id, store, { rights: ["sellers.see"] }, boss.id); await expect(people.team(clerk, store)).rejects.toMatchObject(refused(403))
})

it("says what a page about a store or a place begins with, to somebody who works there and nobody else", async () => {
  const packer = someone("Packer"); await rights.give(packer.id, seat, { rights: ["orders.see", "orders.send"] }, seller.id, undefined, "Esi Packer")
  expect(await people.here(packer, seat)).toEqual({ names: { business: "Pots", store: "Market", place: "Kofi's Pots" }, stopped: false, may: ["orders.see", "orders.send"], places: [] })
  expect(await people.here(boss, store)).toMatchObject({ may: [...ALL_RIGHTS], places: expect.arrayContaining([{ id: seat.place, name: "Kofi's Pots" }]) }); expect((await people.here(seller, seat)).may).toEqual(ALL_RIGHTS.filter((r) => RIGHTS[r] === "place")); expect((await people.here(platform, seat)).may).toEqual(ALL_RIGHTS.filter((r) => RIGHTS[r] === "place"))
  for (const [who, at] of [[boss, seat], [seller, store], [packer, business], [someone("Nobody"), store]] as const) await expect(people.here(who, at)).rejects.toMatchObject(refused(404))
  // What a history calls them. Where nobody told a name, the dashboard looks for it by the number.
  const nobody = randomUUID()
  expect([await rights.called(packer.id), await rights.called(platform.id), await rights.called(nobody), await rights.called("sellers")]).toEqual(["Esi Packer", platform.id, nobody, "sellers"])
  await rights.take(packer.id, seat, seller.id)
})

it("lists every business only to the platform's own people", async () => {
  expect(await people.businesses(platform, "", 1)).toMatchObject({ businesses: [{ name: "Host", owners: 1, stores: [{ id: store.store, name: "Market" }] }, { name: "Pots", owners: 0, stores: [] }], more: false })
  expect((await people.businesses(platform, "mark", 1)).businesses.map((b) => b.name)).toEqual(["Host"]); expect((await people.businesses(platform, "%", 1)).businesses).toEqual([]); expect((await people.businesses(platform, "", 2)).businesses).toEqual([])
  await expect(people.businesses(boss, "", 1)).rejects.toMatchObject(refused(404))
  // Somebody of the platform gives a business its first owner.
  const first = someone("First"); await people.accept(first, await invite(platform, business, { owner: true })); expect(await rights.may(first.id, "store.people", store)).toBe(true)
})

it("still shows the people of a business that was stopped, and lets nobody there change them", async () => {
  await registry.changeBusiness(business.business as never, { status: "suspended", by })
  expect(await people.team(boss, business)).toMatchObject({ stopped: true, give: { owner: false, rights: [] } }); await expect(invite(boss, business, { owner: true })).rejects.toMatchObject(refused(403))
  await registry.changeBusiness(business.business as never, { status: "active", by })
})

it("lets only the platform's owner say which companies are their own", async () => {
  const id = business.business as BusinessId, { key: shop } = (await registry.store(store.store as StoreId))!, clerk = someone("Platform clerk"), among = () => registry.oursAmong([shop, "nobodys"])
  await rights.staff(clerk.id, ["sellers.see"], platform.id)
  expect(await among()).toEqual([]); for (const who of [boss, seller, clerk]) await expect(people.setOurs(who, id, true)).rejects.toMatchObject(refused(404))
  expect((await people.team(boss, business)).ours).toBeNull(); expect((await people.team(platform, business)).ours).toBe(false); expect((await people.team(platform, store)).ours).toBeNull()
  await people.setOurs(platform, id, true); await people.setOurs(platform, id, true); expect(await among()).toEqual([shop]); expect((await people.team(platform, business)).ours).toBe(true); expect((await people.team(boss, business)).ours).toBeNull()
  // A change of the name by the brand's own staff leaves it alone.
  await registry.changeBusiness(id, { legalName: "Another Name Ltd", by: boss.id }); expect(await among()).toEqual([shop])
  await people.setOurs(platform, id, false); expect(await among()).toEqual([]); await expect(people.setOurs(platform, newBusinessId(), true)).rejects.toMatchObject(refused(404)); await rights.staff(clerk.id, [], platform.id)
})
