// Sellers of a marketplace: joining by invitation, the check, the terms, stopping, and nobody reaching what isn't theirs.
import { createHash } from "node:crypto"
import { afterAll, beforeAll, expect, it } from "vitest"
import { Database, newPlaceId, type PlaceId } from "../src/platform/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { Sellers } from "../src/sellers/index.js"
import { BACKEND_KEY, startBackend } from "./start.js"

let on: Awaited<ReturnType<typeof startBackend>>, db: Database, sellers: Sellers, registry: Registry
beforeAll(async () => {
  on = await startBackend(); db = on.app.get(Database); sellers = on.app.get(Sellers); registry = on.app.get(Registry)
  for (const key of ["market", "other", "terms", "alone"]) {
    const host = await registry.makeBusiness({ name: `Host of ${key}`, country: "GH", by: "test" }), store = await registry.makeStore({ business: host.id, key, name: `The ${key}`, kind: key === "alone" ? "single" : "marketplace", by: "test" })
    await registry.changeStore(store.id, { status: "open", by: "test" })
  }
})
afterAll(() => on.stop())
/** What the registry holds about the place of an application: only that counts for customers and money. */
const placeOf = async (id: string) => { const [a] = (await db.pool.query<{ place: PlaceId }>("select place from sellers.applications where id = $1", [id])).rows; return (await registry.place(a!.place))! }
const day = (after: number) => new Date(Date.now() + after * 86_400_000).toISOString().slice(0, 10)

const post = (what: string, body: object, key = BACKEND_KEY) => fetch(`${on.address}/sellers/${what}`, { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) })
const ask = async (what: string, body: object) => { const a = await post(what, body), text = await a.text(); return { status: a.status, body: text ? JSON.parse(text) : null } }
const staff = { id: 7, name: "Efua Staff", account: "acc-efua", platform: false }, boss = { id: 1, name: "Platform Boss", account: "acc-boss", platform: true }
const store = (what: string, body: object, person: object | null = staff, shop = "market") => ask(`store/${what}`, { shop, ...(person ? { person } : {}), ...body })
/** A person's number at AccessLobby, always the same for one name. */
const pid = (who: string) => createHash("sha256").update(who).digest("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12}).*/, "$1-$2-$3-$4-$5")
const mine = (what: string, who: string, body: object = {}) => ask(`mine/${what}`, { person: { id: pid(who), name: `Person ${who}` }, ...body })
const details = { name: "Ama Pots", company: "Ama Pots Ltd", country: "GH", address: "1 Clay Road, Accra", contact: "Ama", email: "ama@example.test", phone: "+233200000001", goods: "Clay pots" }, offer = { commission: 1250, payout_days: 7, new_payout_days: 14, new_days: 90 }
const open = async (shop: string) => {
  expect((await store("settings", { open: true, trial: true, commission: 1250 }, boss, shop)).status).toBe(200)
  expect((await store("terms", { words: "DRAFT. Be honest.", lawyer: false }, staff, shop)).status).toBe(200)
}
const come = async (who: string, shop = "market") => { const { body } = await store("invite", { note: who }, staff, shop), a = await mine("accept", who, { token: body.token }); expect(a.status, JSON.stringify([body, a.body])).toBe(200); return a.body.id as string }
const agree = async (who: string, id: string) => { const { terms } = (await mine("one", who, { id })).body; return mine("agree", who, { id, terms: terms.id }) }
/** As far as waiting for the check. */
const apply = async (who: string, shop = "market") => { const id = await come(who, shop); expect((await mine("save", who, { id, details })).status).toBe(200); await agree(who, id); const sent = await mine("send", who, { id, offer }); expect(sent.status, JSON.stringify(sent.body)).toBe(200); return id }
const seller = async (who: string, shop = "market") => { const id = await apply(who, shop), a = await store("decide", { id, do: "approve" }, staff, shop); expect(a.status, JSON.stringify(a.body)).toBe(200); return id }
const stateOf = async (id: string, shop = "market") => (await store("one", { id }, null, shop)).body.seller.state

it("lets nobody in before the platform opened the store, and says what is missing", async () => {
  for (const what of ["store/list", "store/decide", "mine/list", "mine/accept", "history"]) expect((await post(what, {}, "wrong")).status, what).toBe(401)
  expect((await store("invite", {})).body.error).toContain("takes no sellers yet")
  expect((await store("settings", { open: true })).status).toBe(403); expect((await store("settings", { trial: true })).status).toBe(403); expect((await store("settings", { checked_by: "store" })).status).toBe(403)
  expect((await store("settings", { open: true }, boss)).status).toBe(200)
  expect((await store("invite", {})).body.error).toContain("commission")
  for (const commission of [-1, 12.5, 9001]) expect((await store("settings", { commission })).status).toBe(400)
  expect((await store("settings", { commission: 1250 })).status).toBe(200); expect((await store("invite", {})).body.error).toContain("Publish the terms")
  // A text that no lawyer has read is for a trial only, and only the platform calls it one.
  expect((await store("terms", { words: "DRAFT", lawyer: false })).status).toBe(409)
  await open("market"); expect((await store("invite", {})).status).toBe(200)
})

it("takes a seller from the invitation to the first sale's door, one step after the other", async () => {
  const { body: { token } } = await store("invite", { note: "Ama from the market" })
  expect((await mine("look", "ama", {})).status).toBe(400); expect((await ask("mine/look", { token })).body).toEqual({ store: "market", name: "The market", by: "Efua Staff", helper: false, seller: null })
  // Two people with one link, at the same moment.
  const two = await Promise.all(["ama", "kofi"].map((who) => mine("accept", who, { token }))); expect(two.map((a) => a.status).sort()).toEqual([200, 410])
  const at = two.findIndex((a) => a.status === 200), who = ["ama", "kofi"][at]!, id = two[at]!.body.id as string
  expect((await mine("send", who, { id, offer })).body.error).toContain("Still missing: the name customers see")
  for (const wrong of [{ email: "nobody" }, { country: "Ghana" }, { name: "x".repeat(81) }]) expect((await mine("save", who, { id, details: wrong })).status, JSON.stringify(wrong)).toBe(400)
  await mine("save", who, { id, details }); expect((await mine("send", who, { id, offer })).body.error).toContain("agree")
  expect((await store("decide", { id, do: "approve" })).status).toBe(409)
  await agree(who, id)
  // The page showed other figures than those of today.
  await store("settings", { commission: 1500 }); expect((await mine("send", who, { id, offer })).body.error).toContain("changed what it offers"); await store("settings", { commission: 1250 })
  expect((await mine("send", who, { id, offer })).status).toBe(200); expect((await mine("save", who, { id, details: { name: "Other" } })).status).toBe(409)
  expect((await store("list", {}, null)).body.sellers[0]).toMatchObject({ id, state: "waiting", name: "Ama Pots" })

  expect((await store("decide", { id, do: "return" })).body.error).toBe("Say why. The seller reads it.")
  await store("decide", { id, do: "return", reason: "Please add your shop's address" }); expect((await mine("one", who, { id })).body.seller).toMatchObject({ state: "filling", reason: "Please add your shop's address" })
  await mine("send", who, { id, offer })
  const both = await Promise.all([1, 2].map(() => store("decide", { id, do: "approve" }))); expect(both.map((a) => a.status).sort()).toEqual([200, 409])
  const place = await placeOf(id); expect(place).toMatchObject({ name: "Ama Pots", handle: "ama-pots", status: "active", own: false }); expect(await registry.business(place.business)).toMatchObject({ name: "Ama Pots", legalName: "Ama Pots Ltd", country: "GH" })
  // Money waits longer while somebody is new, and the later terms stand there from the start.
  expect(await registry.termsOf(place.id)).toMatchObject({ commission: 1250, payoutDays: 14, firstDay: day(0) }); expect(await registry.termsOf(place.id, day(90))).toMatchObject({ commission: 1250, payoutDays: 7, firstDay: day(90) })
  const seen = (await mine("one", who, { id })).body
  expect(seen).toMatchObject({ role: "owner", seller: { state: "active", reason: null }, limits: { isNew: true, offers: 50, orders: 20 } })
  // The seller reads what the store decided, and not which person of the staff it was.
  expect(seen.steps.map((s: { side: string; what: string; who: string | null }) => [s.side, s.what, s.who !== null])).toEqual([["store", "approve", false], ["seller", "send", true], ["store", "return", false], ["seller", "send", true], ["seller", "agreed", true], ["seller", "began", true]])
  expect(JSON.stringify(seen)).not.toContain("Efua"); expect(JSON.stringify((await store("one", { id }, null)).body)).toContain("Efua")
})

it("answers nobody about a seller or a store that isn't theirs", async () => {
  await open("other"); const id = await seller("esi"), theirs = await seller("yaw", "other"), n = (await store("invite", {}, staff, "other")).body
  const invitation = (await store("list", {}, null, "other")).body.invitations[0].id; expect(n.token).toHaveLength(43)
  const helper = (await mine("invite", "yaw", { id: theirs })).body.token, open1 = (await mine("one", "yaw", { id: theirs })).body.invitations[0].id
  for (const [what, body] of [["one", {}], ["save", { details: { phone: "1" } }], ["agree", { terms: 1 }], ["send", { offer }], ["act", { do: "pause" }], ["invite", {}], ["withdraw", { invitation: open1 }], ["remove", { who: pid("yaw") }]] as const) expect(await mine(what, "esi", { id: theirs, ...body }), what).toEqual({ status: 404, body: { error: "There is no such seller here." } })
  expect((await mine("withdraw", "esi", { id, invitation: open1 })).status).toBe(404); expect((await mine("remove", "esi", { id, who: pid("yaw") })).status).toBe(404)
  for (const [what, body] of [["one", { id: theirs }], ["decide", { id: theirs, person: staff, do: "suspend", reason: "x" }], ["limits", { id: theirs, person: staff, limits: "lifted" }], ["withdraw", { invitation, person: staff }]] as const) for (const person of [null]) expect((await store(what, body, person)).status, what).toBe(404)
  expect(await stateOf(theirs, "other")).toBe("active"); expect((await mine("list", "esi")).body.sellers.map((s: { id: string }) => s.id)).toEqual([id]); expect(JSON.stringify((await store("list", {}, null)).body)).not.toContain(theirs)
  expect((await mine("accept", "yaw", { token: helper })).status).toBe(409)
})

it("lets the platform overrule the store, and never the store the platform", async () => {
  const id = await seller("abena"), act = (what: string, person: object = staff, reason?: string) => store("decide", { id, do: what, ...(reason ? { reason } : {}) }, person)
  expect((await act("suspend")).status).toBe(400); expect((await act("suspend", staff, "Late parcels")).status).toBe(200); expect((await act("suspend", staff, "Again")).status).toBe(409)
  expect((await mine("act", "abena", { id, do: "leave" })).status).toBe(409); expect((await placeOf(id)).status).toBe("suspended"); expect((await act("resume")).status).toBe(200)
  await act("suspend", staff, "Late parcels"); expect((await act("suspend", boss, "Forged goods")).status).toBe(200)
  expect((await act("resume")).status).toBe(403); expect((await act("close", staff, "Bye")).status).toBe(403); expect((await act("resume", boss)).status).toBe(200)
  expect((await placeOf(id)).status).toBe("active")
  expect((await act("close", boss, "Forged goods")).status).toBe(200); for (const again of ["resume", "approve", "return"]) expect((await act(again, boss, "x")).status).toBe(409)
  // A store where the platform checks.
  await store("settings", { checked_by: "platform" }, boss); const next = await apply("kojo"); for (const what of ["approve", "refuse", "return"]) expect((await store("decide", { id: next, do: what, reason: "x" })).status).toBe(403)
  expect((await store("decide", { id: next, do: "refuse", reason: "No papers" }, boss)).status).toBe(200); await store("settings", { checked_by: "store" }, boss)
  expect((await store("decide", { id: next, do: "return", reason: "Try again" })).status).toBe(403); expect((await store("decide", { id: next, do: "return", reason: "Send the papers" }, boss)).status).toBe(200); expect(await stateOf(next)).toBe("filling")
})

it("lets a seller pause, come back and leave for good", async () => {
  const id = await seller("akua"), act = (what: string) => mine("act", "akua", { id, do: what })
  expect((await act("resume")).status).toBe(409); await act("pause"); await store("decide", { id, do: "suspend", reason: "Papers" }); expect((await act("resume")).status).toBe(409)
  // Still paused, as the seller wanted it.
  await store("decide", { id, do: "resume" }); expect(await stateOf(id)).toBe("paused"); expect((await placeOf(id)).status).toBe("paused"); await act("resume"); expect((await placeOf(id)).status).toBe("active")
  expect((await mine("accept", "akua", { token: (await store("invite", {})).body.token })).status).toBe(409)
  const { token } = (await mine("invite", "akua", { id })).body; expect((await mine("accept", "yesterday", { token })).status).toBe(200)
  expect((await act("leave")).status).toBe(200); expect((await mine("save", "akua", { id, details: { phone: "1" } })).status).toBe(409); expect(await stateOf(id)).toBe("closed")
  // Who comes back is the same business in the same place, on the terms of that day.
  const was = await placeOf(id); expect(was.status).toBe("closed"); await store("settings", { commission: 1000 })
  const next = await come("akua"); await mine("save", "akua", { id: next, details }); await agree("akua", next); expect((await mine("send", "akua", { id: next, offer: { ...offer, commission: 1000 } })).status).toBe(200); expect((await store("decide", { id: next, do: "approve" })).status).toBe(200); await store("settings", { commission: 1250 })
  expect(await placeOf(next)).toMatchObject({ id: was.id, business: was.business, status: "active" }); expect((await registry.termsOf(was.id))!.commission).toBe(1000); expect(await stateOf(id)).toBe("closed")
  // Whoever helped in the earlier time has nothing there any more.
  expect((await on.app.get(Rights).people({ place: was.id })).map((p) => [p.person, p.owner])).toEqual([[pid("akua"), true]])
  // In another store it is the same business too, with a place of its own there.
  const there = await placeOf(await seller("akua", "other")); expect(there.business).toBe(was.business); expect(there.id).not.toBe(was.id)
})

it("lets only the owner change things, and helpers help", async () => {
  const id = await seller("adwoa"), token = (await mine("invite", "adwoa", { id, note: "My brother" })).body.token
  expect((await ask("mine/look", { token })).body).toMatchObject({ helper: true, seller: "Ama Pots" })
  expect((await mine("accept", "kwame", { token })).status).toBe(200)
  expect((await mine("one", "kwame", { id })).body).toMatchObject({ role: "helper", invitations: [] })
  for (const [what, body] of [["save", { details: { phone: "1" } }], ["act", { do: "leave" }], ["invite", {}], ["remove", { who: pid("adwoa") }]] as const) expect((await mine(what, "kwame", { id, ...body })).status, what).toBe(403)
  expect((await mine("remove", "adwoa", { id, who: pid("adwoa") })).status).toBe(404)
  // What was checked stays, and the rest can change.
  expect((await mine("save", "adwoa", { id, details: { name: "Other" } })).status).toBe(409); expect((await mine("save", "adwoa", { id, details: { phone: "" } })).status).toBe(400); expect((await mine("save", "adwoa", { id, details: { phone: "+233200000009" } })).status).toBe(200)
  const rights = on.app.get(Rights), { id: place } = await placeOf(id), may = (who: string, right: "offers.edit" | "money.see" | "seller.people" | "sellers.see") => rights.may(pid(who), right, { place })
  expect([await may("kwame", "offers.edit"), await may("kwame", "money.see"), await may("adwoa", "money.see"), await may("adwoa", "seller.people"), await may("adwoa", "sellers.see")]).toEqual([true, false, true, true, false])
  expect((await mine("remove", "kwame", { id, who: pid("kwame") })).status).toBe(200); expect(await may("kwame", "offers.edit")).toBe(false); expect((await mine("one", "kwame", { id })).status).toBe(404)
})

it("suspends whoever doesn't agree to new terms in time, and only until they do", async () => {
  await open("terms"); const id = await seller("efe", "terms"), good = await seller("nii", "terms"), first = (await mine("one", "efe", { id })).body.terms.id
  expect((await store("terms", { words: "Checked words", lawyer: true, days: 3 }, staff, "terms")).status).toBe(400); expect((await store("terms", { words: "Checked words", lawyer: true, days: 14 }, staff, "terms")).body.version).toBe(2)
  await agree("nii", good); await sellers.lapse(); expect(await stateOf(id, "terms")).toBe("active")
  await db.pool.query("update sellers.terms set due_at = now() - interval '1 minute' where store = $1", [(await registry.storeByKey("terms"))!.id]); await sellers.lapse(); await sellers.lapse()
  expect(await stateOf(id, "terms")).toBe("suspended"); expect(await stateOf(good, "terms")).toBe("active"); expect((await placeOf(id)).status).toBe("suspended")
  // Staff can't end what only the seller can, and the old words don't count.
  expect((await store("decide", { id, do: "resume" }, boss, "terms")).status).toBe(409); expect((await mine("agree", "efe", { id, terms: first })).status).toBe(409)
  await agree("efe", id); expect(await stateOf(id, "terms")).toBe("active"); expect((await placeOf(id)).status).toBe("active")
  expect((await mine("one", "efe", { id })).body.agreed.map((a: { version: number }) => a.version)).toEqual([2, 1])
  expect((await store("settings", { trial: false }, boss, "terms")).status).toBe(200); expect((await store("settings", { trial: false }, boss)).status).toBe(409)
})

it("keeps limits for new sellers until the days are over, or somebody lifts them", async () => {
  const id = await seller("maame"), place = (await placeOf(id)).id, limits = () => registry.limitsOf(place), by = (limits: string | null) => store("limits", { id, limits }), shown = async () => (await store("one", { id }, null)).body.limits
  const until = async () => (await db.pool.query("select limits_until from registry.places where id = $1", [place])).rows[0].limits_until, none = { offers: null, orders: null }
  expect(await limits()).toEqual({ offers: 50, orders: 20 }); expect(Math.round(((await until()).getTime() - Date.now()) / 86_400_000)).toBe(90); await by("lifted"); expect(await limits()).toEqual(none); expect((await shown()).isNew).toBe(false)
  await by(null); await store("settings", { new_offers: 5 }); expect(await limits()).toEqual({ offers: 5, orders: 20 }); expect(await shown()).toEqual({ isNew: true, offers: 5, orders: 20 })
  // The days are over, also when nobody writes anything on that day.
  await db.as("sellers", (tx) => tx.query("update sellers.applications set approved_at = now() - interval '91 days' where id = $1", [id])); await store("settings", { new_orders: 9 }); expect(await limits()).toEqual(none); expect((await shown()).isNew).toBe(false)
  await by("kept"); expect(await limits()).toEqual({ offers: 5, orders: 9 }); expect(await until()).toBeNull()
})

it("writes the history without a name of any seller, and keeps no link", async () => {
  const { lines } = (await ask("history", {})).body, all = JSON.stringify(lines)
  expect(all).toContain("Approved seller 1"); expect(all).not.toMatch(/Ama|Pots|Person|example/); expect(lines[0]).toMatchObject({ what: "sellers", staff: 1 })
  const { token } = (await store("invite", {})).body, kept = await db.as("sellers", (tx) => tx.query("select * from sellers.invitations")); expect(JSON.stringify(kept)).not.toContain(token)
  await db.as("sellers", (tx) => tx.query("update sellers.invitations set expires_at = now() - interval '1 minute'")); expect((await mine("accept", "late", { token })).status).toBe(410)
})

it("knows no sellers in a store of one business, and says which stores are marketplaces", async () => {
  expect((await ask("store/which", { shops: ["market", "alone", "nowhere"] })).body).toEqual({ shops: ["market"] })
  for (const [what, body] of [["list", {}], ["settings", { open: true, person: boss }], ["invite", { person: staff }]] as const) expect((await store(what, body, null, "alone")).status, what).toBe(409)
  expect((await store("list", {}, null, "nowhere")).status).toBe(404)
})

it("keeps every table behind the store's wall, also when the code forgets to ask", async () => {
  const at = async (key: string) => { const s = (await registry.storeByKey(key))!; return { business: s.business, store: s.id } }, market = await at("market"), other = await at("other")
  const tables = (await db.pool.query<{ t: string }>("select 'sellers.' || relname t from pg_class where relnamespace = 'sellers'::regnamespace and relkind = 'r'")).rows.map((x) => x.t); expect(tables.length).toBeGreaterThan(7)
  for (const t of tables) {
    const seen = await db.within(market, "sellers", (tx) => tx.query<{ store: string }>(`select store from ${t}`)); expect(seen.length, t).toBeGreaterThan(0); expect(seen.every((x) => x.store === market.store), t).toBe(true)
  }
  const [theirs] = (await db.pool.query("select id from sellers.applications where store = $1", [other.store])).rows
  expect(await db.within(market, "sellers", (tx) => tx.query("update sellers.applications set reason = 'x' where id = $1 returning id", [theirs.id]))).toEqual([])
  await expect(db.within(market, "sellers", (tx) => tx.query("insert into sellers.applications (id, store, business, number) values ('app_x', $1, $2, 99)", [other.store, other.business]))).rejects.toThrow(/row-level security/)
  // What somebody agreed to can't be written differently afterwards, by nobody of this area.
  for (const t of ["terms", "agreed", "steps"]) await expect(db.within(market, "sellers", (tx) => tx.query(`delete from sellers.${t}`)), t).rejects.toThrow(/permission denied/)
})
