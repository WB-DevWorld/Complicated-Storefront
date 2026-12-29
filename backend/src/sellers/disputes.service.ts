import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type Fact, Parts } from "../parts/index.js"
import { Registry } from "../registry/index.js"
import { Database, historyOf, newId, type PlaceId, reasonOf, refuse, Rounds, type Tx } from "../platform/index.js"
import { canTell, Letters, startDays } from "./letters.js"
import type { Seller, Staff } from "./shapes.js"
import { type Has, Sellers, settingsOf, sideOf, typed } from "./sellers.service.js"
import { type Where, Whose } from "./whose.js"

export const ABOUT = ["late", "different", "damaged", "other"] as const
type Side = "customer" | "seller" | "store" | "platform" | "system"
export type Row = { id: string; number: number; part: string; order_id: string; order_number: number | null; currency: string; place: PlaceId; about: (typeof ABOUT)[number]
  state: "answering" | "judging" | "decided" | "appealed" | "over"; outcome: "withdrawn" | "agreed" | "judged" | null; asked: number; offered: number | null; amount: number | null; decided_by: "store" | "platform" | null; reason: string | null
  answer_by: Date | null; due_at: Date | null; customer_content: boolean; seller_content: boolean; paid_back: number | null; opened_at: Date; ended_at: Date | null }
type Picture = { id: string; side: "customer" | "seller"; at: Date }
type Step = { side: Side; who: string | null; what: string; words: string | null; amount: number | null; at: Date }
type Change = Partial<Omit<Row, "id" | "number" | "part">>

const COLUMNS = "id, number, part, order_id, order_number, currency, place, about, state, outcome, asked::float8, offered::float8, amount::float8, decided_by, reason, answer_by, due_at, customer_content, seller_content, paid_back::float8, opened_at, ended_at"
const NONE = "There is no such dispute here.", MOVED = "Something changed here meanwhile. Load the page again."
const DAY = 86_400_000, QUARTER = 900, WORDS = 3000, MOST_WORDS = 40
const history = historyOf("sellers"), HOLD = "dispute"

/**
 * A customer and a seller who don't agree about one part of an order. The part's money waits from the first word to
 * the end. This area only decides: `parts` holds the money, and has it paid back. Nobody's name is kept for the
 * customer: whoever asks is compared with the order each time.
 */
@Injectable()
export class Disputes implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Parts) private readonly parts: Parts, @Inject(Sellers) private readonly sellers: Sellers, @Inject(Registry) private readonly registry: Registry, @Inject(Whose) private readonly whose: Whose, @Inject(Letters) private readonly letters: Letters, @Inject(Rounds) private readonly rounds: Rounds) {}
  onModuleInit() { this.rounds.every("sellers.disputes", () => QUARTER, () => this.due()) }

  // ---- For the customer. The shop's server read the email from their own confirmed session.

  /** What the customer may do with each part, and how their disputes stand. */
  async ofPart(tx: Tx, part: Fact) {
    const rows = await tx.query<Row>(`select ${COLUMNS} from sellers.disputes where part = $1 order by number desc`, [part.id]), settings = await settingsOf(tx), can = settings.trial || canTell((await this.registry.store(part.store, tx))!.key)
    return { mayOpen: can && !rows.some((d) => d.state !== "over") && whyNot(part, settings.dispute_days) === null, most: leftOf(part), disputes: await Promise.all(rows.map(async (d) => seenBy("customer", d, await stepsOf(tx, d.id), await picturesOf(tx, d.id)))) }
  }
  open(shop: string, email: string, id: string, x: { about: Row["about"]; words: string; amount?: number | null | undefined; country: string; lang: "en" | "fr" }) {
    const words = typed(x.words, WORDS, "The text") ?? refuse("Say what is wrong")
    return this.sellers.bought(shop, email, id, async (tx) => {
      // Asked for first, so that the part can't close and nobody can open a second one meanwhile.
      await this.parts.hold(tx, id, HOLD, true)
      const part = await this.parts.part(id, tx) ?? refuse(NONE, 404), settings = await settingsOf(tx), no = whyNot(part, settings.dispute_days), left = leftOf(part), asked = x.amount ?? left
      if (no) refuse(no, 409)
      // Nobody's days may run without a word to them. In a trial everybody knows each other.
      if (!settings.trial && !canTell(shop)) refuse("This store can't take disputes yet. Write to the store.", 409)
      if ((await tx.query("select 1 from sellers.disputes where part = $1 and state <> 'over'", [id])).length) refuse("You have an open dispute about this already.", 409)
      if (x.about !== "late" && part.state === "ready") refuse("This wasn't sent yet. You can say that it is late.", 409)
      if (asked > left) refuse("That is more than you paid for it.")
      const dispute = newId("dsp")
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`disputes ${part.store}`])
      await tx.query(`insert into sellers.disputes (id, number, part, order_id, order_number, currency, place, seller, about, asked, country, lang) select $1, coalesce(max(number), 0) + 1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11 from sellers.disputes`,
        [dispute, id, part.order, part.number, part.currency, part.place, part.business, x.about, asked, x.country, x.lang])
      if (!await this.letters.tell(tx, dispute, "customer", "opened", await step(tx, dispute, "customer", null, "opened", words, asked), asked, ["seller"])) await startDays(tx, dispute)
      return { id: dispute }
    })
  }
  /** `accept`: the seller's offer, or the decision as it is. */
  async byCustomer(shop: string, email: string, id: string, x: { do: "say" | "accept" | "withdraw" | "appeal"; words?: string | null | undefined; amount?: number | null | undefined }) {
    const words = typed(x.words, WORDS, "The text"), part = await this.sellers.at(shop, async (tx) => (await one(tx, id)).part)
    return this.sellers.bought(shop, email, part, async (tx) => {
      const d = await one(tx, id, true)
      if (d.state === "over") refuse(MOVED, 409)
      if (x.do === "say") return this.say(tx, d, "customer", null, words)
      if (x.do === "appeal") return this.appeal(tx, d, "customer", null, words)
      if (x.do === "withdraw") {
        // After a decision for the seller there is nothing to withdraw: they accept it, or wait.
        await this.letters.tell(tx, id, "customer", "withdrew", await step(tx, id, "customer", null, "withdrew", null))
        return this.end(tx, d, "withdrawn", 0)
      }
      if (d.state === "decided") return this.content(tx, d, "customer", null)
      // The very offer that the page showed.
      if (d.offered === null || d.offered !== x.amount || d.state === "appealed") refuse(MOVED, 409)
      await this.letters.tell(tx, id, "customer", "accepted", await step(tx, id, "customer", null, "accepted", null, d.offered), d.offered)
      return this.end(tx, d, "agreed", d.offered!)
    })
  }

  // ---- For the people who sell

  listOf(person: Seller, application: string) { return this.sellers.own(person, application, undefined, async (tx, a, has) => (seesTo(has), { disputes: a.place ? await listed(tx, a.place) : [] })) }
  oneOf(person: Seller, application: string, id: string) { return this.sellers.own(person, application, undefined, async (tx, a, has) => { seesTo(has); const d = await inPlace(tx, a.place, id); return seenBy("seller", d, await stepsOf(tx, id), await picturesOf(tx, id)) }) }
  /** Whoever works there may answer. Money is the owner's word. */
  bySeller(person: Seller, application: string, id: string, x: { do: "say" | "offer" | "accept" | "appeal"; words?: string | null | undefined; amount?: number | null | undefined }) {
    const words = typed(x.words, WORDS, "The text")
    return this.sellers.own(person, application, "seller.disputes", async (tx, a, has) => {
      // Money goes back to the customer.
      if (["offer", "accept"].includes(x.do) && !has.may.includes("orders.refund")) refuse("You may not pay money back. Ask the owner.", 403)
      const d = await inPlace(tx, a.place, id, true)
      if (d.state === "over") refuse(MOVED, 409)
      if (x.do === "say") return this.say(tx, d, "seller", person.name, words)
      if (x.do === "appeal") return this.appeal(tx, d, "seller", person.name, words)
      if (x.do === "accept") {
        if (d.state === "decided") return this.content(tx, d, "seller", person.name)
        if (d.state !== "answering" && d.state !== "judging") refuse(MOVED, 409)
        await this.letters.tell(tx, id, "seller", "accepted", await step(tx, id, "seller", person.name, "accepted", words, d.asked), d.asked)
        return this.end(tx, d, "agreed", d.asked)
      }
      if (d.state !== "answering" && d.state !== "judging") refuse("This was decided already.", 409)
      if (!x.amount || x.amount > d.asked) refuse("Offer something, and not more than the customer asked for.")
      await this.letters.tell(tx, id, "seller", "offered", await step(tx, id, "seller", person.name, "offered", words, x.amount!), x.amount!)
      await change(tx, id, { offered: x.amount!, state: "judging" })
      return { done: true }
    })
  }

  // ---- For a store's staff

  forStore(shop: string) { return this.sellers.at(shop, async (tx) => ({ disputes: await listed(tx, null), judgedBy: (await settingsOf(tx)).judged_by })) }
  oneFor(shop: string, id: string) { return this.sellers.at(shop, async (tx) => ({ ...await one(tx, id), steps: await stepsOf(tx, id), pictures: await picturesOf(tx, id), letters: await this.letters.ofDispute(tx, id), judgedBy: (await settingsOf(tx)).judged_by })) }
  /** The store decides, or the platform alone where the settings say so. What the platform decides is the end of it. */
  decide(shop: string, person: Staff, id: string, x: { amount: number; reason: string }) {
    const reason = typed(x.reason, WORDS, "The reason") ?? refuse("Say why. Both of them read it."), side = sideOf(person)
    return this.sellers.at(shop, async (tx) => {
      const d = await one(tx, id, true), settings = await settingsOf(tx)
      if (d.state === "over") refuse(MOVED, 409)
      if (d.state === "answering") refuse("The seller still has time to answer.", 409)
      if (side === "store" && settings.judged_by === "platform") refuse("In this store the platform judges disputes.", 403)
      if (side === "store" && d.state !== "judging") refuse(d.state === "appealed" ? "The platform was asked to look at this. Only the platform can decide it now." : "This was decided already.", d.state === "appealed" ? 403 : 409)
      if (x.amount > d.asked) refuse("That is more than the customer asked for.")
      await this.sellers.apart(tx, person, { place: d.place })
      const said = await step(tx, id, side, person.name, "decided", reason, x.amount)
      await history.note(tx, shop, person, "sellers", `Decided dispute ${d.number}`)
      if (side === "platform") { await this.letters.tell(tx, id, side, "final", said, x.amount); return this.end(tx, { ...d, decided_by: side, reason }, "judged", x.amount) }
      // Whoever got all they wanted has nothing left to ask for.
      await change(tx, id, { state: "decided", amount: x.amount, reason, decided_by: side, customer_content: x.amount === d.asked, seller_content: x.amount === 0 })
      const starts = [...(x.amount < d.asked ? ["customer" as const] : []), ...(x.amount > 0 ? ["seller" as const] : [])]
      if (!await this.letters.tell(tx, id, side, "decided", said, x.amount, starts)) await startDays(tx, id)
      return { done: true }
    })
  }
  /** A question or a remark that both of them read. */
  sayFor(shop: string, person: Staff, id: string, given: string) {
    const words = typed(given, WORDS, "The text")
    return this.sellers.at(shop, async (tx) => { const d = await one(tx, id, true); if (d.state === "over") refuse(MOVED, 409); await this.sellers.apart(tx, person, { place: d.place }); return this.say(tx, d, sideOf(person), person.name, words) })
  }

  /** A letter that didn't go out: once more, or staff have told them in another way. */
  letterFor(shop: string, person: Staff, id: string, key: string, how: "again" | "told") { return this.sellers.at(shop, async (tx) => { await this.sellers.apart(tx, person, { place: (await one(tx, id, true)).place }); return this.letters.care(tx, shop, person, id, key, how) }) }

  // ---- Inside

  private async say(tx: Tx, d: Row, side: Side, who: string | null, words: string | null) {
    if (!words) refuse("Write something first")
    if ((await tx.query("select 1 from sellers.dispute_steps where dispute = $1 and side = $2 and what = 'said'", [d.id, side])).length >= MOST_WORDS) refuse("That is enough. Wait for the decision.", 429)
    await this.letters.tell(tx, d.id, side, "said", await step(tx, d.id, side, who, "said", words))
    // The seller's first answer: from now on it can be judged.
    if (side === "seller" && d.state === "answering") await change(tx, d.id, { state: "judging" })
    return { done: true }
  }
  /** Whoever isn't content asks the platform once more, as long as nothing was carried out. */
  private async appeal(tx: Tx, d: Row, side: "customer" | "seller", who: string | null, words: string | null) {
    if (d.state !== "decided" || d[`${side}_content`] || (d.due_at && d.due_at.getTime() <= Date.now())) refuse("The platform can't be asked about this any more.", 409)
    if (!words) refuse("Say why the decision is wrong")
    await this.letters.tell(tx, d.id, side, "appealed", await step(tx, d.id, side, who, "appealed", words))
    await change(tx, d.id, { state: "appealed", due_at: null })
    return { done: true }
  }
  private async content(tx: Tx, d: Row, side: "customer" | "seller", who: string | null) {
    if (d[`${side}_content`]) return { done: true }
    const said = await step(tx, d.id, side, who, "content", null)
    if (d[`${side === "customer" ? "seller" : "customer"}_content`]) { await this.letters.tell(tx, d.id, side, "over", said, d.amount); return this.end(tx, d, "judged", d.amount!) }
    await change(tx, d.id, { [`${side}_content`]: true })
    return { done: true }
  }
  /** The money goes back and the rest is free again, with the end itself or not at all. */
  private async end(tx: Tx, d: Row, outcome: NonNullable<Row["outcome"]>, amount: number) {
    const part = await this.parts.part(d.part, tx) ?? refuse(NONE, 404)
    // Some may have gone back in another way meanwhile.
    const back = Math.min(amount, leftOf(part))
    if (back > 0) await this.parts.settle(tx, d.part, back, null)
    await this.parts.hold(tx, d.part, HOLD, false)
    await change(tx, d.id, { state: "over", outcome, ended_at: new Date(), due_at: null, ...(outcome === "withdrawn" ? {} : { amount, paid_back: back }), decided_by: outcome === "judged" ? d.decided_by : null, reason: outcome === "judged" ? d.reason : null })
    return { done: true }
  }

  /** What time decides: a seller who says nothing doesn't lose, but is judged without an answer. A decision that nobody questions is carried out. */
  async due() {
    for (const { id, ...where } of await this.whose.almostLate()) await this.db.within(where as Where, "sellers", (tx) => this.letters.remind(tx, id)).catch((error: Error) => console.error(JSON.stringify({ event: "seller_not_reminded", dispute: id, reason: reasonOf(error) })))
    for (const { id, ...where } of await this.whose.dueDisputes()) await this.db.within(where as Where, "sellers", async (tx) => {
      const d = await one(tx, id, true), now = Date.now()
      if (d.state === "answering" && d.answer_by && d.answer_by.getTime() <= now) { await step(tx, id, "system", null, "silent", null); await change(tx, id, { state: "judging" }) }
      else if (d.state === "decided" && d.due_at && d.due_at.getTime() <= now) { await this.letters.tell(tx, id, "system", "over", await step(tx, id, "system", null, "carried", null, d.amount), d.amount); await this.end(tx, d, "judged", d.amount!) }
    }).catch((error: Error) => console.error(JSON.stringify({ event: "dispute_not_carried_out", dispute: id, reason: reasonOf(error) })))
  }
}

const leftOf = (p: Fact) => Math.max(0, p.goods + p.delivery - p.refunded)
/** Why nobody can open a dispute about this part now, or null. */
function whyNot(p: Fact, days: number): string | null {
  if (p.business === p.host) return "The store sells this itself. Write to the store about it."
  if (p.state === "waiting") return "This order isn't paid yet."
  if (p.state === "cancelled" || leftOf(p) === 0) return "All of this was paid back already."
  if (p.state === "closed" || (p.deliveredAt && Date.parse(p.deliveredAt) + days * DAY < Date.now())) return "The days to open a dispute are over."
  return null
}
/** Reading one needs the right too. Not asked through the registry, so that a stopped business can still read. */
export function seesTo(has: Has) { if (!has.may.includes("seller.disputes")) refuse("You may not see this. Ask the owner.", 403) }
/** What a customer and a seller read: which side decided, and never which person. The seller's people read their own names. */
function seenBy(side: "customer" | "seller", d: Row, steps: Step[], pictures: Picture[]) { return { ...d, pictures, steps: steps.map((s) => ({ ...s, who: s.side === side ? s.who : null })) } }

export const one = async (tx: Tx, id: string, lock = false): Promise<Row> => (await tx.query<Row>(`select ${COLUMNS} from sellers.disputes where id = $1${lock ? " for update" : ""}`, [id]))[0] ?? refuse(NONE, 404)
export const inPlace = async (tx: Tx, place: PlaceId | null, id: string, lock = false) => { const d = await one(tx, id, lock); return d.place === place ? d : refuse(NONE, 404) }
const stepsOf = (tx: Tx, id: string) => tx.query<Step>("select side, who, what, words, amount::float8, at from sellers.dispute_steps where dispute = $1 order by id", [id])
/** Which there are. The pictures themselves are asked for one by one (pictures.service.ts). */
const picturesOf = (tx: Tx, id: string) => tx.query<Picture>("select id, side, at from sellers.dispute_pictures where dispute = $1 order by at, id", [id])
const listed = (tx: Tx, place: PlaceId | null) => tx.query<Row & { seller_name: string | null }>(`select ${COLUMNS}, (select a.name from sellers.applications a where a.place = d.place order by a.closed, a.approved_at desc limit 1) seller_name from sellers.disputes d where $1::text is null or place = $1 order by (state = 'over'), opened_at desc limit 200`, [place])
/** Gives its number, which names the letters about it. */
export const step = async (tx: Tx, id: string, side: Side, who: string | null, what: string, words: string | null, amount: number | null = null) => (await tx.query<{ id: number }>("insert into sellers.dispute_steps (dispute, side, who, what, words, amount) values ($1, $2, $3, $4, $5, $6) returning id::int", [id, side, who, what, words, amount]))[0]!.id
const change = (tx: Tx, id: string, to: Change) => { const keys = Object.keys(to) as (keyof Change)[]; return tx.query(`update sellers.disputes set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")} where id = $1`, [id, ...keys.map((k) => to[k])]) }
