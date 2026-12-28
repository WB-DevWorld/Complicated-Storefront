import { Inject, Injectable } from "@nestjs/common"
import { PartsPrivacy } from "../parts/index.js"
import { asSeen, Database, Events, type Held, type Keeper, type Person, type PlaceId, type Somebody, type Tx } from "../platform/index.js"
import { ratingChanged } from "./events.js"

type Application = { id: string; status: "filling" | "waiting" | "refused" | "withdrawn" | "approved"; person_name: string; name: string | null; company: string | null; registration: string | null; tax: string | null; country: string | null; address: string | null; contact: string | null; email: string | null; phone: string | null; goods: string | null; lang: string | null; created_at: Date; shop: string }
const STAYS: Partial<Record<Application["status"], Held["stays"]>> = {
  waiting: { why: "The store hasn't decided about it. They can withdraw it themselves, and then it goes.", again: true },
  approved: { why: "They sell or sold here. Who a seller was and what they agreed to stays for the books.", again: false },
}

/** Somebody who sells or wanted to, and a customer's words about a seller. */
@Injectable()
export class SellersPrivacy implements Keeper {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(PartsPrivacy) private readonly parts: PartsPrivacy) {}

  async find(of: Somebody) { const parts = await this.parts.of(of); return this.db.as("sellers", async (tx) => (await this.all(tx, of, parts)).map((x) => x.held)) }
  async erase(of: Somebody, print: string, _: Person) {
    const parts = await this.parts.of(of)
    return this.db.as("sellers", async (tx) => {
      const all = await this.all(tx, of, parts), answer = asSeen(all.map((x) => x.held), print)
      for (const { held, take } of all) if (!held.stays) await take()
      return answer
    })
  }

  private async all(tx: Tx, of: Somebody, parts: string[]): Promise<{ held: Held; take: () => Promise<unknown> }[]> {
    const store = of.shop?.store ?? null, never = async () => {}
    const applications = await tx.query<Application>("select * from sellers.applications where ($1::text is null or store = $1) and (person = $2 or lower(email) = any($3) or regexp_replace(phone, '\\D', '', 'g') = any($4)) order by id for update", [store, of.person, of.emails, of.phones])
    const ratings = await tx.query<{ id: string; place: PlaceId; stars: number; words: string | null; reply: string | null; at: Date }>("select id, place, stars, words, case when reply_state = 'shown' then reply end reply, at from sellers.ratings where part = any($1) order by id for update", [parts])
    const disputes = await tx.query<{ id: string; number: number; order_number: number | null; state: string; asked: string; amount: string | null; currency: string; reason: string | null; opened_at: Date }>("select id, number, order_number, state, asked, amount, currency, reason, opened_at from sellers.disputes where part = any($1) order by id for update", [parts])
    const all: { held: Held; take: () => Promise<unknown> }[] = []
    for (const a of applications) {
      const agreed = await tx.query("select t.version, g.at from sellers.agreed g join sellers.terms t on t.id = g.terms where g.application = $1 order by g.at, t.version", [a.id])
      all.push({ held: { what: a.status === "approved" ? "A seller" : "An application to sell", shop: null, stays: STAYS[a.status] ?? null, facts: { state: a.status, by: a.person_name, name: a.name, company: a.company, registration: a.registration, tax: a.tax, country: a.country, address: a.address, contact: a.contact, email: a.email, phone: a.phone, language: a.lang, goods: a.goods, began: a.created_at, agreed } },
        take: () => tx.query("delete from sellers.applications where id = $1", [a.id]) })
    }
    // An address for staff can be a person's own. It is only where emails go, so it can go at once.
    for (const box of ["store_inbox", "platform_inbox"] as const) for (const s of await tx.query<{ store: string; address: string }>(`select store, ${box} address from sellers.stores where ($1::text is null or store = $1) and lower(${box}) = any($2) order by store for update`, [store, of.emails])) all.push({ held: { what: "Where emails to staff go", shop: null, stays: null, facts: { email: s.address, about: "What waits for a decision about sellers" } }, take: () => tx.query(`update sellers.stores set ${box} = null where store = $1`, [s.store]) })
    for (const r of ratings) all.push({ held: { what: "A rating of a seller", shop: null, stays: null, facts: { stars: r.stars, words: r.words, answer: r.reply, at: r.at } }, take: async () => { await tx.query("delete from sellers.ratings where id = $1", [r.id]); await this.events.say(tx, ratingChanged, { place: r.place }) } })
    for (const d of disputes) {
      const steps = await tx.query<{ words: string | null; at: Date; side: string; what: string }>("select words, at, side, what from sellers.dispute_steps where dispute = $1 order by id", [d.id]), words = steps.some((s) => s.side === "customer" && s.words !== null), over = d.state === "over"
      const facts = { number: d.number, order: d.order_number, state: d.state, currency: d.currency, asked: Number(d.asked), decided: d.amount === null ? null : Number(d.amount), opened: d.opened_at }
      if (words) all.push({ held: { what: "Their words in a dispute", shop: null, stays: over ? null : { why: "The dispute isn't over. The words go once it is.", again: true }, facts: { ...facts, words: steps.filter((s) => s.side === "customer" && s.words !== null).map((s) => ({ at: s.at, words: s.words })) } }, take: () => tx.query("select sellers.forget_words($1)", [d.id]) })
      const shown = await tx.query<{ id: string; at: Date }>("select id, at from sellers.dispute_pictures where dispute = $1 and side = 'customer' order by at, id", [d.id])
      if (shown.length) all.push({ held: { what: "Their pictures in a dispute", shop: null, stays: over ? null : { why: "The dispute isn't over. The pictures go once it is, or they take them away themselves.", again: true }, facts: { number: d.number, order: d.order_number, pictures: shown } }, take: () => tx.query("delete from sellers.dispute_pictures where id = any($1)", [shown.map((x) => x.id)]) })
      all.push({ held: { what: "A dispute", shop: null, stays: { why: "What was asked, offered and decided stays for the books. It names nobody here.", again: false }, facts: { ...facts, reason: d.reason, others: steps.filter((s) => s.side !== "customer").map((s) => ({ from: s.side, what: s.what, at: s.at, words: s.words })) } }, take: never })
    }
    return all
  }
}
