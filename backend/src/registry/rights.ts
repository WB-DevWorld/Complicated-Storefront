import { Inject, Injectable } from "@nestjs/common"
import { type BusinessId, Database, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { Registry } from "./registry.service.js"

/**
 * Everything that is asked for by name in the back end, and where it is held. "place": for a business where it sells.
 * "store": for the business that owns the store. A name that ends in .see only shows. Add one together with the code
 * that asks for it: a right that does nothing misleads whoever gives it.
 */
export const RIGHTS = {
  "seller.see": "place", "seller.profile": "place", "seller.people": "place", "seller.disputes": "place", "seller.close": "place",
  "orders.see": "place", "orders.send": "place", "orders.refund": "place", "offers.see": "place", "offers.edit": "place", "money.see": "place", "account.see": "place", "account.change": "place", "reports.see": "place",
  "sellers.see": "store", "sellers.invite": "store", "sellers.decide": "store", "offers.decide": "store", "disputes.decide": "store", "ratings.moderate": "store",
  "payouts.propose": "store", "payouts.approve": "store", "ledger.correct": "store", "ledger.rules": "store", "store.people": "store", "orders.rules": "store", "plan.see": "store", "plan.change": "store", "store.open": "store",
} as const satisfies Record<string, "place" | "store">
export type Right = keyof typeof RIGHTS
export const ALL_RIGHTS = Object.keys(RIGHTS) as [Right, ...Right[]]
const looks = (right: Right) => right.endsWith(".see")
/** What goes on at a place that was suspended or closed: its paid orders are finished, its customers are answered, and it can leave (docs/architecture/SELLERS.md). */
const FINISHES: readonly Right[] = ["orders.send", "orders.refund", "seller.disputes", "seller.profile", "seller.close"]
const STOPPED = "This is suspended or closed. You can look at everything, but not change it."
/** Who may decide about the people there. */
const PEOPLE = { place: "seller.people", store: "store.people" } as const

/** Where something is done: in a seller's place, in a store, or for a whole business. The id comes from an address or a form, so it proves nothing. */
export type At = { place: PlaceId } | { store: StoreId } | { business: BusinessId }
/** Whose it really is, for `db.within`. `host`: whose store the place is in. */
export type Where = { business: BusinessId; store?: StoreId; place?: PlaceId; host?: BusinessId }
/** An owner, or exactly these rights until `lastDay` is over (UTC). */
export type Holds = { owner: true } | { owner?: false; rights: Right[]; lastDay?: string | null }
export type Held = { person: string; /** Empty until they were here themselves. */ name: string | null; business: BusinessId; store: StoreId | null; place: PlaceId | null; owner: boolean; rights: Right[]; lastDay: string | null; givenBy: string; givenAt: Date }
/** The same for a menu, with what each is called. */
export type Mine = Held & { names: { business: string; store: string | null; place: string | null } }

const NONE = "There is no such page, or it isn't yours"
const COLUMNS = `person, name, business, store, place, owner, rights, last_day::text as "lastDay", given_by as "givenBy", given_at as "givenAt"`
const NAMES = `json_build_object('business', (select b.name from registry.businesses b where b.id = people.business), 'store', (select s.name from registry.stores s where s.id = coalesce(people.store, (select p.store from registry.places p where p.id = people.place))), 'place', (select p.name from registry.places p where p.id = people.place))`
const STILL = "(last_day is null or last_day >= (now() at time zone 'UTC')::date)"
/** The rows that count at $1 business, $2 store, $3 place: those of the whole business, of this store of it, or of this place. */
const COVERS = "business = $1 and (store is null or store = $2) and (place is null or place = $3)"
const isPerson = (x: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)
const platformOwner = (person: string) => { const { OWNER_PERSON_ID: id } = process.env; return Boolean(id) && isPerson(person) && id!.toLowerCase() === person }

/**
 * Who may do what. `person` is AccessLobby's number, which the dashboard's server has proven. The platform's owner and
 * its staff reach every business; everybody else only what somebody gave them, and nothing of any other business.
 */
@Injectable()
export class Rights {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry) {}
  private do<T>(tx: Tx | undefined, work: (tx: Tx) => Promise<T>) { return tx ? this.db.inside(tx, "registry", work) : this.db.as("registry", work) }

  /**
   * Says whose it is, for `db.within`, or refuses. For somebody with nothing there it is as if it didn't exist (404),
   * so nobody learns which ids are real. Somebody who works there and may not do this hears so (403).
   */
  async must(person: string, right: Right, at: At, tx?: Tx): Promise<Where> {
    return this.do(tx, async (t) => {
      const found = await this.look(t, person, at)
      if (!found) return refuse(NONE, 404)
      if (!found.has(right)) return refuse("You may not do this. Ask the owner.", 403)
      if (found.stops(right)) return refuse(STOPPED, 403)
      return found.where
    })
  }
  /** The same as a yes or no, for a page that leaves out what isn't allowed. */
  async may(person: string, right: Right, at: At, tx?: Tx): Promise<boolean> {
    return this.do(tx, async (t) => { const f = await this.look(t, person, at); return Boolean(f?.has(right) && !f.stops(right)) })
  }
  /** Where this person has anything, for the first page and the menu. The platform's own staff aren't in it: they reach everything. */
  mine(person: string, tx?: Tx) { return this.do(tx, (t) => t.query<Mine>(`select ${COLUMNS}, ${NAMES} as names from registry.people where person = $1 and ${STILL} order by business, store nulls first, place nulls first`, [person])) }
  async isPlatform(person: string, tx?: Tx): Promise<boolean> {
    return platformOwner(person) || this.do(tx, async (t) => (await t.query(`select 1 from registry.staff where person = $1 and rights <> '{}' and ${STILL}`, [person])).length > 0)
  }
  /** What isn't about one business, such as our books beside Paystack's: for the platform's owner, and its staff who were given this right. */
  async mustPlatform(person: string, right: Right, tx?: Tx): Promise<void> {
    if (platformOwner(person)) return
    const [staff] = await this.do(tx, (t) => t.query<{ rights: Right[] }>(`select rights from registry.staff where person = $1 and rights <> '{}' and ${STILL}`, [person]))
    if (!staff) refuse(NONE, 404)
    if (!staff!.rights.includes(right)) refuse("You may not do this. Ask the owner.", 403)
  }

  /** For a page about one store or place: what this person may do there now. Every address decides again by itself. */
  here(person: string, at: At, tx?: Tx): Promise<{ where: Where; stopped: boolean; may: Right[] }> {
    return this.do(tx, async (t) => {
      const f = await this.look(t, person, at) ?? refuse(NONE, 404)
      return { where: f.where, stopped: f.stopped, may: ALL_RIGHTS.filter((r) => f.has(r) && !f.stops(r) && (!f.where.place || RIGHTS[r] === "place")) }
    })
  }
  /** The one who owns the platform, and none of its staff. */
  isOwner(person: string) { return platformOwner(person) }

  /** What to call a person in a history that people read. Without a name here it stays the number, for which the dashboard looks among its staff. */
  async called(person: string, tx?: Tx): Promise<string> {
    if (!isPerson(person)) return person
    return this.do(tx, async (t) => (await t.query<{ name: string }>("select name from registry.people where person = $1 and name is not null order by given_at desc limit 1", [person]))[0]?.name ?? person)
  }

  /** Everybody with something exactly here. Also those whose last day is over. */
  people(at: At, tx?: Tx) { return this.do(tx, async (t) => { const w = await this.where(t, at) ?? refuse(NONE, 404); return t.query<Held>(`select ${COLUMNS} from registry.people where business = $1 and store is not distinct from $2 and place is not distinct from $3 order by owner desc, given_at, id`, scope(w)) }) }

  /** For a person who looks after the people there: whose it is, and what they may give. Also while it is stopped, because this only shows. */
  decides(who: string, at: At, tx?: Tx): Promise<{ where: Where; stopped: boolean; give: { owner: boolean; rights: Right[] } }> {
    return this.do(tx, async (t) => {
      const mine = await this.look(t, who, at)
      if (!mine) return refuse(NONE, 404)
      if (!mine.has("place" in at ? PEOPLE.place : PEOPLE.store)) refuse("You may not decide about the people here. Ask the owner.", 403)
      return { where: mine.where, stopped: mine.stopped, give: mine.stopped ? { owner: false, rights: [] } : { owner: mine.owner, rights: ALL_RIGHTS.filter((r) => mine.has(r) && (!mine.where.place || RIGHTS[r] === "place")) } }
    })
  }
  /** Whether `by` may give exactly this here now. Refuses otherwise, and says whose it is. */
  mayGive(by: string, at: At, holds: Holds, tx?: Tx): Promise<Where> {
    return this.do(tx, async (t) => {
      const where = await this.where(t, at) ?? refuse(NONE, 404)
      sound(where, holds)
      await this.allowed(t, by, at, [{ owner: holds.owner === true, rights: holds.owner ? [] : holds.rights }])
      return where
    })
  }

  /**
   * Gives a person this and nothing else here, in place of what they had here. `by` a person: only somebody who
   * decides about the people here, and never more than they have themselves. `by` a program, such as "sellers": the
   * caller has checked.
   */
  give(person: string, at: At, holds: Holds, by: string, tx?: Tx, name: string | null = null): Promise<Held> {
    return this.do(tx, async (t) => {
      if (!isPerson(person)) refuse("This is not a person's number")
      const { where, had } = await this.turn(t, person, at), rights = holds.owner ? [] : [...new Set(holds.rights)].sort(), lastDay = holds.owner ? null : holds.lastDay ?? null
      sound(where, holds)
      await this.allowed(t, by, at, [had, { owner: holds.owner === true, rights }])
      if (had?.owner && !holds.owner) await this.anotherOwner(t, where, person)
      const [now] = await t.query<Held>(`insert into registry.people (business, store, place, person, owner, rights, last_day, given_by, name) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        on conflict (person, business, store, place) do update set owner = excluded.owner, rights = excluded.rights, last_day = excluded.last_day, given_by = excluded.given_by, given_at = now(), name = coalesce(excluded.name, people.name) returning ${COLUMNS}`, [...scope(where), person, holds.owner === true, rights, lastDay, by, name])
      await this.note(t, where, by, `${person} ${holds.owner ? "is an owner" : `may: ${rights.join(", ")}${lastDay ? `, until ${lastDay}` : ""}`}`)
      return now!
    })
  }
  /** Takes away what the person has here. Anybody may leave by themselves, only never the last owner. */
  take(person: string, at: At, by: string, tx?: Tx): Promise<void> {
    return this.do(tx, async (t) => {
      const { where, had } = await this.turn(t, person, at)
      if (person !== by) await this.allowed(t, by, at, [had])
      if (!had) return person === by && !(await this.look(t, by, at)) ? refuse(NONE, 404) : undefined
      if (had.owner) await this.anotherOwner(t, where, person)
      await t.query("delete from registry.people where business = $1 and store is not distinct from $2 and place is not distinct from $3 and person = $4", [...scope(where), person])
      await this.note(t, where, by, `${person} has nothing here any more`)
    })
  }

  /** What the platform's own staff may do, in every business. Without any rights the person is no longer staff. Only the platform's owner decides it. */
  staff(person: string, rights: Right[], by: string, lastDay: string | null = null, tx?: Tx): Promise<void> {
    return this.do(tx, async (t) => {
      if (!platformOwner(by)) refuse(NONE, 404)
      if (!isPerson(person)) refuse("This is not a person's number")
      await t.query("insert into registry.staff (person, rights, last_day, given_by) values ($1, $2, $3, $4) on conflict (person) do update set rights = excluded.rights, last_day = excluded.last_day, given_by = excluded.given_by, given_at = now()", [person, [...new Set(rights)].sort(), lastDay, by])
    })
  }

  private async where(t: Tx, at: At): Promise<Where | null> {
    if ("place" in at) { const p = await this.registry.place(at.place, t); return p && { business: p.business, store: p.store, place: p.id, host: p.host } }
    if ("store" in at) { const s = await this.registry.store(at.store, t); return s && { business: s.business, store: s.id } }
    const b = await this.registry.business(at.business, t); return b && { business: b.id }
  }
  /** Null: there is no such thing, or this person has nothing to do with it. */
  private async look(t: Tx, person: string, at: At) {
    const where = isPerson(person) ? await this.where(t, at) : null
    if (!where) return null
    if (platformOwner(person)) return { where, stopped: false, owner: true, has: (_: Right) => true, stops: (_: Right) => false }
    const [staff] = await t.query<{ rights: Right[] }>(`select rights from registry.staff where person = $1 and rights <> '{}' and ${STILL}`, [person])
    // In its own store a business is the seller too, so rights over the store count at its own place. At another seller's place they don't: that is another business.
    const rows = await t.query<{ owner: boolean; rights: Right[] }>(`select owner, rights from registry.people where person = $4 and ${COVERS} and ${STILL}`, [...scope(where, true), person])
    if (!staff && !rows.length) return null
    const owner = rows.some((r) => r.owner), all = new Set(rows.flatMap((r) => r.rights)), ours = new Set(staff?.rights)
    // Whoever owns only a place has nothing to say about the store it is in.
    const has = (right: Right) => ours.has(right) || ((owner || all.has(right)) && !("place" in at && RIGHTS[right] === "store"))
    // The platform's own staff go on working for a business that was stopped.
    const business = (await this.registry.business(where.business, t))!.status !== "active" && !staff, place = where.place && !staff ? (await this.registry.place(where.place, t))!.status : "active"
    const seat = place === "suspended" || place === "closed"
    return { where, stopped: business || seat, owner, has, stops: (right: Right) => !looks(right) && (business || (seat && !FINISHES.includes(right))) }
  }
  /** One change of people at a time for one business, so that two owners can't both leave in the same moment. */
  private async turn(t: Tx, person: string, at: At) {
    const where = await this.where(t, at) ?? refuse(NONE, 404)
    await t.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`registry people ${where.business}`])
    const [had] = await t.query<Held>(`select ${COLUMNS} from registry.people where business = $1 and store is not distinct from $2 and place is not distinct from $3 and person = $4`, [...scope(where), person])
    return { where, had }
  }
  /** Nobody gives or takes away more than they have, and only an owner decides about owners. */
  private async allowed(t: Tx, by: string, at: At, what: ({ owner: boolean; rights: Right[] } | undefined)[]) {
    if (!isPerson(by)) return
    const mine = await this.look(t, by, at)
    if (!mine) return refuse(NONE, 404)
    if (mine.stopped) refuse(STOPPED, 403)
    if (!mine.has("place" in at ? PEOPLE.place : PEOPLE.store)) refuse("You may not decide about the people here. Ask the owner.", 403)
    for (const x of what) if (x && !mine.owner && (x.owner || x.rights.some((r) => !mine.has(r)))) refuse(x.owner ? "Only an owner decides about owners" : "You can't give or take away more than you may do yourself", 403)
  }
  private async anotherOwner(t: Tx, where: Where, person: string) {
    // An owner of the whole business owns each of its stores and places too.
    const owners = await t.query(`select 1 from registry.people where ${COVERS} and owner and person <> $4 limit 1`, [...scope(where, true), person])
    if (!owners.length) refuse("Somebody has to stay the owner. Make another person an owner first.", 409)
  }
  private note(t: Tx, w: Where, by: string, what: string) { return t.query("insert into registry.history (business, store, place, who, what) values ($1, $2, $3, $4, $5)", [w.business, w.store ?? null, w.place ?? null, by, what]) }
}

/** Business, store and place. A person's row for a place doesn't repeat the store; a question names both. */
const scope = (w: Where, asking = false) => [w.business, w.place && !asking ? null : w.store ?? null, w.place ?? null]
/** What can be given at all, whoever gives it. */
function sound(where: Where, holds: Holds) {
  if (holds.owner) return
  if (!holds.rights.length) refuse("Choose at least one thing that this person may do")
  // In a seller's place nobody can decide about the store it is in.
  if (where.place && holds.rights.some((r) => RIGHTS[r] !== "place")) refuse("This can't be given in a seller's place")
}
