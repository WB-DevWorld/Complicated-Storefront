import { randomBytes, randomUUID } from "node:crypto"
import { expect } from "vitest"
import { Database, Events, type Whom } from "../src/platform/index.js"
import { Ledger, orderPaid, Payouts } from "../src/ledger/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { rulesShape } from "../src/ledger/shares.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

/** Stands in what the shop "south" has written, so that an answer to anybody else that has it is a leak. */
export const SECRET = "Southern secret"
export const same = () => randomBytes(32).toString("base64url")

/** Areas whose rows belong to a seller, also in somebody else's store, and the test that tries every one of their tables. */
export const BY_SELLER = new Map([["catalogue", "tests/catalogue.test.ts"], ["ledger", "tests/ledger.test.ts"]])

/**
 * The back end with two shops of two businesses, "north" and "south", and rows of both in every table that has a wall:
 * tests/walls.test.ts fails for a new table until its rows are made here too.
 */
export async function twoShops() {
  const on = await startBackend(), db = on.app.get(Database), registry = on.app.get(Registry), by = "test", day = new Date().toISOString().slice(0, 10), person = { id: 7, name: "Efua Helper" }
  const post = async (what: string, body: object, key = BACKEND_KEY, as?: string) => { const a = await fetch(`${on.address}/${what}`, { method: "POST", headers: { ...(as ? { "x-person": as } : {}), authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, text: await a.text() } }
  const ask = async (what: string, body: object) => { const a = await post(what, body); if (a.status > 299) throw new Error(`${what} ${a.status} ${a.text}`); return a.text ? JSON.parse(a.text) : null }
  const work = async () => { const events = on.app.get(Events); while (await events.runOne()); }
  const made = {} as Record<"north" | "south", { ref: string; entry: string; code: string; want: number; message: number; place: string; offer: string; seller: string; payout: string; correction: string }>
  for (const shop of ["north", "south"] as const) {
    const words = shop === "south" ? SECRET : "Hello", code = shop === "south" ? "SECRET22" : "AMA222", entry = randomUUID()
    await ask("measuring/add", { batch: randomUUID(), totals: [{ shop, day, country: "gh", steps: { visit: 3 }, sources: {}, emptyFor: { [words.toLowerCase()]: 5 }, sold: { [`${shop}_product`]: 4 }, reads: { [`articles/${words.toLowerCase().replace(" ", "-")}`]: 2 } }] })
    await ask("partners/make", { shop, person, name: words, code })
    const { ref } = (await ask("service/ask", { do: "new", shop, same: same(), kind: "question", topic: "other", name: words, email: "kofi@example.com", words, lang: "en", country: "gh" })).talk
    await ask("service/wants/write-down", { shop, person, country: "gh", body: { title: words, name: words, phone: "+233200000000", channel: "phone", quantity: 2 } })
    const [seen] = await db.as("service", (tx) => tx.query<{ id: number }>("select max(m.id)::int id from service.request_messages m join service.requests r on r.id = m.request_id where r.ref = $1", [ref]))
    await ask("service/requests/act", { shop, ref, person, body: { do: "answer", words, seen: seen!.id } })
    await ask("marketing/spending/write", { id: entry, channel: `sc_${shop}`, source: "facebook", medium: null, name: words.toLowerCase().replace(" ", "_"), firstDay: day, lastDay: day, currency: "GHS", amount: 500, by: "7" })
    on.medusa.orders.set(shop, orderOf(shop, { sales_channel_id: `sc_${shop}`, metadata: { storefront: "north", referral_code: code, referral_at: "2026-12-19T08:00:00.000Z" } })); await on.notice("order.placed", shop)
    // What the worker writes: a line for ERPNext and an email.
    await db.as("service", async (tx) => {
      await tx.query("insert into service.want_lines (shop, ref, asked, quantity, customers) values ($1, $2, $3, 1, 1)", [shop, `ref-${shop}`, words])
      await tx.query("select messages.add_mail($1, $2, 'a@example.com', 's', $3)", [`k|${shop}`, shop, words])
      const [row] = await tx.query<{ want: number; message: number }>("select (select id from service.wants where shop = $1) want, (select max(m.id) from service.request_messages m where m.shop = $1 and m.\"from\" = 'staff') message", [shop])
      made[shop] = { ref, entry, code, want: Number(row!.want), message: Number(row!.message), place: "", offer: "", seller: "", payout: randomUUID(), correction: randomUUID() }
    })
  }
  await work()
  const whom = {} as Record<"north" | "south", Required<Pick<Whom, "business" | "store">>>
  for (const shop of ["north", "south"] as const) {
    const store = (await registry.storeByKey(shop))!, mine = await registry.makeBusiness({ name: shop, country: "GH", by })
    whom[shop] = { business: mine.id, store: store.id }
    // Both were the platform's own until now.
    await registry.giveStore(store.id, mine.id, by); await registry.name(store.id, { system: "medusa", kind: "sales_channel", theirs: `sc_${shop}` }, by)
  }
  // Each business sells one thing in its own store, and has asked for a look.
  for (const shop of ["north", "south"] as const) {
    const place = (await registry.store(whom[shop].store))!.own, seller = { id: "prs_1", name: "Esi Seller" }
    const { offer } = await ask("catalogue/make", { place, person: seller, currency: "GHS", language: "en", what: { name: shop === "south" ? SECRET : "Hello", description: "A thing", pictures: ["a".repeat(64)], versions: [{ price: "1", stock: "1" }] } })
    await ask("catalogue/move", { place, person: seller, offer, revision: 1, to: "ask" }); Object.assign(made[shop], { place, offer })
  }
  // One owner of each business, and a helper of each.
  const owners = { north: randomUUID(), south: randomUUID() }, helpers = { north: randomUUID(), south: randomUUID() }, rights = on.app.get(Rights)
  for (const shop of ["north", "south"] as const) { await rights.give(owners[shop], { business: whom[shop].business }, { owner: true }, by); await rights.give(helpers[shop], { store: whom[shop].store }, { rights: ["sellers.see"] }, owners[shop]) }
  // A seller of a third business in each, with money that is set aside for a payout, and a correction.
  const ledger = on.app.get(Ledger), payouts = on.app.get(Payouts), events = on.app.get(Events)
  for (const shop of ["north", "south"] as const) {
    const { business, store } = whom[shop], { payout, correction } = made[shop], words = shop === "south" ? SECRET : "Hello", seller = await registry.makeBusiness({ name: words, country: "GH", by })
    await registry.changeStore(store, { kind: "marketplace", by }); const place = await registry.makePlace({ store, business: seller.id, name: words, handle: "seller", by }); made[shop].seller = place.id
    await ledger.setRules(store, rulesShape.parse({ way: "later", freeWhen: "paid" }), by)
    const terms = { firstDay: "2026-01-01", commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 0 }
    const division = await ledger.divide({ store, business, currency: "GHS", test: true, account: null, parts: [{ part: `part-${shop}`, place: place.id, business: seller.id, goods: 1000, delivery: 0, tax: 0, terms, fee: null, account: null }] })
    await db.as("ledger", (tx) => events.say(tx, orderPaid, { order: `paid-${shop}`, reference: `core-${shop}`, paidAt: new Date().toISOString(), division })); await work()
    await payouts.propose("platform", by, { id: payout, place: place.id, currency: "GHS" }); await payouts.correct("platform", by, { id: correction, place: place.id, currency: "GHS", amount: 5, why: words })
  }
  await work(); expect(made.south.want).toBeGreaterThan(0)
  return { on, db, registry, whom, owners, helpers, made, post, ask, work, day, person, by }
}
