import { createHash, randomBytes, randomUUID } from "node:crypto"
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { z } from "zod"
import { Database, historyOf, refuse, Rounds, type Tx } from "../platform/index.js"
import { Places, type PlaceStatus } from "./places.js"
import { type Detail, DETAILS, type Seller, type Staff } from "./shapes.js"

type Side = "seller" | "store" | "platform" | "system"
type Judge = "store" | "platform"
export type Store = { store: string; open: boolean; checked_by: Judge; judged_by: Judge; trial: boolean; commission: number | null; payout_days: number; new_days: number; new_offers: number; new_orders: number }
type Terms = { id: number; version: number; words: string; lawyer: boolean; due_at: Date; published_at: Date }
type Application = { id: string; store: string; number: number; status: "filling" | "waiting" | "refused" | "withdrawn" | "approved"; business: string | null; place: string | null; paused: boolean; stopped_by: Judge | null; lapsed: boolean; closed: boolean
  ended_by: "seller" | Judge | null; reason: string | null; limits: "lifted" | "kept" | null; commission: number | null; payout_days: number | null; sent_at: Date | null; approved_at: Date | null; created_at: Date } & Record<Detail, string | null>
type Act = "approve" | "return" | "refuse" | "suspend" | "resume" | "close"
/** What people see: how far the application is, and after the approval how the place stands. */
type State = Exclude<Application["status"], "approved"> | PlaceStatus
/** How much a seller may do. Empty: as much as they like. */
export type Limits = { isNew: boolean; /** Offers at the same time. */ offers: number | null; /** Paid orders that aren't sent yet. */ orders: number | null }

const NEVER: Omit<Store, "store"> = { open: false, checked_by: "store", judged_by: "store", trial: false, commission: null, payout_days: 7, new_days: 90, new_offers: 50, new_orders: 20 }
const SETTINGS = Object.keys(NEVER) as (keyof typeof NEVER)[]
const NUMBERS = { commission: [0, 9000], payout_days: [0, 90], new_days: [0, 730], new_offers: [1, 100_000], new_orders: [1, 100_000] } as const
const PLATFORMS = ["open", "checked_by", "judged_by", "trial"] as const
const COLUMNS = `id, store, number, status, business, place, paused, stopped_by, lapsed, closed, ended_by, reason, limits, commission, payout_days, ${DETAILS.join(", ")}, sent_at, approved_at, created_at`
const LENGTH: Record<Detail, number> = { name: 80, company: 160, registration: 60, tax: 60, country: 2, address: 500, contact: 120, email: 254, phone: 40, goods: 1000 }
/** Without these nobody can check a seller. Registration and tax numbers aren't here: a trader may have none. */
const NEEDED = { name: "the name customers see", country: "the country", address: "the address", contact: "who to talk to", email: "an email address", phone: "a phone number", goods: "what you want to sell" } as const
/** Who the seller is. It was checked, so after the approval only the store can have it changed. */
const CHECKED: Detail[] = ["name", "company", "registration", "tax", "country"]
const DAY = 86_400_000, HOUR = 3600, LINK_DAYS = 7, MOST_OPEN = 50, MOST_HELPERS = 20, NOTICE = 30
const TOKEN = /^[A-Za-z0-9_-]{43}$/, printOf = (token: string) => createHash("sha256").update(token).digest("hex")
const NONE = "There is no such seller here.", MOVED = "Something changed here meanwhile. Load the page again.", OVER = "This can't be changed any more."
const GONE = "This invitation doesn't work any more. It was used or withdrawn, or it is older than seven days. Ask for a new one."
const history = historyOf("sellers")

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

/** How a business comes to sell in a store: invitation, application, terms, the check. And afterwards why it may or may not. */
@Injectable()
export class Sellers implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Places) private readonly places: Places, @Inject(Rounds) private readonly rounds: Rounds) {}
  private readonly as = <T>(work: (tx: Tx) => Promise<T>) => this.db.as("sellers", work)

  onModuleInit() { this.rounds.every("sellers.terms", () => HOUR, () => this.lapse()) }

  // ---- For other areas

  /** What this place may do at most. Null: nobody joined with this place, as in a store with one seller. */
  limitsOf(place: string): Promise<Limits | null> {
    return this.as(async (tx) => { const [a] = await tx.query<Application>(`select ${COLUMNS} from sellers.applications where place = $1`, [place]); return a ? limitsOf(a, await storeOf(tx, a.store)) : null })
  }

  // ---- For a store's staff

  list(shop: string) {
    return this.as(async (tx) => ({
      settings: await storeOf(tx, shop), terms: await newest(tx, shop),
      sellers: (await tx.query<Application>(`select ${COLUMNS} from sellers.applications where store = $1 order by (status = 'waiting') desc, sent_at desc nulls last, number desc`, [shop])).map((a) => ({ id: a.id, number: a.number, name: a.name, state: stateOf(a), lapsed: a.lapsed, goods: a.goods, sentAt: a.sent_at, approvedAt: a.approved_at, createdAt: a.created_at })),
      invitations: await tx.query("select id, note, by_name, expires_at from sellers.invitations where store = $1 and application is null and used_at is null and withdrawn_at is null and expires_at > now() order by id desc", [shop]),
    }))
  }
  forStore(shop: string, id: string) { return this.as(async (tx) => { const a = await inStore(tx, shop, id); return { ...await whole(tx, a), seller: { ...a, state: stateOf(a) } } }) }

  settle(shop: string, person: Staff, x: { [K in keyof typeof NEVER]?: Store[K] | null | undefined }) {
    const given = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined && v !== null)) as Partial<Store>
    if (!person.platform && PLATFORMS.some((k) => given[k] !== undefined)) refuse("Only the platform decides whether a store takes sellers, and who checks and judges them.", 403)
    if (given.open && !this.places.ready) refuse("Sellers can't join a store yet: the list of businesses and stores isn't connected.", 409)
    for (const [k, [least, most]] of Object.entries(NUMBERS)) { const n = given[k as keyof typeof NUMBERS]; if (n !== undefined && n !== null && !(Number.isInteger(n) && n >= least && n <= most)) refuse(k === "commission" ? "The commission is from 0 to 90 percent, with two decimals at most" : `Choose a whole number from ${least} to ${most.toLocaleString("en")}`) }
    return this.as(async (tx) => {
      await alone(tx, shop)
      const was = await storeOf(tx, shop), now = { ...was, ...given }, changed = SETTINGS.filter((k) => now[k] !== was[k])
      if (was.trial && !now.trial && now.open && !(await newest(tx, shop))?.lawyer) refuse("End the trial only once terms that a lawyer has checked are public.", 409)
      if (!changed.length) return { done: true }
      await tx.query(`insert into sellers.stores (store, ${SETTINGS.join(", ")}) values ($1, ${SETTINGS.map((_, i) => `$${i + 2}`).join(", ")}) on conflict (store) do update set ${SETTINGS.map((k) => `${k} = excluded.${k}`).join(", ")}, updated_at = now()`, [shop, ...SETTINGS.map((k) => now[k])])
      const say: Partial<Record<keyof typeof NEVER, string>> = { open: now.open ? "Opened the store to sellers" : "Stopped new sellers from joining", checked_by: `New sellers are checked by the ${now.checked_by}`, judged_by: `Disputes are judged by the ${now.judged_by}`, trial: now.trial ? "Selling by others is a trial here" : "Ended the trial of selling by others", commission: `New sellers are offered a commission of ${(now.commission ?? 0) / 100}%`, payout_days: `New sellers are offered a payout ${now.payout_days} days after delivery` }
      for (const k of changed) if (say[k]) await history.note(tx, shop, person, "sellers", say[k]!)
      if (changed.some((k) => k.startsWith("new_"))) await history.note(tx, shop, person, "sellers", `Limits for new sellers: ${now.new_offers} offers and ${now.new_orders} open orders, for ${now.new_days} days`)
      return { done: true }
    })
  }

  publishTerms(shop: string, person: Staff, x: { words: string; lawyer: boolean; days?: number | null | undefined }) {
    const words = typed(x.words, 100_000, "The text") ?? refuse("The terms are empty"), days = x.days ?? NOTICE
    if (!(Number.isInteger(days) && days >= 14 && days <= 180)) refuse("Give sellers from 14 to 180 days to agree")
    return this.as(async (tx) => {
      await alone(tx, shop)
      const last = await newest(tx, shop)
      if (!x.lawyer && !(await storeOf(tx, shop)).trial) refuse("Only terms that a lawyer has checked can become public. In a trial with sellers you know, the platform can allow a draft.", 409)
      if (last?.words === words && last.lawyer === x.lawyer) refuse("These terms are public already.", 409)
      const version = (last?.version ?? 0) + 1
      await tx.query("insert into sellers.terms (store, version, words, lawyer, due_at) values ($1, $2, $3, $4, now() + make_interval(days => $5))", [shop, version, words, x.lawyer, days])
      await history.note(tx, shop, person, "sellers", `Published version ${version} of the terms for sellers${x.lawyer ? ", and said that a lawyer has checked it" : " as a draft that no lawyer has checked"}`)
      return { done: true, version }
    })
  }

  invite(shop: string, person: Staff, given?: string | null) {
    const note = typed(given, 80, "The note")
    return this.as(async (tx) => {
      await alone(tx, shop)
      const settings = await storeOf(tx, shop)
      if (!settings.open) refuse("This store takes no sellers yet. The platform owner opens it for them.", 409)
      if (settings.commission === null) refuse("Say first which commission a new seller is offered.", 409)
      if (!(await newest(tx, shop))) refuse("Publish the terms for sellers first, so that whoever comes knows what they agree to.", 409)
      const made = await link(tx, { store: shop, application: null, note, by: person.name })
      await history.note(tx, shop, person, "sellers", "Invited a seller")
      return made
    })
  }
  withdraw(shop: string, person: Staff, invitation: number) {
    return this.as(async (tx) => {
      if (!(await tx.query("update sellers.invitations set withdrawn_at = now() where id = $1 and store = $2 and application is null and used_at is null and withdrawn_at is null returning id", [invitation, shop])).length) refuse("There is no such open invitation in this store", 404)
      await history.note(tx, shop, person, "sellers", "Withdrew the invitation of a seller")
      return { done: true }
    })
  }

  /** The store decides, or the platform alone where the store's settings say so. The platform can undo what the store did, and never the other way round. */
  decide(shop: string, person: Staff, id: string, act: Act, given?: string | null) {
    const rule = DECIDE[act], reason = typed(given, 1000, "The reason"), side = sideOf(person)
    if (rule.reason && !reason) refuse("Say why. The seller reads it.")
    return this.as(async (tx) => {
      const a = await inStore(tx, shop, id, true), settings = await storeOf(tx, shop)
      if (side === "store" && settings.checked_by === "platform" && ["approve", "return", "refuse"].includes(act)) refuse("In this store the platform checks new sellers.", 403)
      if (side === "store" && (a.stopped_by === "platform" || a.ended_by === "platform")) refuse("The platform decided this. Only the platform can change it.", 403)
      // Suspended again: only the platform, over a store that might end it. Suspended for its terms: anybody may stop it for a reason too.
      if (!rule.from.includes(stateOf(a)) || (act === "suspend" && a.stopped_by === side) || (act === "resume" && !a.stopped_by)) refuse(MOVED, 409)
      if (act === "approve") {
        const terms = await newest(tx, shop)
        if (!terms || !(await agreedTo(tx, a.id, terms.id))) refuse("The seller hasn't agreed to the newest terms yet. Send the application back and say so.", 409)
        if (!terms!.lawyer && !settings.trial) refuse("The terms have to be checked by a lawyer first.", 409)
        const owner = (await tx.query<{ person: string }>("select person from sellers.people where application = $1 and role = 'owner'", [a.id]))[0]!.person
        const made = await this.places.make(tx, { store: shop, name: a.name!, company: a.company, country: a.country!, commission: a.commission!, payoutDays: a.payout_days!, owner })
        for (const { person: helper } of await tx.query<{ person: string }>("select person from sellers.people where application = $1 and role = 'helper'", [a.id])) await this.places.join(tx, made.place, helper)
        await tx.query("update sellers.applications set status = 'approved', business = $2, place = $3, approved_at = now(), reason = null, updated_at = now() where id = $1", [a.id, made.business, made.place])
      } else await this.move(tx, a, act === "return" ? { status: "filling", ended_by: null, reason } : act === "refuse" ? { status: "refused", ended_by: side, reason } : act === "suspend" ? { stopped_by: side, reason } : act === "resume" ? { stopped_by: null, reason: null } : { closed: true, ended_by: side, reason })
      await step(tx, a.id, side, person.name, act, reason)
      await history.note(tx, shop, person, "sellers", `${rule.says} seller ${a.number}`)
      return { done: true }
    })
  }
  limit(shop: string, person: Staff, id: string, limits: Application["limits"]) {
    return this.as(async (tx) => {
      const a = await inStore(tx, shop, id, true)
      if (a.limits === limits) return { done: true }
      await tx.query("update sellers.applications set limits = $2, updated_at = now() where id = $1", [a.id, limits])
      await step(tx, a.id, sideOf(person), person.name, `limits_${limits ?? "usual"}`, null)
      await history.note(tx, shop, person, "sellers", limits === "lifted" ? `Took the limits for new sellers off seller ${a.number}` : limits === "kept" ? `Keeps the limits for new sellers on seller ${a.number}` : `Seller ${a.number} has the usual limits again`)
      return { done: true }
    })
  }

  // ---- For the people who sell

  /** What a link offers. Whoever has it may read this much. */
  look(token: string) { return this.as(async (tx) => { const i = await invitationOf(tx, token); return { store: i.store, by: i.by_name, helper: i.application !== null, seller: i.application ? (await one(tx, i.application))?.name ?? null : null } }) }

  accept(person: Seller, token: string) {
    return this.as(async (tx) => {
      const i = await invitationOf(tx, token, true)
      let id = i.application
      if (id) {
        if ((await roleOf(tx, person, id)) !== null) refuse("You work for this seller already. Pass the link on to the person it is for.", 409)
        const a = (await one(tx, id, true))!
        if ((await tx.query("select 1 from sellers.people where application = $1", [id])).length > MOST_HELPERS) refuse(`At most ${MOST_HELPERS} people can help one seller.`, 409)
        await tx.query("insert into sellers.people (application, person, name, role) values ($1, $2, $3, 'helper')", [id, person.id, person.name])
        if (a.place) await this.places.join(tx, a.place, person.id)
        await step(tx, id, "seller", person.name, "joined", null)
      } else {
        await alone(tx, i.store)
        if (!(await storeOf(tx, i.store)).open) refuse("This store takes no sellers at the moment.", 409)
        const had = await tx.query<Application>(`select ${COLUMNS} from sellers.applications a where store = $1 and exists (select 1 from sellers.people w where w.application = a.id and w.person = $2 and w.role = 'owner')`, [i.store, person.id])
        if (had.some((a) => !over(a))) refuse("You sell in this store already. Pass the link on to the person it is for.", 409)
        id = `app_${randomUUID()}`
        await tx.query("insert into sellers.applications (id, store, number, contact) select $1, $2, coalesce(max(number), 0) + 1, $3 from sellers.applications where store = $2", [id, i.store, person.name.slice(0, LENGTH.contact)])
        await tx.query("insert into sellers.people (application, person, name, role) values ($1, $2, $3, 'owner')", [id, person.id, person.name])
        await step(tx, id, "seller", person.name, "began", null)
      }
      await tx.query("update sellers.invitations set used_at = now() where id = $1", [i.id])
      return { id }
    })
  }

  mine(person: Seller) {
    return this.as(async (tx) => ({ sellers: (await tx.query<Application & { role: string }>(`select ${COLUMNS.replace(/\w+/g, "a.$&")}, w.role from sellers.applications a join sellers.people w on w.application = a.id where w.person = $1 order by a.created_at`, [person.id])).map((a) => ({ id: a.id, store: a.store, name: a.name, state: stateOf(a), role: a.role })) }))
  }

  forSeller(person: Seller, id: string) {
    return this.as(async (tx) => {
      const { a, role } = await own(tx, person, id), { steps, settings: { commission, payout_days, new_days }, ...rest } = await whole(tx, a), { limits: _, ...seller } = a
      return { ...rest, role, seller: { ...seller, state: stateOf(a) }, offer: { commission, payout_days, new_days },
        // Which person of the staff it was stays with the store.
        steps: steps.map((s) => (s.side === "seller" ? s : { ...s, who: null })),
        invitations: role === "owner" ? await tx.query("select id, note, expires_at from sellers.invitations where application = $1 and used_at is null and withdrawn_at is null and expires_at > now() order by id desc", [id]) : [] }
    })
  }

  save(person: Seller, id: string, given: { [K in Detail]?: string | null | undefined }) {
    const x = Object.fromEntries(DETAILS.filter((d) => given[d] !== undefined).map((d) => [d, typed(given[d], LENGTH[d], "One of the answers")])) as Partial<Record<Detail, string | null>>
    if (x.email && !z.email().safeParse(x.email).success) refuse("This is not an email address")
    if (x.country) { x.country = x.country.toLowerCase(); if (!/^[a-z]{2}$/.test(x.country)) refuse("Choose a country") }
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, "owner"), changed = (Object.keys(x) as Detail[]).filter((d) => x[d] !== a[d]), approved = a.status === "approved"
      if (over(a)) refuse(OVER, 409)
      if (a.status === "waiting") refuse("The store is checking what you sent. You can change it when it comes back.", 409)
      if (approved && changed.some((d) => CHECKED.includes(d))) refuse("The store has checked this. Ask the store to change it.", 409)
      if (approved) for (const d of changed) if (d in NEEDED && !x[d]) refuse(`Please fill in ${NEEDED[d as keyof typeof NEEDED]}`)
      if (!changed.length) return { done: true }
      await tx.query(`update sellers.applications set ${changed.map((d, i) => `${d} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`, [id, ...changed.map((d) => x[d])])
      if (approved) await step(tx, id, "seller", person.name, "details", null)
      return { done: true }
    })
  }

  agree(person: Seller, id: string, terms: number) {
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, "owner"), last = await newest(tx, a.store)
      if (over(a)) refuse(OVER, 409)
      if (last?.id !== terms) refuse("There are newer terms. Load the page again and read them first.", 409)
      if (!(await tx.query("insert into sellers.agreed (application, terms, person, name) values ($1, $2, $3, $4) on conflict do nothing returning terms", [id, terms, person.id, person.name])).length) return { done: true }
      await step(tx, id, "seller", person.name, "agreed", `Version ${last!.version}`)
      if (a.lapsed) await this.move(tx, a, { lapsed: false })
      return { done: true }
    })
  }

  /** `offer`: the figures that the page showed. Nobody agrees to others than they saw. */
  send(person: Seller, id: string, offer: { commission: number; payout_days: number }) {
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, "owner"), settings = await storeOf(tx, a.store), last = await newest(tx, a.store)
      if (a.status !== "filling") refuse(MOVED, 409)
      const missing = (Object.keys(NEEDED) as (keyof typeof NEEDED)[]).filter((d) => !a[d]).map((d) => NEEDED[d])
      if (missing.length) refuse(`Still missing: ${missing.join(", ")}`)
      if (!last || !(await agreedTo(tx, id, last.id))) refuse("Read the newest terms and agree to them first.", 409)
      if (settings.commission === null || offer.commission !== settings.commission || offer.payout_days !== settings.payout_days) refuse("The store has changed its commission or its days until payout. Load the page again and look at them first.", 409)
      await tx.query("update sellers.applications set status = 'waiting', sent_at = now(), reason = null, commission = $2, payout_days = $3, updated_at = now() where id = $1", [id, offer.commission, offer.payout_days])
      await step(tx, id, "seller", person.name, "send", null)
      return { done: true }
    })
  }
  /** Pausing and coming back. Leaving: before the approval the application is withdrawn, after it the place is closed for good. */
  act(person: Seller, id: string, act: "pause" | "resume" | "leave") {
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, "owner"), state = stateOf(a)
      if (act === "leave" ? over(a) : act === "pause" ? state !== "active" : state !== "paused") refuse(MOVED, 409)
      // Whoever was suspended has something open with the store, and can't slip away from it.
      if (act === "leave" && a.stopped_by) refuse("You are suspended here. Ask the store to close your place.", 409)
      await this.move(tx, a, act === "leave" ? { ...(a.status === "approved" ? { closed: true } : { status: "withdrawn" }), ended_by: "seller", reason: null } : { paused: act === "pause" })
      await step(tx, id, "seller", person.name, act, null)
      return { done: true }
    })
  }

  inviteHelper(person: Seller, id: string, given?: string | null) {
    const note = typed(given, 80, "The note")
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, "owner")
      if (over(a)) refuse(OVER, 409)
      return link(tx, { store: a.store, application: id, note, by: person.name })
    })
  }
  withdrawHelper(person: Seller, id: string, invitation: number) {
    return this.as(async (tx) => {
      await own(tx, person, id, "owner")
      if (!(await tx.query("update sellers.invitations set withdrawn_at = now() where id = $1 and application = $2 and used_at is null and withdrawn_at is null returning id", [invitation, id])).length) refuse("There is no such open invitation", 404)
      return { done: true }
    })
  }
  /** An owner removes a helper, and a helper can leave. The owner stays: without one nobody answers for the seller. */
  removePerson(person: Seller, id: string, who: string) {
    return this.as(async (tx) => {
      const { a } = await own(tx, person, id, who === person.id ? undefined : "owner")
      const [gone] = await tx.query<{ name: string }>("delete from sellers.people where application = $1 and person = $2 and role = 'helper' returning name", [id, who])
      if (!gone) refuse("This person doesn't help here, or is the owner", 404)
      if (a.place) await this.places.leave(tx, a.place, who)
      await step(tx, id, "seller", person.name, "left", gone!.name)
      return { done: true }
    })
  }

  // ---- What happens by itself, and the history

  /** Sellers whose day for agreeing to new terms is past are suspended until they agree. */
  lapse() {
    return this.as(async (tx) => {
      const late = await tx.query<Application>(`select ${COLUMNS} from sellers.applications p where status = 'approved' and not closed and not lapsed
        and exists (select 1 from sellers.terms t where t.store = p.store and t.due_at < now() and t.version > coalesce((select max(v.version) from sellers.agreed g join sellers.terms v on v.id = g.terms where g.application = p.id), 0)) for update of p`)
      for (const a of late) { await this.move(tx, a, { lapsed: true }); await step(tx, a.id, "system", null, "lapsed", null) }
    })
  }
  history() { return this.as(history.waiting) }
  taken(ids: string[]) { return this.as((tx) => history.taken(tx, ids)) }

  /** The one way in which anything about a place changes after the approval, so that the registry always hears of it. */
  private async move(tx: Tx, was: Application, to: Partial<Pick<Application, "status" | "paused" | "stopped_by" | "lapsed" | "closed" | "ended_by" | "reason">>) {
    const now = { ...was, ...to }, keys = Object.keys(to) as (keyof typeof to)[], state = stateOf(now)
    await tx.query(`update sellers.applications set ${keys.map((k, i) => `${k} = $${i + 2}`).join(", ")}, updated_at = now() where id = $1`, [was.id, ...keys.map((k) => to[k])])
    if (was.place && state !== stateOf(was)) await this.places.set(tx, was.place, state as PlaceStatus)
  }
}

const storeOf = async (tx: Tx, store: string): Promise<Store> => (await tx.query<Store>(`select store, ${SETTINGS.join(", ")} from sellers.stores where store = $1`, [store]))[0] ?? { store, ...NEVER }
const newest = async (tx: Tx, store: string): Promise<Terms | null> => (await tx.query<Terms>("select id, version, words, lawyer, due_at, published_at from sellers.terms where store = $1 order by version desc limit 1", [store]))[0] ?? null
const agreedTo = async (tx: Tx, id: string, terms: number) => (await tx.query("select 1 from sellers.agreed where application = $1 and terms = $2", [id, terms])).length > 0
const one = async (tx: Tx, id: string, change = false) => (await tx.query<Application>(`select ${COLUMNS} from sellers.applications where id = $1${change ? " for update" : ""}`, [id]))[0]
/** One after the other, for what counts up or hangs on the store's settings. */
const alone = (tx: Tx, store: string) => tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`sellers ${store}`])
const step = (tx: Tx, id: string, side: Side, who: string | null, what: string, reason: string | null) => tx.query("insert into sellers.steps (application, side, who, what, reason) values ($1, $2, $3, $4, $5)", [id, side, who, what, reason])

/** Another store's seller looks the same as one that doesn't exist. */
async function inStore(tx: Tx, store: string, id: string, change = false): Promise<Application> { const a = await one(tx, id, change); return a?.store === store ? a : refuse(NONE, 404) }
const roleOf = async (tx: Tx, person: Seller, id: string) => (await tx.query<{ role: "owner" | "helper" }>("select role from sellers.people where application = $1 and person = $2", [id, person.id]))[0]?.role ?? null
async function own(tx: Tx, person: Seller, id: string, need?: "owner") {
  // In this order, so that nobody waits for a seller that isn't theirs.
  const role = await roleOf(tx, person, id), a = role && await one(tx, id, need !== undefined)
  if (!a || !role) return refuse(NONE, 404)
  if (need && role !== need) refuse("Only the owner of this seller can do that.", 403)
  return { a, role }
}
async function whole(tx: Tx, a: Application) {
  const settings = await storeOf(tx, a.store)
  return {
    settings, terms: await newest(tx, a.store), limits: limitsOf(a, settings),
    agreed: await tx.query<{ terms: number; version: number; name: string; at: Date }>("select a.terms, t.version, a.name, a.at from sellers.agreed a join sellers.terms t on t.id = a.terms where a.application = $1 order by t.version desc", [a.id]),
    people: await tx.query("select person, name, role, since from sellers.people where application = $1 order by role desc, since", [a.id]),
    steps: await tx.query<{ side: Side; who: string | null; what: string; reason: string | null; at: Date }>("select side, who, what, reason, at from sellers.steps where application = $1 order by id desc limit 200", [a.id]),
  }
}
function limitsOf(a: Application, s: Store): Limits {
  const isNew = a.limits === "lifted" ? false : a.limits === "kept" || !a.approved_at || a.approved_at.getTime() + s.new_days * DAY > Date.now()
  return { isNew, offers: isNew ? s.new_offers : null, orders: isNew ? s.new_orders : null }
}

async function link(tx: Tx, { store, application, note, by }: { store: string; application: string | null; note: string | null; by: string }) {
  if ((await tx.query<{ n: number }>("select count(*)::int n from sellers.invitations where store = $1 and application is not distinct from $2 and used_at is null and withdrawn_at is null and expires_at > now()", [store, application]))[0]!.n >= MOST_OPEN) refuse(`There are ${MOST_OPEN} invitations already that nobody has used. Withdraw some first.`, 429)
  const token = randomBytes(32).toString("base64url")
  const [made] = await tx.query<{ expires_at: Date }>("insert into sellers.invitations (store, application, print, note, by_name, expires_at) values ($1, $2, $3, $4, $5, now() + make_interval(days => $6)) returning expires_at", [store, application, printOf(token), note, by, LINK_DAYS])
  // Shown once. In the link it comes after #, which browsers don't send to a server by themselves.
  return { token, expiresAt: made!.expires_at }
}
async function invitationOf(tx: Tx, token: string, use = false) {
  const [i] = TOKEN.test(token) ? await tx.query<{ id: number; store: string; application: string | null; by_name: string }>(`select id, store, application, by_name from sellers.invitations where print = $1 and used_at is null and withdrawn_at is null and expires_at > now()${use ? " for update" : ""}`, [printOf(token)]) : []
  if (!i) return refuse(GONE, 410)
  const a = i.application && await one(tx, i.application)
  return a && over(a) ? refuse(GONE, 410) : i
}
