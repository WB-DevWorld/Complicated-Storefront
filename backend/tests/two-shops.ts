import { randomBytes, randomUUID } from "node:crypto"
import { expect } from "vitest"
import { Database, Events, newId, type Whom } from "../src/platform/index.js"
import { Plans } from "../src/plans/index.js"
import { Ledger, orderPaid, Payouts } from "../src/ledger/index.js"
import { People, Registry, Rights } from "../src/registry/index.js"
import { rulesShape } from "../src/ledger/shares.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

/** Stands in what the shop "south" has written, so that an answer to anybody else that has it is a leak. */
export const SECRET = "Southern secret"
/** Who sells in each, by the number that AccessLobby would give. */
export const SELLER = { north: "00000000-0000-4000-8000-00000000000a", south: "00000000-0000-4000-8000-00000000000b" }
export const same = () => randomBytes(32).toString("base64url")

/** Areas whose rows belong to a seller and not to a store, and the test that tries every one of their tables. */
export const BY_SELLER = new Map([["catalogue", "tests/catalogue.test.ts"], ["receiving", "tests/walls.test.ts"]])

/**
 * The back end with two shops of two businesses, "north" and "south", and rows of both in every table that has a wall:
 * tests/walls.test.ts fails for a new table until its rows are made here too.
 */
export async function twoShops() {
  const on = await startBackend(), db = on.app.get(Database), registry = on.app.get(Registry), by = "test", day = new Date().toISOString().slice(0, 10), person = { id: 7, name: "Efua Helper" }
  const post = async (what: string, body: object, key = BACKEND_KEY, as?: string) => { const a = await fetch(`${on.address}/${what}`, { method: "POST", headers: { ...(as ? { "x-person": as, "x-person-proven-at": new Date().toISOString() } : {}), authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, text: await a.text() } }
  const ask = async (what: string, body: object) => { const a = await post(what, body); if (a.status > 299) throw new Error(`${what} ${a.status} ${a.text}`); return a.text ? JSON.parse(a.text) : null }
  const work = async () => { const events = on.app.get(Events); while (await events.runOne()); }
  const made = {} as Record<"north" | "south", { ref: string; entry: string; code: string; want: number; message: number; trade: string; seller: string; payout: string; correction: string; part: string; parcel: string; back: string; loose: string; place: string; offer: string; app: string; invitation: number; dispute: string; rating: string; letter: string; picture: string; option: string; trip: string; account: string; charge: string; asked: number }>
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
    await ask("partners/terms", { shop, person, code, from: day, rate: 500, waitingDays: 14 })
    // What staff approve once the waiting days are over, and hand on.
    await db.as("partners", (tx) => tx.query(`with p as (select id from partners.partners where shop = $1), l as (insert into partners.lines (shop, partner, order_id, placed_at, currency, step, decision, base, rate, amount, staff, who) select $1, id, $1, now(), 'GHS', 1, 'counts', 1000, 500, 50, 7, $2 from p returning id),
      h as (insert into partners.handed (shop, partner, currency, amount, reference, staff, who) select $1, id, 'GHS', 50, $2, 7, $2 from p returning id) insert into partners.handed_lines (shop, line, handed) select $1, l.id, h.id from l, h`, [shop, words]))
    // What each has in stock, with a day without.
    await db.as("stock", async (tx) => {
      const channel = `sc_${shop}`
      await tx.query("insert into stock.channels (channel, read_at) values ($1, now())", [channel]); await tx.query("insert into stock.days (channel, day) values ($1, $2)", [channel, day]); await tx.query("insert into stock.out_days (channel, variant, day) values ($1, $2, $3)", [channel, `${shop}_variant`, day])
      await tx.query("insert into stock.variants (channel, product, variant, title, on_sale, made_at, categories, counted, backorder, placed, available, first_day, seen_in_stock) values ($1, $2, $3, $4, true, now(), '{}', true, false, true, 0, $5, false)", [channel, `${shop}_product`, `${shop}_variant`, words, day])
    })
    // What the worker writes: a line for ERPNext and an email.
    await db.as("service", async (tx) => {
      await tx.query("insert into service.want_lines (shop, ref, asked, quantity, customers) values ($1, $2, $3, 1, 1)", [shop, `ref-${shop}`, words])
      await tx.query("select messages.add_mail($1, $2, 'a@example.com', 's', $3)", [`k|${shop}`, shop, words])
      const trade = randomUUID()
      await tx.query("insert into service.trade_requests (shop, request_id, customer, details) values ($1, $2, 'cus_x', $3)", [shop, trade, JSON.stringify({ request_id: trade, business_name: words, email: "a@example.com", medusa_customer_id: "cus_x" })])
      const [row] = await tx.query<{ want: number; message: number }>("select (select id from service.wants where shop = $1) want, (select max(m.id) from service.request_messages m where m.shop = $1 and m.\"from\" = 'staff') message", [shop])
      made[shop] = { trade, seller: "", part: newId("prt"), parcel: newId("pcl"), back: newId("rtn"), option: newId("dlo"), trip: newId("dlv"), loose: `loose-${shop}`, payout: randomUUID(), correction: randomUUID(), ref, entry, code, want: Number(row!.want), message: Number(row!.message), place: "", offer: "", app: "", invitation: 0, dispute: newId("dsp"), rating: newId("rat"), letter: `dispute|${shop}`, picture: newId("pic"), account: newId("rcv"), charge: newId("chg"), asked: 0 }
    })
  }
  // A business that asks to sell in each.
  for (const shop of ["north", "south"] as const) {
    await ask("joining/takes", { shop, person, sell: true, store: true })
    await ask("joining/ask", { do: "keep", shop, request: { request_id: randomUUID(), kind: "sell", business: shop === "south" ? SECRET : "Hello", country: "GH", email: "asks@example.com", sells: shop === "south" ? SECRET : "Hello", lang: "en" } })
    made[shop].asked = (await ask("joining/list", { shop })).requests[0].id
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
  // Sellers in both, as they join: one has applied, and one link is open.
  for (const shop of ["north", "south"] as const) {
    const words = shop === "south" ? SECRET : "Hello", staff = { ...person, account: "acc-efua", platform: true }, seller = { id: SELLER[shop], name: words }
    await registry.changeStore(whom[shop].store as never, { kind: "marketplace", by })
    await ask("sellers/store/settings", { shop, person: staff, open: true, trial: true, commission: 1000 }); await ask("sellers/store/terms", { shop, person: staff, words, lawyer: false })
    const { token } = await ask("sellers/store/invite", { shop, person: staff, note: words }), { id } = await ask("sellers/mine/accept", { person: seller, token })
    await ask("sellers/mine/save", { person: seller, id, details: { name: words, country: "GH", address: words, contact: words, email: "seller@example.com", phone: "1", goods: words } })
    await ask("sellers/mine/agree", { person: seller, id, terms: (await ask("sellers/mine/one", { person: seller, id })).terms.id }); await ask("sellers/mine/send", { person: seller, id, offer: { commission: 1000, payout_days: 7, new_payout_days: 14, new_days: 90 } })
    await ask("sellers/store/invite", { shop, person: staff, note: words }); Object.assign(made[shop], { app: id, invitation: (await ask("sellers/store/list", { shop })).invitations[0].id })
  }
  // One owner of each business, and a helper of each.
  const owners = { north: randomUUID(), south: randomUUID() }, helpers = { north: randomUUID(), south: randomUUID() }, rights = on.app.get(Rights)
  for (const shop of ["north", "south"] as const) { await rights.give(owners[shop], { business: whom[shop].business }, { owner: true }, by); await rights.give(helpers[shop], { store: whom[shop].store }, { rights: ["sellers.see"] }, owners[shop]) }
  const south = { store: whom.south.store }, who = { id: owners.south, name: SECRET }
  await on.app.get(People).invite(who, south, { rights: ["sellers.see"] }, SECRET); const invitation = (await on.app.get(People).team(who, south)).invitations[0]!.id
  // A seller of a third business in each, with money that is set aside for a payout, and a correction.
  const ledger = on.app.get(Ledger), payouts = on.app.get(Payouts), events = on.app.get(Events)
  for (const shop of ["north", "south"] as const) {
    const { business, store } = whom[shop], { payout, correction } = made[shop], words = shop === "south" ? SECRET : "Hello", seller = await registry.makeBusiness({ name: words, country: "GH", by })
    await registry.changeStore(store, { kind: "marketplace", by }); const place = await registry.makePlace({ store, business: seller.id, name: words, handle: "seller", by }); made[shop].seller = place.id
    // An order of that seller: a parcel on its way, a return and a refund that nobody has claimed.
    await db.as("parts", async (tx) => {
      const { part, parcel, back, loose } = made[shop], of = [part, seller.id, business, store, place.id], five = "part, business, host, store, place", lines = JSON.stringify([{ line: `line-${shop}`, pieces: 1 }])
      await tx.query("insert into parts.orders (id, number, business, store, currency, total, test, placed_at, trouble) values ($1, 1, $2, $3, 'GHS', 1000, true, now(), $4)", [`order-${shop}`, business, store, words])
      await tx.query("insert into parts.parts (id, business, host, store, place, order_id, currency, placed_at, test, goods, goods_tax, delivery, delivery_tax, state, return_days) values ($1, $2, $3, $4, $5, $6, 'GHS', now(), true, 1000, 0, 0, 0, 'ready', 14)", [...of, `order-${shop}`])
      await tx.query(`insert into parts.lines (id, ${five}, title, pieces, total, tax) values ($6, $1, $2, $3, $4, $5, $7, 2, 1000, 0)`, [...of, `line-${shop}`, words])
      await tx.query(`insert into parts.parcels (id, ${five}, lines, tracking) values ($6, $1, $2, $3, $4, $5, $7, $8)`, [...of, parcel, lines, words]); await tx.query(`insert into parts.returns (id, ${five}, lines, reason) values ($6, $1, $2, $3, $4, $5, $7, 'mind')`, [...of, back, lines])
      await tx.query(`insert into parts.presses (${five}, key, print, answer) values ($1, $2, $3, $4, $5, $6, 'print', $7)`, [...of, randomUUID(), JSON.stringify({ words })])
      await tx.query("insert into parts.loose_refunds (id, order_id, business, store, amount, at) values ($1, $2, $3, $4, 100, now())", [loose, `order-${shop}`, business, store])
    })
    // The same person bought in both, has a dispute there and has rated the seller.
    on.medusa.orders.set(`order-${shop}`, orderOf(`order-${shop}`, { sales_channel_id: `sc_${shop}` }))
    await db.as("sellers", async (tx) => {
      const { part, dispute, rating, letter, picture } = made[shop], whose = [business, store, part, place.id, seller.id]
      await tx.query("insert into sellers.disputes (id, business, store, part, place, seller, number, order_id, currency, about, asked) values ($6, $1, $2, $3, $4, $5, 1, $7, 'GHS', 'late', 1000)", [...whose, dispute, `order-${shop}`])
      await tx.query("insert into sellers.dispute_steps (business, store, dispute, side, what, words) values ($1, $2, $3, 'customer', 'opened', $4)", [business, store, dispute, words])
      await tx.query("insert into sellers.dispute_letters (business, store, dispute, key, side, what, starts, problem) values ($1, $2, $3, $4, 'seller', 'opened', true, 'no address')", [business, store, dispute, letter])
      await tx.query("insert into sellers.dispute_pictures (id, business, store, dispute, side, bytes) values ($1, $2, $3, $4, 'customer', $5)", [picture, business, store, dispute, Buffer.from(words)])
      await tx.query("insert into sellers.ratings (id, business, store, part, place, seller, stars, words, words_state) values ($6, $1, $2, $3, $4, $5, 2, $7, 'shown')", [...whose, rating, words])
    })
    // What it offers for delivery, and a trip of that parcel.
    await db.as("delivery", async (tx) => {
      const { part, option, trip } = made[shop], of = [seller.id, business, store, place.id], four = "business, host, store, place", lines = JSON.stringify([{ line: `line-${shop}`, pieces: 1 }])
      await tx.query(`insert into delivery.options (id, ${four}, name, way, country, currency, price, live) values ($5, $1, $2, $3, $4, $6, 'standard', 'GH', 'GHS', 100, true)`, [...of, option, words])
      await tx.query(`insert into delivery.carriers (${four}, channel) values ($1, $2, $3, $4, $5)`, [...of, words])
      await tx.query(`insert into delivery.trips (id, ${four}, part, order_id, channel, pickup, lines, currency, charged, trouble) values ($5, $1, $2, $3, $4, $6, $7, $8, false, $9, 'GHS', 0, $8)`, [...of, trip, part, `order-${shop}`, words, lines])
      await tx.query(`insert into delivery.groups (trip, id, ${four}, lines) values ($5, 'g1', $1, $2, $3, $4, $6)`, [...of, trip, lines])
    })
    await ledger.setRules(store, rulesShape.parse({ way: "later", freeWhen: "paid" }), by)
    const terms = { firstDay: "2026-01-01", commission: 1000, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 0 }
    const division = await ledger.divide({ store, business, currency: "GHS", test: true, account: null, parts: [{ part: `part-${shop}`, place: place.id, business: seller.id, goods: 1000, delivery: 0, tax: 0, terms, fee: null, account: null }] })
    await db.as("ledger", (tx) => events.say(tx, orderPaid, { order: `paid-${shop}`, reference: `core-${shop}`, paidAt: new Date().toISOString(), division })); await work()
    await payouts.propose("platform", by, { id: payout, place: place.id, currency: "GHS" }); await payouts.correct("platform", by, { id: correction, place: place.id, currency: "GHS", amount: 5, why: words })
  }
  // Each has an account for its money and a plan, owes a month, and opened its store by itself.
  const terms = { currency: "GHS", price: 100, percent: 0, fixed: 0, trialDays: 0, marketplace: true, limits: { products: null, people: null, domains: null } }
  const { id: plan } = await on.app.get(Plans).make({ by, name: "Plain", words: "", terms: { ...terms, introMonths: 0, introPrice: 0 } }); await on.app.get(Plans).change(plan, { by, offered: true })
  for (const shop of ["north", "south"] as const) {
    const { business, store } = whom[shop], { place, account, charge } = made[shop], words = shop === "south" ? SECRET : "Hello"
    await on.app.get(Plans).choose(business, store, { by, plan })
    await db.as("plans", (tx) => tx.query("insert into plans.charges (id, business, store, terms, first_day, until, amount, currency, test) select $1, $2, $3, max(id), '2026-01-01', '2026-02-01', 100, 'GHS', true from plans.terms", [charge, business, store]))
    await db.as("receiving", async (tx) => {
      await tx.query("insert into receiving.accounts (id, business, service, code, test, way, bank, last, name_there, currency, status, made_by) values ($1, $2, 'paystack', $3, true, 'bank', 'A bank', '1234', $4, 'GHS', 'usable', 'test')", [account, business, `ACCT_${shop}`, words])
      await tx.query("insert into receiving.choices (business, place, account, counts_from, asked_by, told_at) values ($1, $2, $3, now(), 'test', now())", [business, place, account])
      await tx.query("insert into receiving.looks (business) values ($1)", [business]); await tx.query("insert into receiving.history (business, place, who, what) values ($1, $2, 'test', $3)", [business, place, words])
    })
    await db.as("opening", (tx) => tx.query("insert into opening.openings (store, business, begun_by, country, city, token) values ($1, $2, 'test', 'GH', $3, $4)", [store, business, words, `pk_${shop}`]))
    await db.as("opening", (tx) => tx.query("insert into opening.openers (business, person) values ($1, $2)", [business, owners[shop]]))
  }
  await work(); expect(made.south.want).toBeGreaterThan(0)
  return { on, db, registry, plan, whom, owners, helpers, invitation, made, post, ask, work, day, person, by }
}
