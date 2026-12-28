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
  expect((await mine("look", "ama", {})).status).toBe(400); expect((await ask("mine/look", { token })).body).toEqual({ store: "market", name: "The market", by: "Efua Staff" })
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
  expect(seen).toMatchObject({ owner: true, seller: { state: "active", reason: null }, limits: { isNew: true, offers: 50, orders: 20 } })
  // The seller reads what the store decided, and not which person of the staff it was.
  expect(seen.steps.map((s: { side: string; what: string; who: string | null }) => [s.side, s.what, s.who !== null])).toEqual([["store", "approve", false], ["seller", "send", true], ["store", "return", false], ["seller", "send", true], ["seller", "agreed", true], ["seller", "began", true]])
  expect(JSON.stringify(seen)).not.toContain("Efua"); expect(JSON.stringify((await store("one", { id }, null)).body)).toContain("Efua")
})

it("answers nobody about a seller or a store that isn't theirs", async () => {
  await open("other"); const id = await seller("esi"), theirs = await seller("yaw", "other"), n = (await store("invite", {}, staff, "other")).body
  const invitation = (await store("list", {}, null, "other")).body.invitations[0].id; expect(n.token).toHaveLength(43)
  for (const [what, body] of [["one", {}], ["save", { details: { phone: "1" } }], ["agree", { terms: 1 }], ["send", { offer }], ["act", { do: "pause" }]] as const) expect(await mine(what, "esi", { id: theirs, ...body }), what).toEqual({ status: 404, body: { error: "There is no such seller here." } })
  for (const [what, body] of [["one", { id: theirs }], ["decide", { id: theirs, person: staff, do: "suspend", reason: "x" }], ["limits", { id: theirs, person: staff, limits: "lifted" }], ["withdraw", { invitation, person: staff }]] as const) for (const person of [null]) expect((await store(what, body, person)).status, what).toBe(404)
  expect(await stateOf(theirs, "other")).toBe("active"); expect((await mine("list", "esi")).body.sellers.map((s: { id: string }) => s.id)).toEqual([id]); expect(JSON.stringify((await store("list", {}, null)).body)).not.toContain(theirs)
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
  const rights = on.app.get(Rights), here = (await placeOf(id)).id; await rights.give(pid("brother"), { place: here }, { rights: ["offers.edit"] }, pid("akua"))
  expect((await act("leave")).status).toBe(200); expect((await mine("save", "akua", { id, details: { phone: "1" } })).status).toBe(409); expect(await stateOf(id)).toBe("closed")
  // Who comes back is the same business in the same place, on the terms of that day.
  const was = await placeOf(id); expect(was.status).toBe("closed"); await store("settings", { commission: 1000 })
  const next = await come("akua"); await mine("save", "akua", { id: next, details }); await agree("akua", next); expect((await mine("send", "akua", { id: next, offer: { ...offer, commission: 1000 } })).status).toBe(200); expect((await store("decide", { id: next, do: "approve" })).status).toBe(200); await store("settings", { commission: 1250 })
  expect(await placeOf(next)).toMatchObject({ id: was.id, business: was.business, status: "active" }); expect((await registry.termsOf(was.id))!.commission).toBe(1000); expect(await stateOf(id)).toBe("closed")
  // An approval gives the applicant the place, and takes nothing from the others.
  expect((await rights.people({ place: was.id })).map((p) => [p.person, p.owner])).toEqual([[pid("akua"), true], [pid("brother"), false]])
  // In another store it is the same business too, with a place of its own there.
  const there = await placeOf(await seller("akua", "other")); expect(there.business).toBe(was.business); expect(there.id).not.toBe(was.id)
})

it("lets everybody in a seller's place do what the registry says, and nothing more", async () => {
  const id = await seller("adwoa"), rights = on.app.get(Rights), { id: place, business } = await placeOf(id), as = (what: string, who: string, body: object = {}) => mine(what, who, { id, ...body }), status = async (what: string, who: string, body: object = {}) => (await as(what, who, body)).status
  // Somebody invited on the page for people, which is the registry's.
  await rights.give(pid("kwame"), { place }, { rights: ["seller.see", "seller.profile"] }, pid("adwoa"))
  expect((await as("one", "kwame")).body).toMatchObject({ owner: false, may: ["seller.see", "seller.profile"], seller: { phone: details.phone } }); expect((await mine("list", "kwame")).body.sellers.map((s: { id: string }) => s.id)).toEqual([id])
  expect(await status("save", "kwame", { details: { phone: "+233200000008" } })).toBe(200); expect(await status("act", "kwame", { do: "leave" })).toBe(403)
  // To agree for the business is an owner's.
  expect(await status("agree", "kwame", { terms: 1 })).toBe(403)
  // Whoever only sees to the offers reads whose place it is, and nothing about the business.
  await rights.give(pid("kwame"), { place }, { rights: ["offers.edit"] }, pid("adwoa")); const seen = (await as("one", "kwame")).body
  expect(seen).toMatchObject({ may: ["offers.edit"], terms: null, agreed: [], steps: [], seller: { name: "Ama Pots", place, state: "active", phone: null, commission: null } }); expect(JSON.stringify(seen)).not.toMatch(/Clay Road|example\.test|Ama Pots Ltd/); expect(await status("save", "kwame", { details: { phone: "1" } })).toBe(403)
  await rights.take(pid("kwame"), { place }, pid("adwoa")); expect(await status("one", "kwame")).toBe(404); expect((await mine("list", "kwame")).body.sellers).toEqual([])
  // Somebody of the whole business reaches its place, and somebody of the store it is in doesn't.
  await rights.give(pid("mansa"), { business }, { owner: true }, "test"); expect((await as("one", "mansa")).body.owner).toBe(true); expect((await mine("list", "mansa")).body.sellers).toHaveLength(1)
  await rights.give(pid("host"), { store: (await registry.storeByKey("market"))!.id }, { owner: true }, "test"); expect(await status("one", "host")).toBe(404)
  // The store reads who works there.
  expect((await store("one", { id }, null)).body.people).toEqual([{ person: pid("adwoa"), name: "Person adwoa", owner: true }])
  // What was checked stays, and the rest can change.
  expect(await status("save", "adwoa", { details: { name: "Other" } })).toBe(409); expect(await status("save", "adwoa", { details: { phone: "" } })).toBe(400); expect(await status("save", "adwoa", { details: { phone: "+233200000009" } })).toBe(200)
  // The one who applied is no more than the others: once removed, everything here is gone, and applying again with the same facts makes another business.
  await rights.take(pid("adwoa"), { place }, pid("mansa")); expect(await status("one", "adwoa")).toBe(404); expect((await mine("list", "adwoa")).body.sellers).toEqual([])
  const again = await placeOf(await seller("adwoa")); expect(again.business).not.toBe(business); expect(again.id).not.toBe(place); expect(await rights.may(pid("adwoa"), "seller.see", { place })).toBe(false)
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

it("lets nobody of the staff decide in favour of a seller that is their own or that they work for", async () => {
  const id = await apply("twice"), own = { id: 9, name: "Twice", account: pid("twice"), platform: false }, refused = (a: { status: number; body: { error: string } }) => { expect(a.status, JSON.stringify(a.body)).toBe(403); expect(a.body.error).toContain("Somebody else has to decide") }
  // Also not as somebody of the platform.
  for (const person of [own, { ...own, platform: true }]) refused(await store("decide", { id, do: "approve" }, person))
  expect(await stateOf(id)).toBe("waiting"); expect((await store("decide", { id, do: "approve" })).status).toBe(200)
  for (const limits of ["lifted", "kept"]) refused(await store("limits", { id, limits }, own))
  expect((await mine("one", "twice", { id })).body.limits).toMatchObject({ isNew: true, offers: expect.any(Number) })
  await store("decide", { id, do: "suspend", reason: "x" }); refused(await store("decide", { id, do: "resume" }, own)); expect(await stateOf(id)).toBe("suspended"); await store("decide", { id, do: "resume" })
  // The same for whoever has only a small right there. They can still suspend: otherwise a seller could keep staff from it by giving them one.
  const place = await placeOf(id), helper = { id: 10, name: "Helper", account: pid("helper"), platform: false }
  await on.app.get(Rights).give(helper.account, { place: place.id }, { rights: ["seller.see"] }, "test"); refused(await store("limits", { id, limits: "lifted" }, helper))
  expect((await store("decide", { id, do: "suspend", reason: "x" }, helper)).status).toBe(200); refused(await store("decide", { id, do: "resume" }, helper))
  // The business comes back with a new application. Only the approval finds out that it is the one the helper works for, and undoes itself.
  await store("decide", { id, do: "close", reason: "x" }); await on.app.get(Rights).give(helper.account, { place: place.id }, { rights: ["seller.see"] }, "test")
  const again = await apply("twice"); refused(await store("decide", { id: again, do: "approve" }, helper)); expect(await stateOf(again)).toBe("waiting"); expect(await registry.place(place.id)).toMatchObject({ status: "closed" })
  expect((await store("decide", { id: again, do: "approve" })).status).toBe(200)
  // The platform can make a place without an application. The registry says whose it is.
  const { store: market } = place, made = await registry.makeBusiness({ name: "By hand", country: "GH", by: "test" }), byHand = await registry.makePlace({ store: market, business: made.id, name: "By hand", handle: "by-hand", by: "test" })
  await on.app.get(Rights).give(helper.account, { place: byHand.id }, { rights: ["seller.see"] }, "test")
  const judges = (person: typeof own) => sellers.at("market", (tx) => sellers.apart(tx, person, { place: byHand.id })); await expect(judges(helper)).rejects.toThrow("Refused"); await judges(own)
  // Refused, and sent back by themselves.
  const no = await apply("twice-more"), self = { ...own, account: pid("twice-more") }; await store("decide", { id: no, do: "refuse", reason: "x" }); refused(await store("decide", { id: no, do: "return", reason: "x" }, self))
})

it("knows no sellers in a store of one business, and says which stores are marketplaces", async () => {
  expect((await ask("store/which", { shops: ["market", "alone", "nowhere"] })).body).toEqual({ shops: ["market"] })
  for (const [what, body] of [["list", {}], ["settings", { open: true, person: boss }], ["invite", { person: staff }]] as const) expect((await store(what, body, null, "alone")).status, what).toBe(409)
  expect((await store("list", {}, null, "nowhere")).status).toBe(404)
})

it("keeps every table behind the store's wall, also when the code forgets to ask", async () => {
  const at = async (key: string) => { const s = (await registry.storeByKey(key))!; return { business: s.business, store: s.id } }, market = await at("market"), other = await at("other")
  // Disputes and ratings have the same in disputes.test.ts, and pictures in walls.test.ts.
  const tables = (await db.pool.query<{ t: string }>("select 'sellers.' || relname t from pg_class where relnamespace = 'sellers'::regnamespace and relkind = 'r' and relname not in ('disputes', 'dispute_steps', 'dispute_letters', 'dispute_pictures', 'ratings')")).rows.map((x) => x.t); expect(tables.length).toBeGreaterThan(6)
  for (const t of tables) {
    const seen = await db.within(market, "sellers", (tx) => tx.query<{ store: string }>(`select store from ${t}`)); expect(seen.length, t).toBeGreaterThan(0); expect(seen.every((x) => x.store === market.store), t).toBe(true)
  }
  const [theirs] = (await db.pool.query("select id from sellers.applications where store = $1", [other.store])).rows
  expect(await db.within(market, "sellers", (tx) => tx.query("update sellers.applications set reason = 'x' where id = $1 returning id", [theirs.id]))).toEqual([])
  await expect(db.within(market, "sellers", (tx) => tx.query("insert into sellers.applications (id, store, business, number) values ('app_x', $1, $2, 99)", [other.store, other.business]))).rejects.toThrow(/row-level security/)
  // What somebody agreed to can't be written differently afterwards, by nobody of this area.
  for (const t of ["terms", "agreed", "steps"]) await expect(db.within(market, "sellers", (tx) => tx.query(`delete from sellers.${t}`)), t).rejects.toThrow(/permission denied/)
})
