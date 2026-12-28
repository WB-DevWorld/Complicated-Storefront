import { createHash, randomBytes, randomUUID } from "node:crypto"
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { type BusinessId, Database, historyOf, newId, type PlaceId, refuse, Rounds, type StoreId, type Tx } from "../platform/index.js"
import { Ledger } from "../ledger/index.js"
import { type Fact, Parts } from "../parts/index.js"
import { ALL_RIGHTS, type PlaceStatus, Registry, type Right, Rights, RIGHTS, type Store as Known } from "../registry/index.js"
import { canTell, dashboard, type Lang } from "./letters.js"
import { alarm } from "./notices.js"
import { type Detail, DETAILS, type Seller, type Staff } from "./shapes.js"
import { senderFor } from "./waiting.js"
import { type Where, Whose } from "./whose.js"

type Side = "seller" | "store" | "platform" | "system"
type Judge = "store" | "platform"
export type Settings = { open: boolean; checked_by: Judge; judged_by: Judge; trial: boolean; /** Sellers get emails about orders, returns and payouts. */ emails: boolean; /** Where staff, or the platform, are told what waits for them. Null: nowhere. */ store_inbox: string | null; platform_inbox: string | null; commission: number | null; payout_days: number; new_payout_days: number; new_days: number; new_offers: number; new_orders: number; dispute_days: number; answer_days: number; appeal_days: number }
type Terms = { id: number; version: number; words: string; lawyer: boolean; due_at: Date; published_at: Date }
type Application = { id: string; store: StoreId; number: number; /** Who applied. */ person: string; person_name: string; status: "filling" | "waiting" | "refused" | "withdrawn" | "approved"; seller: BusinessId | null; place: PlaceId | null; paused: boolean; stopped_by: Judge | null; lapsed: boolean; closed: boolean
  ended_by: "seller" | Judge | null; reason: string | null; limits: "lifted" | "kept" | null; commission: number | null; payout_days: number | null; new_payout_days: number | null; new_days: number | null; sent_at: Date | null; approved_at: Date | null; created_at: Date } & Record<Detail, string | null>
type Act = "approve" | "return" | "refuse" | "suspend" | "resume" | "close"
/** What people see: how far the application is, and after the approval how the place stands. */
type State = Exclude<Application["status"], "approved"> | PlaceStatus
/** How much a seller may do, for the pages. Empty: as much as they like. For other areas the registry says it. */
type Limits = { isNew: boolean; /** Offers at the same time. */ offers: number | null; /** Paid orders that aren't sent yet. */ orders: number | null }

const NEVER: Settings = { open: false, checked_by: "store", judged_by: "store", trial: false, emails: false, store_inbox: null, platform_inbox: null, commission: null, payout_days: 7, new_payout_days: 14, new_days: 90, new_offers: 50, new_orders: 20, dispute_days: 14, answer_days: 3, appeal_days: 3 }
const SETTINGS = Object.keys(NEVER) as (keyof Settings)[]
const NUMBERS = { commission: [0, 9000], payout_days: [0, 90], new_payout_days: [0, 90], new_days: [0, 730], new_offers: [1, 100_000], new_orders: [1, 100_000], dispute_days: [1, 180], answer_days: [1, 30], appeal_days: [1, 30] } as const
const PLATFORMS = ["open", "checked_by", "judged_by", "trial", "emails", "platform_inbox"] as const
const INBOXES = ["store_inbox", "platform_inbox"] as const
const COLUMNS = `id, store, number, person, person_name, status, seller, place, paused, stopped_by, lapsed, closed, ended_by, reason, limits, commission, payout_days, new_payout_days, new_days, ${DETAILS.join(", ")}, sent_at, approved_at, created_at`
const LENGTH: Record<Detail, number> = { name: 80, company: 160, registration: 60, tax: 60, country: 2, address: 500, contact: 120, email: 254, phone: 40, lang: 2, goods: 1000 }
/** Without these nobody can check a seller. Registration and tax numbers aren't here: a trader may have none. */
const NEEDED = { name: "the name customers see", country: "the country", address: "the address", contact: "who to talk to", email: "an email address", phone: "a phone number", goods: "what you want to sell" } as const
/** Who the seller is. It was checked, so after the approval only the store can have it changed. */
const CHECKED: Detail[] = ["name", "company", "registration", "tax", "country"]
/** Everything that can be given in a seller's place. */
const ALL = ALL_RIGHTS.filter((r) => RIGHTS[r] === "place")
/** What somebody has at a seller. The page shows only that, and `own` asks the registry again for whatever changes something. */
export type Has = { owner: boolean; may: Right[] }
/** Until the approval there is no place, and one person fills everything in. */
const APPLICANT: Has = { owner: true, may: ["seller.see", "seller.profile", "seller.close"] }
const DAY = 86_400_000, HOUR = 3600, LINK_DAYS = 7, MOST_OPEN = 50, NOTICE = 30
const TOKEN = /^[A-Za-z0-9_-]{43}$/, printOf = (token: string) => createHash("sha256").update(token).digest("hex")
const NO_ORDER = "There is no such order here.", NONE = "There is no such seller here.", MOVED = "Something changed here meanwhile. Load the page again.", OVER = "This can't be changed any more."
const OWN = "You sell here yourself, or work for this seller. Somebody else has to decide this."
const GONE = "This invitation doesn't work any more. It was used or withdrawn, or it is older than seven days. Ask for a new one."
const history = historyOf("sellers")
type Invitation = { id: number; by_name: string }
/** What an applicant agrees to beside the terms, exactly as the page showed it. */
type Offer = { commission: number; payout_days: number; new_payout_days: number; new_days: number }
const OFFER = ["commission", "payout_days", "new_payout_days", "new_days"] as const
/** The seller's name in the address of its page. */
const handleOf = (name: string) => name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 50).replace(/^-|-$/g, "") || "seller"

/** What somebody typed, or nothing, or why it doesn't fit. */
export function typed(given: string | null | undefined, most: number, what: string) { const x = given?.trim() || null; if (x && x.length > most) refuse(`${what} is too long: ${most.toLocaleString("en")} letters at most`); return x }
export const sideOf = (person: Staff): Judge => (person.platform ? "platform" : "store")
export const stateOf = (a: Application): State => (a.status !== "approved" ? a.status : a.closed ? "closed" : a.stopped_by || a.lapsed ? "suspended" : a.paused ? "paused" : "active")
const over = (a: Application) => ["refused", "withdrawn", "closed"].includes(stateOf(a))

/** From which state each decision may be made, and how the history says it. */
const DECIDE: Record<Act, { from: State[]; says: string; reason: boolean }> = {
  approve: { from: ["waiting"], says: "Approved", reason: false },
  return: { from: ["waiting", "refused"], says: "Sent back the application of", reason: true },
  refuse: { from: ["filling", "waiting"], says: "Refused", reason: true },
  suspend: { from: ["active", "paused", "suspended"], says: "Suspended", reason: true },
  resume: { from: ["suspended"], says: "Ended the suspension of", reason: false },
  close: { from: ["active", "paused", "suspended"], says: "Closed", reason: true },
}

/** What helps the seller, so nobody does it for themselves. */
const FOR: Act[] = ["approve", "return", "resume"]

/** How a business comes to sell in a store: invitation, application, terms, the check. And afterwards why it may or may not. */
@Injectable()
export class Sellers implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights, @Inject(Whose) private readonly whose: Whose, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Parts) private readonly parts: Parts, @Inject(Ledger) private readonly ledger: Ledger) {}
  private readonly in = <T>({ business, store }: Where, work: (tx: Tx) => Promise<T>) => this.db.within({ business, store }, "sellers", work)
  /** For the staff of one store. */
  async at<T>(shop: string, work: (tx: Tx, store: Known) => Promise<T>) {
    const store = await this.registry.storeByKey(shop) ?? refuse("There is no such store", 404)
    if (store.kind !== "marketplace") refuse("Only its own business sells in this store.", 409)
    return this.in({ business: store.business, store: store.id }, (tx) => work(tx, store))
  }
  /** For somebody who sells, in the store of this one application. Somebody else's looks the same as one that doesn't exist. */
  async own<T>(person: Seller, id: string, need: "owner" | Right | undefined, work: (tx: Tx, a: Application, has: Has) => Promise<T>) {
    const where = await this.whose.one(id)
    if (!where) return refuse(NONE, 404)
    return this.in(where, async (tx) => {
      const a = await one(tx, id, need !== undefined), has = a && await this.has(tx, person, a)
      if (!a || !has) return refuse(NONE, 404)
      if (need === "owner" ? !has.owner : need && !has.may.includes(need)) refuse(need === "owner" ? "Only an owner of this seller can do that." : "You may not do this. Ask the owner.", 403)
      // The registry also knows whether the whole business is stopped.
      if (need && need !== "owner" && a.place) await this.rights.must(person.id, need, { place: a.place }, tx)
      return work(tx, a, has)
    })
  }
  /** Null: nothing at all. The applicant alone until the approval, and from then on whoever the registry says, which the applicant may no longer be. */
  private async has(tx: Tx, person: Seller, a: Application): Promise<Has | null> {
    if (!a.place) return a.person === person.id ? APPLICANT : null
    const rows = (await this.rights.mine(person.id, tx)).filter((r) => r.place === a.place || (r.business === a.seller && !r.store && !r.place)), owner = rows.some((r) => r.owner)
    return rows.length ? { owner, may: ALL.filter((right) => owner || rows.some((r) => r.rights.includes(right))) } : null
  }

  /**
   * Somebody of the staff may sell in the same store, and never decides in their own favour: whoever applied, or has
   * anything at that business, leaves it to another person. That counts for the platform's people too. Only for what
   * helps the seller: otherwise a seller could give staff a right in their place, and nobody could suspend them.
   */
  async apart(tx: Tx, { account }: Staff, of: { application: string } | { place: PlaceId }) {
    const [about, value] = "place" in of ? ["place", of.place] : ["id", of.application]
    const rows = await tx.query<{ person: string; seller: BusinessId | null }>(`select person, seller from sellers.applications where ${about} = $1`, [value])
    // The platform can make a place without an application, so the registry says whose it is too.
    const theirs = [...rows.map((a) => a.seller), "place" in of ? (await this.registry.place(of.place, tx))?.business : null]
    if (rows.some((a) => a.person === account) || (await this.rights.mine(account, tx)).some((r) => theirs.includes(r.business))) refuse(OWN, 403)
  }

  /** For a customer, about one seller's part of an order that they bought here. Medusa is asked before the transaction begins. */
  async bought<T>(shop: string, email: string, id: string, work: (tx: Tx, part: Fact) => Promise<T>) {
    const mine = await this.parts.boughtBy(id, email)
    return this.at(shop, async (tx, store) => { const part = mine ? await this.parts.part(id, tx) : null; return part?.store === store.id ? work(tx, part) : refuse(NO_ORDER, 404) })
  }
  /** The same for all parts of an order, each with its seller's name. */
  async boughtOrder<T>(shop: string, email: string, order: string, work: (tx: Tx, part: Fact, seller: { place: PlaceId; name: string; own: boolean }) => Promise<T>) {
    const [first] = await this.parts.ofOrder(order), mine = first ? await this.parts.boughtBy(first.id, email) : false
    return this.at(shop, async (tx, store) => {
      const parts = mine ? (await this.parts.ofOrder(order, tx)).filter((p) => p.store === store.id) : [], said: T[] = []
      if (!parts.length) refuse(NO_ORDER, 404)
      for (const part of parts) { const place = (await this.registry.place(part.place, tx))!; said.push(await work(tx, part, { place: place.id, name: place.name, own: place.own })) }
      return { parts: said }
    })
  }

  onModuleInit() { this.rounds.every("sellers.terms", () => HOUR, () => this.lapse()) }

  // ---- What the registry holds for other areas

  /** How much a new seller may do, and until when. Written with whatever changes it. */
  private async cap(tx: Tx, id: string, by: string) {
    const [a] = await tx.query<Application>(`select ${COLUMNS} from sellers.applications where id = $1 and status = 'approved' and not closed`, [id])
    if (!a?.place) return
    const s = await settingsOf(tx), free = a.limits === "lifted"
    await this.registry.setLimits(a.place, { offers: free ? null : s.new_offers, orders: free ? null : s.new_orders, until: free || a.limits === "kept" ? null : newUntil(a, s), by }, tx)
  }

  // ---- For a store's staff

  /** Which of these shops are marketplaces. The others never hear of sellers. */
  async which(shops: string[]) { const all = await Promise.all(shops.map((s) => this.registry.storeByKey(s))); return { shops: all.flatMap((s) => (s?.kind === "marketplace" ? [s.key] : [])) } }

  list(shop: string) {
    return this.at(shop, async (tx) => ({
      settings: await settingsOf(tx), terms: await newest(tx),
      sellers: (await tx.query<Application>(`select ${COLUMNS} from sellers.applications order by (status = 'waiting') desc, sent_at desc nulls last, number desc`)).map((a) => ({ id: a.id, number: a.number, name: a.name, state: stateOf(a), lapsed: a.lapsed, goods: a.goods, sentAt: a.sent_at, approvedAt: a.approved_at, createdAt: a.created_at })),
      invitations: await tx.query("select id, note, by_name, expires_at from sellers.invitations where used_at is null and withdrawn_at is null and expires_at > now() order by id desc"),
    }))
  }
  forStore(shop: string, id: string) { return this.at(shop, async (tx) => { const a = await inStore(tx, id); const { person, person_name, ...seller } = a
    // Until the approval only the applicant. Afterwards whoever the registry lets in, which the seller decides on the page for people.
    const people = a.place ? (await this.rights.people({ place: a.place }, tx)).map((p) => ({ person: p.person, name: p.name, owner: p.owner })) : [{ person, name: person_name, owner: true }]
    return { ...await whole(tx, a), people, seller: { ...seller, state: stateOf(a) } } }) }

  settle(shop: string, person: Staff, x: { [K in keyof Settings]?: Settings[K] | null | undefined }) {
    const given = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && v !== null)) as Partial<Settings>
    if (!person.platform && PLATFORMS.some((k) => given[k] !== undefined)) refuse("Only the platform decides whether a store takes sellers, who checks and judges them, whether they get emails, and where its own go.", 403)
    for (const k of INBOXES) { const to = given[k]; if (to !== undefined) { given[k] = to!.trim().toLowerCase() || null; if (given[k] && !z.email().max(254).safeParse(given[k]).success) refuse("That is no email address") } }
    for (const [k, [least, most]] of Object.entries(NUMBERS)) { const n = given[k as keyof typeof NUMBERS]; if (n !== undefined && n !== null && !(Number.isInteger(n) && n >= least && n <= most)) refuse(k === "commission" ? "The commission is from 0 to 90 percent, with two decimals at most" : `Choose a whole number from ${least} to ${most.toLocaleString("en")}`) }
    return this.at(shop, async (tx, store) => {
      await alone(tx, store.id)
      const was = await settingsOf(tx), now = { ...was, ...given }, changed = SETTINGS.filter((k) => now[k] !== was[k])
      if (was.trial && !now.trial && now.open && !(await newest(tx))?.lawyer) refuse("End the trial only once terms that a lawyer has checked are public.", 409)
      if (!changed.length) return { done: true }
      if (now.emails && !was.emails && !canTell(shop)) refuse("This store has no sender for emails on the back end yet.", 409)
      if (INBOXES.some((k) => now[k] && now[k] !== was[k] && !(dashboard() && senderFor(k === "store_inbox" ? "store" : "platform", shop)))) refuse("There is no sender for these emails on the back end yet.", 409)
      // A new address hears at once what waits.
      const told = (k: (typeof INBOXES)[number]) => k.replace("inbox", "told_at")
      // Whatever happened before the emails were switched on is never told.
      const since = "case when excluded.emails then case when stores.emails then stores.emails_at else now() end end"
      await tx.query(`insert into sellers.stores (${SETTINGS.join(", ")}, emails_at) values (${SETTINGS.map((_, i) => `$${i + 1}`).join(", ")}, case when $${SETTINGS.indexOf("emails") + 1} then now() end) on conflict (store) do update set ${SETTINGS.map((k) => `${k} = excluded.${k}`).join(", ")}, emails_at = ${since}, ${INBOXES.map((k) => `${told(k)} = case when stores.${k} is not distinct from excluded.${k} then stores.${told(k)} end`).join(", ")}, updated_at = now()`, [...SETTINGS.map((k) => now[k])])
      const say: Partial<Record<keyof Settings, string>> = { open: now.open ? "Opened the store to sellers" : "Stopped new sellers from joining", checked_by: `New sellers are checked by the ${now.checked_by}`, judged_by: `Disputes are judged by the ${now.judged_by}`, emails: now.emails ? "Sellers get emails about orders, returns and payouts" : "Sellers get no more emails about orders, returns and payouts", store_inbox: now.store_inbox ? "Chose where staff are told what waits for them" : "Staff get no more emails about what waits for them", platform_inbox: now.platform_inbox ? "Chose where the platform is told what waits for it" : "The platform gets no more emails about what waits for it", trial: now.trial ? "Selling by others is a trial here" : "Ended the trial of selling by others", commission: `New sellers are offered a commission of ${(now.commission ?? 0) / 100}%`, payout_days: `New sellers are offered a payout ${now.payout_days} days after delivery`, new_payout_days: `While a seller is new, its payout waits ${now.new_payout_days} days after delivery` }
      for (const k of changed) if (say[k]) await history.note(tx, shop, person, "sellers", say[k]!)
      if (changed.some((k) => ["new_days", "new_offers", "new_orders"].includes(k))) {
        for (const { id } of await tx.query<{ id: string }>("select id from sellers.applications where status = 'approved' and not closed order by id")) await this.cap(tx, id, person.account)
        await history.note(tx, shop, person, "sellers", `Limits for new sellers: ${now.new_offers} offers and ${now.new_orders} open orders, for ${now.new_days} days`)
      }
      if (changed.some((k) => ["dispute_days", "answer_days", "appeal_days"].includes(k))) await history.note(tx, shop, person, "sellers", `Disputes: open for ${now.dispute_days} days after delivery, ${now.answer_days} days for the seller to answer, ${now.appeal_days} days to ask the platform again`)
      return { done: true }
    })
  }

  publishTerms(shop: string, person: Staff, x: { words: string; lawyer: boolean; days?: number | null | undefined }) {
    const words = typed(x.words, 100_000, "The text") ?? refuse("The terms are empty"), days = x.days ?? NOTICE
    if (!(Number.isInteger(days) && days >= 14 && days <= 180)) refuse("Give sellers from 14 to 180 days to agree")
    return this.at(shop, async (tx, store) => {
      await alone(tx, store.id)
      const last = await newest(tx)
      if (!x.lawyer && !(await settingsOf(tx)).trial) refuse("Only terms that a lawyer has checked can become public. In a trial with sellers you know, the platform can allow a draft.", 409)
      if (last?.words === words && last.lawyer === x.lawyer) refuse("These terms are public already.", 409)
      const version = (last?.version ?? 0) + 1
      await tx.query("insert into sellers.terms (version, words, lawyer, due_at) values ($1, $2, $3, now() + make_interval(days => $4))", [version, words, x.lawyer, days])
      await history.note(tx, shop, person, "sellers", `Published version ${version} of the terms for sellers${x.lawyer ? ", and said that a lawyer has checked it" : " as a draft that no lawyer has checked"}`)
      return { done: true, version }
    })
  }

  invite(shop: string, person: Staff, given?: string | null) {
    const note = typed(given, 80, "The note")
    return this.at(shop, async (tx, store) => {
      await alone(tx, store.id)
      const settings = await settingsOf(tx)
      if (!settings.open) refuse("This store takes no sellers yet. The platform owner opens it for them.", 409)
      if (settings.commission === null) refuse("Say first which commission a new seller is offered.", 409)
      if (!(await newest(tx))) refuse("Publish the terms for sellers first, so that whoever comes knows what they agree to.", 409)
      const made = await link(tx, { note, by: person.name })
      await history.note(tx, shop, person, "sellers", "Invited a seller")
      return made
    })
  }
  withdraw(shop: string, person: Staff, invitation: number) {
    return this.at(shop, async (tx, store) => {
      if (!(await tx.query("update sellers.invitations set withdrawn_at = now() where id = $1 and used_at is null and withdrawn_at is null returning id", [invitation])).length) refuse("There is no such open invitation in this store", 404)
      await history.note(tx, shop, person, "sellers", "Withdrew the invitation of a seller")
      return { done: true }
    })
  }

  /** The store decides, or the platform alone where the store's settings say so. The platform can undo what the store did, and never the other way round. */
  decide(shop: string, person: Staff, id: string, act: Act, given?: string | null) {
    const rule = DECIDE[act], reason = typed(given, 1000, "The reason"), side = sideOf(person)
    if (rule.reason && !reason) refuse("Say why. The seller reads it.")
    return this.at(shop, async (tx, store) => {
      const a = await inStore(tx, id, true), settings = await settingsOf(tx)
      if (side === "store" && settings.checked_by === "platform" && ["approve", "return", "refuse"].includes(act)) refuse("In this store the platform checks new sellers.", 403)
      if (side === "store" && (a.stopped_by === "platform" || a.ended_by === "platform")) refuse("The platform decided this. Only the platform can change it.", 403)
      if (FOR.includes(act)) await this.apart(tx, person, { application: a.id })
      // Suspended again: only the platform, over a store that might end it. Suspended for its terms: anybody may stop it for a reason too.
      if (!rule.from.includes(stateOf(a)) || (act === "suspend" && a.stopped_by === side) || (act === "resume" && !a.stopped_by)) refuse(MOVED, 409)
      if (act === "approve") {
        const terms = await newest(tx)
        if (!terms || !(await agreedTo(tx, a.id, terms.id))) refuse("The seller hasn't agreed to the newest terms yet. Send the application back and say so.", 409)
        if (!terms!.lawyer && !settings.trial) refuse("The terms have to be checked by a lawyer first.", 409)
        const { seller, place } = await this.place(tx, store, a, person)
        await tx.query("update sellers.applications set status = 'approved', seller = $2, place = $3, approved_at = now(), reason = null, updated_at = now() where id = $1", [a.id, seller, place])
        // Asked again, because only now it is known which business this is: it may be one that sold before.
        await this.apart(tx, person, { application: a.id })
        await this.cap(tx, a.id, person.account)
        // Only this. Everybody else is invited on the page for people, and stays when the seller comes back after a while.
        await this.rights.give(a.person, { place }, { owner: true }, "sellers", tx, a.person_name)
      } else await this.move(tx, a, person.account, act === "return" ? { status: "filling", ended_by: null, reason } : act === "refuse" ? { status: "refused", ended_by: side, reason } : act === "suspend" ? { stopped_by: side, reason } : act === "resume" ? { stopped_by: null, reason: null } : { closed: true, ended_by: side, reason })
      await step(tx, a.id, side, person.name, act, reason)
      await history.note(tx, shop, person, "sellers", `${rule.says} seller ${a.number}`)
      return { done: true }
    })
  }
  limit(shop: string, person: Staff, id: string, limits: Application["limits"]) {
    return this.at(shop, async (tx, store) => {
      const a = await inStore(tx, id, true)
      if (a.limits === limits) return { done: true }
      await this.apart(tx, person, { application: a.id })
      await tx.query("update sellers.applications set limits = $2, updated_at = now() where id = $1", [a.id, limits])
      await this.cap(tx, a.id, person.account)
      await step(tx, a.id, sideOf(person), person.name, `limits_${limits ?? "usual"}`, null)
      await history.note(tx, shop, person, "sellers", limits === "lifted" ? `Took the limits for new sellers off seller ${a.number}` : limits === "kept" ? `Keeps the limits for new sellers on seller ${a.number}` : `Seller ${a.number} has the usual limits again`)
      return { done: true }
    })
  }

  /** The business and its place here, in the approval's own transaction: neither exists without the other. */
  private async place(tx: Tx, store: Known, a: Application, { account: by }: Staff) {
    const name = a.name!, country = a.country!, holds = (await this.rights.mine(a.person, tx)).filter((r) => r.owner)
    // The same business keeps its id, but only for somebody who still owns it: who was removed there can't come back in by applying again.
    const seller = (await this.whose.known(a.person, { name, company: a.company, country, registration: a.registration })).find((k) => holds.some((r) => r.place === k.place || (r.business === k.seller && !r.store && !r.place)))?.seller ?? (await this.registry.makeBusiness({ name, legalName: a.company, country, by }, tx)).id
    const there = await this.registry.placesIn(store.id, tx), had = there.find((p) => p.business === seller), taken = new Set(there.filter((p) => p !== had).map((p) => p.handle)), handle = handleOf(name)
    if (had && had.status !== "closed") refuse("This business has a place in this store already.", 409)
    let free = handle; for (let i = 2; taken.has(free); i++) free = `${handle}-${i}`
    // Who comes back gets the same place again.
    const place = had ? await this.registry.changePlace(had.id, { name, handle: free, status: "active", from: ["closed"], by }, tx) : await this.registry.makePlace({ store: store.id, business: seller, name, handle: free, by }, tx)
    const terms = { commission: a.commission!, fixed: 0, least: null, most: null, currency: null, onDelivery: false, by }, day = (after: number) => new Date(Date.now() + after * DAY).toISOString().slice(0, 10)
    const wait = a.new_days! > 0 ? a.new_payout_days! : a.payout_days!
    await this.registry.setTerms(place.id, { ...terms, firstDay: day(0), payoutDays: wait }, tx)
    if (wait !== a.payout_days) await this.registry.setTerms(place.id, { ...terms, firstDay: day(a.new_days!), payoutDays: a.payout_days! }, tx)
    return { seller, place: place.id }
  }

  // ---- For the people who sell

  /** What a link offers. Whoever has it may read this much. */
  look(token: string) { return this.byLink(token, async (tx, i, store) => { return { store: store.key, name: store.name, by: i.by_name } }) }
  private async byLink<T>(token: string, work: (tx: Tx, i: Invitation, store: Known) => Promise<T>, use = false) {
    const where = TOKEN.test(token) ? await this.whose.link(printOf(token)) : null, store = where && await this.registry.store(where.store)
    if (!where || !store) return refuse(GONE, 410)
    return this.in(where, async (tx) => work(tx, await invitationOf(tx, token, use), store))
  }

  accept(person: Seller, token: string) {
    return this.byLink(token, async (tx, i, store) => {
      await alone(tx, store.id)
      if (store.kind !== "marketplace" || !(await settingsOf(tx)).open) refuse("This store takes no sellers at the moment.", 409)
      const had = await tx.query<Application>(`select ${COLUMNS} from sellers.applications where person = $1`, [person.id])
      for (const a of had) if (!over(a) && (await this.has(tx, person, a))?.owner) refuse("You sell in this store already. Pass the link on to the person it is for.", 409)
      const id = newId("app")
      await tx.query("insert into sellers.applications (id, number, person, person_name, contact) select $1, coalesce(max(number), 0) + 1, $2, $3, $4 from sellers.applications", [id, person.id, person.name, person.name.slice(0, LENGTH.contact)])
      await step(tx, id, "seller", person.name, "began", null)
      await tx.query("update sellers.invitations set used_at = now() where id = $1", [i.id])
      return { id }
    }, true)
  }

  /** Each with the store it is in. A person has few, in as many stores. */
  async mine(person: Seller) {
    const held = await this.rights.mine(person.id), places = held.flatMap((r) => r.place ?? []), whole = held.flatMap((r) => (r.store || r.place ? [] : [r.business]))
    return { sellers: await Promise.all((await this.whose.of(person.id, places, whole)).map((m) => this.in(m, async (tx) => { const a = (await one(tx, m.id))!, store = (await this.registry.store(m.store, tx))!; return { id: a.id, store: store.key, storeName: store.name, name: a.name, state: stateOf(a), place: a.place } }))) }
  }

  async forSeller(person: Seller, id: string) {
    let at: StoreId | undefined
    const x = await this.own(person, id, undefined, async (tx, a, has) => {
      at = a.store as StoreId
      const store = (await this.registry.store(a.store, tx))!, { steps, settings: { commission, payout_days, new_payout_days, new_days }, ...rest } = await whole(tx, a), { limits: _, person: __, person_name: ___, ...seller } = a, sees = has.may.includes("seller.see")
      // Somebody who only sees to the offers comes here too, and reads no more than whose place it is.
      if (!sees) for (const d of [...DETAILS.filter((d) => d !== "name"), ...OFFER, "reason"] as const) seller[d] = null
      return { ...rest, ...(sees ? {} : { terms: null, agreed: [] }), ...has, seller: { ...seller, state: stateOf(a) }, store: { key: store.key, name: store.name }, offer: { commission, payout_days, new_payout_days, new_days },
        // Which person of the staff it was stays with the store.
        steps: sees ? steps.map((s) => (s.side === "seller" ? s : { ...s, who: null })) : [] }
    })
    // What a seller reads about being paid follows the store's rule. Asked when the other work is done, as it takes a connection of its own.
    return { ...x, later: (await this.ledger.rules("platform", at!)).way === "later" }
  }

  save(person: Seller, id: string, given: { [K in Detail]?: string | null | undefined }) {
    const x = Object.fromEntries(DETAILS.filter((d) => given[d] !== undefined).map((d) => [d, typed(given[d], LENGTH[d], "One of the answers")])) as Partial<Record<Detail, string | null>>
    if (x.email && !z.email().safeParse(x.email).success) refuse("This is not an email address")
    if (x.lang && x.lang !== "en" && x.lang !== "fr") refuse("Choose English or French")
    if (x.country) { x.country = x.country.toUpperCase(); if (!/^[A-Z]{2}$/.test(x.country)) refuse("Choose a country") }
    return this.own(person, id, "seller.profile", async (tx, a) => {
      const changed = (Object.keys(x) as Detail[]).filter((d) => x[d] !== a[d]), approved = a.status === "approved"
      if (over(a)) refuse(OVER, 409)
      if (a.status === "waiting") refuse("The store is checking what you sent. You can change it when it comes back.", 409)
      if (approved && changed.some((d) => CHECKED.includes(d))) refuse("The store has checked this. Ask the store to change it.", 409)
      if (approved) for (const d of changed) if (d in NEEDED && !x[d]) refuse(`Please fill in ${NEEDED[d as keyof typeof NEEDED]}`)
      if (!changed.length) return { done: true }
      await tx.query(`update sellers.applications set ${changed.map((d, i) => `${d} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`, [id, ...changed.map((d) => x[d])])
      if (approved) await step(tx, id, "seller", person.name, "details", null)
      // Whoever changes this may want that nobody hears of a changed account. So the old address hears of it.
      if (approved && a.place && a.email && changed.includes("email")) await alarm(tx, "address", { id: randomUUID(), place: a.place, store: (await this.registry.store(a.store, tx))!, to: { ...a, lang: a.lang as Lang | null }, page: "" })
      return { done: true }
    })
  }

  agree(person: Seller, id: string, terms: number) {
    return this.own(person, id, "owner", async (tx, a) => {
      const last = await newest(tx)
      if (over(a)) refuse(OVER, 409)
      if (last?.id !== terms) refuse("There are newer terms. Load the page again and read them first.", 409)
      if (!(await tx.query("insert into sellers.agreed (application, terms, person, name) values ($1, $2, $3, $4) on conflict do nothing returning terms", [id, terms, person.id, person.name])).length) return { done: true }
      await step(tx, id, "seller", person.name, "agreed", `Version ${last!.version}`)
      if (a.lapsed) await this.move(tx, a, person.id, { lapsed: false })
      return { done: true }
    })
  }

  /** `offer`: the figures that the page showed. Nobody agrees to others than they saw. */
  send(person: Seller, id: string, offer: Offer) {
    return this.own(person, id, "seller.profile", async (tx, a) => {
      const settings = await settingsOf(tx), last = await newest(tx)
      if (a.status !== "filling") refuse(MOVED, 409)
      const missing = (Object.keys(NEEDED) as (keyof typeof NEEDED)[]).filter((d) => !a[d]).map((d) => NEEDED[d])
      if (missing.length) refuse(`Still missing: ${missing.join(", ")}`)
      if (!last || !(await agreedTo(tx, id, last.id))) refuse("Read the newest terms and agree to them first.", 409)
      if (settings.commission === null || OFFER.some((k) => offer[k] !== settings[k])) refuse("The store has changed what it offers. Load the page again and look at them first.", 409)
      await tx.query("update sellers.applications set status = 'waiting', sent_at = now(), reason = null, commission = $2, payout_days = $3, new_payout_days = $4, new_days = $5, updated_at = now() where id = $1", [id, ...OFFER.map((k) => offer[k])])
      await step(tx, id, "seller", person.name, "send", null)
      return { done: true }
    })
  }
  /** Pausing and coming back. Leaving: before the approval the application is withdrawn, after it the place is closed for good. */
  act(person: Seller, id: string, act: "pause" | "resume" | "leave") {
    return this.own(person, id, "seller.close", async (tx, a) => {
      const state = stateOf(a)
      if (act === "leave" ? over(a) : act === "pause" ? state !== "active" : state !== "paused") refuse(MOVED, 409)
      // Whoever was suspended has something open with the store, and can't slip away from it.
      if (act === "leave" && a.stopped_by) refuse("You are suspended here. Ask the store to close your place.", 409)
      await this.move(tx, a, person.id, act === "leave" ? { ...(a.status === "approved" ? { closed: true } : { status: "withdrawn" }), ended_by: "seller", reason: null } : { paused: act === "pause" })
      await step(tx, id, "seller", person.name, act, null)
      return { done: true }
    })
  }

  // ---- What happens by itself, and the history

  /** Sellers whose day for agreeing to new terms is past are suspended until they agree. */
  async lapse() {
    for (const { id, ...where } of await this.whose.late()) await this.in(where, async (tx) => {
      const a = await one(tx, id, true), last = await newest(tx)
      // They may have agreed in this very moment.
      if (!a || a.lapsed || a.closed || !last || await agreedTo(tx, id, last.id)) return
      await this.move(tx, a, "sellers", { lapsed: true }); await step(tx, id, "system", null, "lapsed", null)
    })
  }
  history() { return this.whose.history(history.waiting) }
  taken(ids: string[]) { return this.whose.history((tx) => history.taken(tx, ids)) }

  /** The one way in which anything about a place changes after the approval, so that the registry always hears of it. */
  private async move(tx: Tx, was: Application, by: string, to: Partial<Pick<Application, "status" | "paused" | "stopped_by" | "lapsed" | "closed" | "ended_by" | "reason">>) {
    const now = { ...was, ...to }, keys = Object.keys(to) as (keyof typeof to)[], state = stateOf(now)
    await tx.query(`update sellers.applications set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`, [was.id, ...keys.map((k) => to[k])])
    if (!was.place || state === stateOf(was)) return
    // The registry knows no way from suspended to paused: the suspension ends, and the seller's own pause is still there.
    if (state === "paused" && stateOf(was) === "suspended") await this.registry.changePlace(was.place, { status: "active", by }, tx)
    await this.registry.changePlace(was.place, { status: state as PlaceStatus, by }, tx)
  }
}

// Each of these sees one store only: the transaction says which.
export const settingsOf = async (tx: Tx): Promise<Settings> => (await tx.query<Settings>(`select ${SETTINGS.join(", ")} from sellers.stores`))[0] ?? NEVER
const newest = async (tx: Tx): Promise<Terms | null> => (await tx.query<Terms>("select id, version, words, lawyer, due_at, published_at from sellers.terms order by version desc limit 1"))[0] ?? null
const agreedTo = async (tx: Tx, id: string, terms: number) => (await tx.query("select 1 from sellers.agreed where application = $1 and terms = $2", [id, terms])).length > 0
const one = async (tx: Tx, id: string, change = false) => (await tx.query<Application>(`select ${COLUMNS} from sellers.applications where id = $1${change ? " for update" : ""}`, [id]))[0]
/** One after the other, for what counts up or hangs on the store's settings. */
const alone = (tx: Tx, store: string) => tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`sellers ${store}`])
const step = (tx: Tx, id: string, side: Side, who: string | null, what: string, reason: string | null) => tx.query("insert into sellers.steps (application, side, who, what, reason) values ($1, $2, $3, $4, $5)", [id, side, who, what, reason])

/** Another store's seller looks the same as one that doesn't exist. */
const inStore = async (tx: Tx, id: string, change = false): Promise<Application> => await one(tx, id, change) ?? refuse(NONE, 404)
async function whole(tx: Tx, a: Application) {
  const settings = await settingsOf(tx)
  return {
    settings, terms: await newest(tx), limits: limitsOf(a, settings),
    agreed: await tx.query<{ terms: number; version: number; name: string; at: Date }>("select a.terms, t.version, a.name, a.at from sellers.agreed a join sellers.terms t on t.id = a.terms where a.application = $1 order by t.version desc", [a.id]),
    steps: await tx.query<{ side: Side; who: string | null; what: string; reason: string | null; at: Date }>("select side, who, what, reason, at from sellers.steps where application = $1 order by id desc limit 200", [a.id]),
  }
}
const newUntil = (a: Application, s: Settings) => new Date(a.approved_at!.getTime() + s.new_days * DAY)
function limitsOf(a: Application, s: Settings): Limits {
  const isNew = a.limits === "lifted" ? false : a.limits === "kept" || !a.approved_at || newUntil(a, s).getTime() > Date.now()
  return { isNew, offers: isNew ? s.new_offers : null, orders: isNew ? s.new_orders : null }
}

async function link(tx: Tx, { note, by }: { note: string | null; by: string }) {
  if ((await tx.query<{ n: number }>("select count(*)::int n from sellers.invitations where used_at is null and withdrawn_at is null and expires_at > now()"))[0]!.n >= MOST_OPEN) refuse(`There are ${MOST_OPEN} invitations already that nobody has used. Withdraw some first.`, 429)
  const token = randomBytes(32).toString("base64url")
  const [made] = await tx.query<{ expires_at: Date }>("insert into sellers.invitations (print, note, by_name, expires_at) values ($1, $2, $3, now() + make_interval(days => $4)) returning expires_at", [printOf(token), note, by, LINK_DAYS])
  // Shown once. In the link it comes after #, which browsers don't send to a server by themselves.
  return { token, expiresAt: made!.expires_at }
}
async function invitationOf(tx: Tx, token: string, use: boolean): Promise<Invitation> {
  const [i] = await tx.query<Invitation>(`select id, by_name from sellers.invitations where print = $1 and used_at is null and withdrawn_at is null and expires_at > now()${use ? " for update" : ""}`, [printOf(token)])
  return i ?? refuse(GONE, 410)
}
