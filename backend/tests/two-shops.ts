import { randomBytes, randomUUID } from "node:crypto"
import { expect } from "vitest"
import { Database, Events, type Whom } from "../src/platform/index.js"
import { Registry, Rights } from "../src/registry/index.js"
import { BACKEND_KEY, orderOf, startBackend } from "./start.js"

/** Stands in what the shop "south" has written, so that an answer to anybody else that has it is a leak. */
export const SECRET = "Southern secret"
export const same = () => randomBytes(32).toString("base64url")

/**
 * The back end with two shops of two businesses, "north" and "south", and rows of both in every table that has a wall:
 * tests/walls.test.ts fails for a new table until its rows are made here too.
 */
export async function twoShops() {
  const on = await startBackend(), db = on.app.get(Database), registry = on.app.get(Registry), by = "test", day = new Date().toISOString().slice(0, 10), person = { id: 7, name: "Efua Helper" }
  const post = async (what: string, body: object, key = BACKEND_KEY, as?: string) => { const a = await fetch(`${on.address}/${what}`, { method: "POST", headers: { ...(as ? { "x-person": as } : {}), authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }); return { status: a.status, text: await a.text() } }
  const ask = async (what: string, body: object) => { const a = await post(what, body); if (a.status > 299) throw new Error(`${what} ${a.status} ${a.text}`); return a.text ? JSON.parse(a.text) : null }
  const work = async () => { const events = on.app.get(Events); while (await events.runOne()); }
  const made = {} as Record<"north" | "south", { ref: string; entry: string; code: string; want: number; message: number }>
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
    // What the worker writes: a line for ERPNext and an email.
    await db.as("service", async (tx) => {
      await tx.query("insert into service.want_lines (shop, ref, asked, quantity, customers) values ($1, $2, $3, 1, 1)", [shop, `ref-${shop}`, words])
      await tx.query("select messages.add_mail($1, $2, 'a@example.com', 's', $3)", [`k|${shop}`, shop, words])
      const [row] = await tx.query<{ want: number; message: number }>("select (select id from service.wants where shop = $1) want, (select max(m.id) from service.request_messages m where m.shop = $1 and m.\"from\" = 'staff') message", [shop])
      made[shop] = { ref, entry, code, want: Number(row!.want), message: Number(row!.message) }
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
  // One owner of each business, and a helper of each.
  const owners = { north: randomUUID(), south: randomUUID() }, helpers = { north: randomUUID(), south: randomUUID() }, rights = on.app.get(Rights)
  for (const shop of ["north", "south"] as const) { await rights.give(owners[shop], { business: whom[shop].business }, { owner: true }, by); await rights.give(helpers[shop], { store: whom[shop].store }, { rights: ["sellers.see"] }, owners[shop]) }
  await work(); expect(made.south.want).toBeGreaterThan(0)
  return { on, db, registry, whom, owners, helpers, made, post, ask, work, day, person, by }
}
