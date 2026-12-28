import { Inject, Injectable } from "@nestjs/common"
import { type Area, type BusinessId, Database, Events, newBusinessId, newPlaceId, newStoreId, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { businessChanged, placeChanged, selling, storeChanged } from "./events.js"

export type BusinessStatus = "active" | "suspended" | "closed"
export type StoreKind = "single" | "marketplace"
export type StoreStatus = "preparing" | "open" | "paused" | "suspended" | "closed"
export type PlaceStatus = "active" | "paused" | "suspended" | "closed"

export type Business = { id: BusinessId; name: string; legalName: string | null; country: string; status: BusinessStatus; /** One of the companies of the platform's owner. */ ours: boolean; madeAt: Date }
/** `key`: the shop's short name elsewhere. `own`: the seller place of the store's own business, which every store has. */
export type Store = { id: StoreId; business: BusinessId; key: string; name: string; kind: StoreKind; status: StoreStatus; /** Other stores' search may show it. */ found: boolean; own: PlaceId; madeAt: Date }
/** `business` sells in the store of `host`. `sells`: something may be sold now, because the place and both businesses are active and the store is open. */
export type Place = { id: PlaceId; store: StoreId; business: BusinessId; host: BusinessId; own: boolean; name: string; handle: string; status: PlaceStatus; sells: boolean; joinedAt: Date }
/** `commission` in hundredths of a percent. Amounts in whole minor units of `currency`. */
export type Terms = { firstDay: string; commission: number; fixed: number; least: number | null; most: number | null; currency: string | null; /** Commission counts on delivery too. */ onDelivery: boolean; payoutDays: number }
export type Limits = { offers: number | null; orders: number | null }
/** What another system calls a business or a store: ("medusa", "sales_channel", "sc_…"), ("erpnext", "company", "…"), ("accesslobby", "organization", "…"). */
export type Known = { system: string; kind: string; theirs: string }

const BUSINESS = `id, name, legal_name as "legalName", country, status, ours, made_at as "madeAt"`
const STORES = `select s.id, s.business, s.key, s.name, s.kind, s.status, s.found, (select p.id from registry.places p where p.store = s.id and p.own) as own, s.made_at as "madeAt" from registry.stores s`
/** The one answer to whether something may be sold now. */
const SELLS = "p.status = 'active' and s.status = 'open' and b.status = 'active' and h.status = 'active'"
const PLACES = `select p.id, p.store, p.business, p.host, p.own, p.name, p.handle, p.status, p.joined_at as "joinedAt", ${SELLS} as sells
  from registry.places p join registry.stores s on s.id = p.store join registry.businesses b on b.id = p.business join registry.businesses h on h.id = p.host`
/** The platform's own business, which has the stores that nobody else has. */
const HOUSE: Known = { system: "platform", kind: "house", theirs: "house" }
const FREE: Terms = { firstDay: "1970-01-01", commission: 0, fixed: 0, least: null, most: null, currency: null, onDelivery: false, payoutDays: 0 }
/** From which status a place may come to another. */
const FROM: Record<PlaceStatus, PlaceStatus[]> = { active: ["paused", "suspended", "closed"], paused: ["active"], suspended: ["active", "paused"], closed: ["active", "paused", "suspended"] }

/**
 * Who is who on the platform. It answers with facts and keeps them right; whether a person may ask or change is
 * checked before. `by`: AccessLobby's number of the person, or the name of the program, for the history.
 * With `tx`, another area's open transaction, a change is kept together with that area's own, or not at all.
 */
@Injectable()
export class Registry {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events) {}
  private do<T>(tx: Tx | undefined, work: (tx: Tx) => Promise<T>) { return tx ? this.db.inside(tx, "registry", work) : this.db.as("registry", work) }
  private one<T extends object>(tx: Tx | undefined, sql: string, values: unknown[]) { return this.do(tx, async (t) => (await t.query<T>(sql, values))[0] ?? null) }

  business(id: BusinessId, tx?: Tx) { return this.one<Business>(tx, `select ${BUSINESS} from registry.businesses where id = $1`, [id]) }
  store(id: StoreId, tx?: Tx) { return this.one<Store>(tx, `${STORES} where s.id = $1`, [id]) }
  storeByKey(key: string, tx?: Tx) { return this.one<Store>(tx, `${STORES} where s.key = $1`, [key]) }
  place(id: PlaceId, tx?: Tx) { return this.one<Place>(tx, `${PLACES} where p.id = $1`, [id]) }
  storesOf(business: BusinessId, tx?: Tx) { return this.do(tx, (t) => t.query<Store>(`${STORES} where s.business = $1 order by s.made_at, s.id`, [business])) }
  /** Every store where several businesses may sell. */
  marketplaces(tx?: Tx) { return this.do(tx, (t) => t.query<Store>(`${STORES} where s.kind = 'marketplace' order by s.made_at, s.id`)) }
  placesIn(store: StoreId, tx?: Tx) { return this.do(tx, (t) => t.query<Place>(`${PLACES} where p.store = $1 order by p.joined_at, p.id`, [store])) }
  placesOf(business: BusinessId, tx?: Tx) { return this.do(tx, (t) => t.query<Place>(`${PLACES} where p.business = $1 order by p.joined_at, p.id`, [business])) }

  /** Work for the shop with this short name, as the dashboard names it, reaching only its rows. A shop that nobody has told the registry of gets a store of the platform's own business. */
  async inShop<T>(shop: string, area: Area, work: (tx: Tx) => Promise<T>): Promise<T> {
    const whom = await this.one<{ business: BusinessId; store: StoreId }>(undefined, "select business, store from registry.store_of($1)", [shop])
    return this.db.within(whom!, area, work)
  }

  /** For a question that names a shop and a sales channel together: refuses when the channel isn't this business's. While nobody has said which channel is the shop's, it is believed. */
  async sameBusiness(shop: string, channel: string, tx?: Tx): Promise<void> {
    const [theirs, mine] = [await this.known({ system: "medusa", kind: "sales_channel", theirs: channel }, tx), await this.storeByKey(shop, tx)]
    if (theirs ? theirs.business !== mine?.business : mine && (await this.nameOf(mine.id, "medusa", "sales_channel", tx))) refuse("This shop has no such sales channel", 404)
  }

  /** Whom another system means. `store` is null when it is the name of a business. */
  known({ system, kind, theirs }: Known, tx?: Tx) { return this.one<{ business: BusinessId; store: StoreId | null }>(tx, "select business, store from registry.names where system = $1 and kind = $2 and theirs = $3", [system, kind, theirs]) }
  /** What another system calls it, or null. */
  async nameOf(id: BusinessId | StoreId, system: string, kind: string, tx?: Tx) {
    return (await this.one<{ theirs: string }>(tx, "select theirs from registry.names where system = $2 and kind = $3 and (store = $1 or (business = $1 and store is null))", [id, system, kind]))?.theirs ?? null
  }
  /** Writes down what another system calls it. The same again changes nothing; a name of somebody else, or a second name, is refused. */
  name(id: BusinessId | StoreId, known: Known, by: string, tx?: Tx) { return this.do(tx, (t) => this.write(t, id, known, by)) }

  /** A new, approved business. With `known`, asking again with the same name gives the one that is there, as it is now. */
  makeBusiness(x: { name: string; legalName?: string | null; country: string; known?: Known; by: string }, tx?: Tx): Promise<Business> {
    return this.do(tx, async (t) => {
      if (x.known) {
        const { system, kind, theirs } = x.known
        await t.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`registry name ${system} ${kind} ${theirs}`])
        const had = await this.known(x.known, t)
        if (had) return had.store ? refuse("This name belongs to a store", 409) : (await this.business(had.business, t))!
      }
      const [made] = await t.query<Business>(`insert into registry.businesses (id, name, legal_name, country) values ($1, $2, $3, $4) returning ${BUSINESS}`, [newBusinessId(), x.name.trim(), x.legalName?.trim() || null, x.country])
      if (x.known) await this.write(t, made!.id, x.known, x.by)
      await this.note(t, { business: made!.id }, x.by, "Made the business")
      await this.events.say(t, businessChanged, { business: made!.id })
      return made!
    })
  }

  /** `from`: only when its status is one of these now. */
  changeBusiness(id: BusinessId, x: { name?: string; legalName?: string | null; country?: string; status?: BusinessStatus; from?: BusinessStatus[]; by: string }, tx?: Tx): Promise<Business> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      const [was] = await t.query<Business>(`select ${BUSINESS} from registry.businesses where id = $1 for update`, [id])
      if (!was) return refuse("There is no such business", 404)
      if (x.from && !x.from.includes(was.status)) refuse(`This business is ${was.status}`, 409)
      const now = { ...was, name: x.name?.trim() ?? was.name, legalName: x.legalName === undefined ? was.legalName : x.legalName?.trim() || null, country: x.country ?? was.country, status: x.status ?? was.status }
      if (now.name === was.name && now.legalName === was.legalName && now.country === was.country && now.status === was.status) return was
      await this.sellingAround(t, "p.business = $1 or p.host = $1", id, () => t.query("update registry.businesses set name = $2, legal_name = $3, status = $4, country = $5, changed_at = now() where id = $1", [id, now.name, now.legalName, now.status, now.country]))
      await this.note(t, { business: id }, x.by, now.status === was.status ? "Changed what is known of the business" : `The business was ${was.status} and is now ${now.status}`)
      await this.events.say(t, businessChanged, { business: id })
      return now
    })
  }

  /** Says that it is one of the companies of the platform's owner, or isn't. Only for the owner: `People.setOurs` asks. */
  setOurs(id: BusinessId, ours: boolean, by: string, tx?: Tx): Promise<void> {
    return this.do(tx, async (t) => {
      if ((await t.query("update registry.businesses set ours = $2, changed_at = now() where id = $1 and ours <> $2 returning id", [id, ours])).length) {
        await this.note(t, { business: id }, by, ours ? "Said that this is one of the platform owner's own companies" : "Said that this is no company of the platform owner's")
        await this.events.say(t, businessChanged, { business: id })
      } else if (!await this.business(id, t)) refuse("There is no such business", 404)
    })
  }
  /** Which of these stores, by their short names, belong to a company of the platform's owner. One that isn't in the answer doesn't, or isn't known. */
  oursAmong(keys: string[], tx?: Tx) { return this.do(tx, async (t) => (await t.query<{ key: string }>("select s.key from registry.stores s join registry.businesses b on b.id = s.business where s.key = any($1) and b.ours order by s.key", [keys])).map((s) => s.key)) }

  /** A new store with the place of its own business. Asking again with the same key and business gives the one that is there. */
  makeStore(x: { business: BusinessId; key: string; name: string; kind?: StoreKind; by: string }, tx?: Tx): Promise<Store> {
    return this.do(tx, async (t) => {
      await this.active(t, x.business)
      const id = newStoreId(), [made] = await t.query("insert into registry.stores (id, business, key, name, kind) values ($1, $2, $3, $4, $5) on conflict (key) do nothing returning id", [id, x.business, x.key, x.name.trim(), x.kind ?? "single"])
      if (!made) {
        const had = await this.storeByKey(x.key, t)
        return had?.business === x.business ? had : refuse("Another store has this short name", 409)
      }
      const place = newPlaceId()
      await t.query("insert into registry.places (id, store, business, host, name, handle) values ($1, $2, $3, $3, $4, $5)", [place, id, x.business, x.name.trim(), handleOf(x.key)])
      await this.note(t, { business: x.business, store: id }, x.by, "Made the store")
      await this.events.say(t, storeChanged, { store: id, business: x.business }); await this.events.say(t, placeChanged, { place, business: x.business })
      return (await this.store(id, t))!
    })
  }

  /** The store with this short name, made for the platform's own business if there is none. */
  houseStore(key: string, tx?: Tx): Promise<Store> {
    return this.do(tx, async (t) => { await t.query("select from registry.store_of($1)", [key]); return (await this.storeByKey(key, t))! })
  }

  /** Another short name, only while the store was never open: from then on it stands on orders and in links. */
  changeKey(id: StoreId, key: string, by: string, tx?: Tx): Promise<Store> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      const was = await this.store(id, t)
      if (!was) return refuse("There is no such store", 404)
      if (was.key === key) return was
      if (was.status !== "preparing") refuse(`This store is ${was.status}, so its short name stays ${was.key}`, 409)
      if (await this.storeByKey(key, t)) refuse("Another store has this short name", 409)
      await t.query("update registry.stores set key = $2, changed_at = now() where id = $1", [id, key])
      await this.note(t, { business: was.business, store: id }, by, `The short name was ${was.key} and is now ${key}`)
      await this.events.say(t, storeChanged, { store: id, business: was.business })
      return { ...was, key }
    })
  }

  /** Gives a store that was the platform's own, because nobody had said whose it is, to its business. All its rows in every area go along. A store of anybody else never moves. */
  giveStore(id: StoreId, to: BusinessId, by: string, tx?: Tx): Promise<Store> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      const [was] = await t.query<Store>(`${STORES} where s.id = $1 for update of s`, [id])
      if (!was) return refuse("There is no such store", 404)
      if (was.business === to) return was
      if ((await this.known(HOUSE, t))?.business !== was.business) refuse("This store belongs to another business", 409)
      await this.active(t, to)
      await this.sellingAround(t, "p.store = $1", id, async () => {
        // The database carries the new business into every table that points to the store.
        await t.query("update registry.stores set business = $2, changed_at = now() where id = $1", [id, to])
        await t.query("update registry.places set business = $2, changed_at = now() where store = $1 and business = $3", [id, to, was.business])
      })
      await this.note(t, { business: to, store: id }, by, "The store was the platform's and is now this business's")
      await this.events.say(t, storeChanged, { store: id, business: to })
      return (await this.store(id, t))!
    })
  }

  /** A marketplace becomes a store with one seller again only when every other place in it is closed. `from` as above. */
  changeStore(id: StoreId, x: { name?: string; kind?: StoreKind; status?: StoreStatus; from?: StoreStatus[]; found?: boolean; by: string }, tx?: Tx): Promise<Store> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      const [was] = await t.query<Store>(`${STORES} where s.id = $1 for update of s`, [id])
      if (!was) return refuse("There is no such store", 404)
      if (x.from && !x.from.includes(was.status)) refuse(`This store is ${was.status}`, 409)
      const now = { ...was, name: x.name?.trim() ?? was.name, kind: x.kind ?? was.kind, status: x.status ?? was.status, found: x.found ?? was.found }
      const told = (["name", "kind", "status", "found"] as const).filter((k) => now[k] !== was[k])
      if (!told.length) return was
      if (told.includes("kind") && now.kind === "single" && (await t.query("select 1 from registry.places where store = $1 and not own and status <> 'closed' limit 1", [id])).length) refuse("Other sellers still have a place in this store", 409)
      await this.sellingAround(t, "p.store = $1", id, () => t.query("update registry.stores set name = $2, kind = $3, status = $4, found = $5, changed_at = now() where id = $1", [id, now.name, now.kind, now.status, now.found]))
      await this.note(t, { business: was.business, store: id }, x.by, told.map((k) => (k === "name" ? "Changed the store's name" : `${k}: was ${was[k]}, is ${now[k]}`)).join(". "))
      await this.events.say(t, storeChanged, { store: id, business: was.business })
      return now
    })
  }

  /** Lets a business sell in a marketplace. Asking again gives the place that is there, as it is now, also a closed one. */
  makePlace(x: { store: StoreId; business: BusinessId; name: string; handle: string; by: string }, tx?: Tx): Promise<Place> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      // The lock keeps the store's kind as it is until this is done.
      const [store] = await t.query<{ business: BusinessId; kind: StoreKind }>("select business, kind from registry.stores where id = $1 for share", [x.store]), there = async () => (await t.query<Place>(`${PLACES} where p.store = $1 and p.business = $2`, [x.store, x.business]))[0]
      if (!store) return refuse("There is no such store", 404)
      const had = await there()
      if (had) return had
      if (store.kind !== "marketplace") refuse("Only its own business sells in this store", 409)
      await this.active(t, x.business)
      const id = newPlaceId(), [made] = await t.query("insert into registry.places (id, store, business, host, name, handle) values ($1, $2, $3, $4, $5, $6) on conflict do nothing returning id", [id, x.store, x.business, store.business, x.name.trim(), x.handle])
      // Somebody made the same place in this very moment, or the name in the address is taken.
      if (!made) return (await there()) ?? refuse("Another seller of this store has this name in the address", 409)
      const place = (await this.place(id, t))!
      await this.note(t, { business: x.business, host: place.host, store: x.store, place: id }, x.by, "May sell here")
      await this.events.say(t, placeChanged, { place: id, business: x.business })
      if (place.sells) await this.events.say(t, selling, { place: id, business: x.business })
      return place
    })
  }

  /** `from`: only when it is one of these now. A seller who ends their own pause names "paused", so that this never lifts a suspension. */
  changePlace(id: PlaceId, x: { name?: string; handle?: string; status?: PlaceStatus; from?: PlaceStatus[]; by: string }, tx?: Tx): Promise<Place> {
    return this.do(tx, async (t) => {
      await inTurn(t)
      const [was] = await t.query<Place>(`${PLACES} where p.id = $1 for update of p`, [id])
      if (!was) return refuse("There is no such seller place", 404)
      const now = { name: x.name?.trim() ?? was.name, handle: x.handle ?? was.handle, status: x.status ?? was.status }, moved = now.status !== was.status
      if ((x.from && !x.from.includes(was.status)) || (moved && !FROM[now.status].includes(was.status))) refuse(`This seller place is ${was.status}`, 409)
      // A paused store or a suspended business stops its own sales.
      if (moved && was.own) refuse("The place of the store's own business stays as it is", 409)
      if (now.name === was.name && now.handle === was.handle && !moved) return was
      if (now.handle !== was.handle && (await t.query("select 1 from registry.places where store = $1 and handle = $2", [was.store, now.handle])).length) refuse("Another seller of this store has this name in the address", 409)
      await this.sellingAround(t, "p.id = $1", id, () => t.query("update registry.places set name = $2, handle = $3, status = $4, changed_at = now() where id = $1", [id, now.name, now.handle, now.status]))
      await this.note(t, { business: was.business, host: was.host, store: was.store, place: id }, x.by, moved ? `The seller place was ${was.status} and is now ${now.status}` : "Changed the seller's names")
      await this.events.say(t, placeChanged, { place: id, business: was.business })
      return (await this.place(id, t))!
    })
  }

  /** What counts for an order placed on this day (UTC), today when none is named. A store's own place pays nothing. Null: nothing was agreed, so nothing may be guessed. */
  async termsOf(place: PlaceId, day?: string, tx?: Tx): Promise<Terms | null> {
    return this.do(tx, async (t) => {
      const [is] = await t.query<{ own: boolean }>("select own from registry.places where id = $1", [place])
      if (!is) return null
      const [terms] = await t.query<Terms>(`select first_day::text as "firstDay", commission, fixed::float8 as fixed, least::float8 as least, most::float8 as most, currency, on_delivery as "onDelivery", payout_days as "payoutDays"
        from registry.terms where place = $1 and first_day <= coalesce($2::date, (now() at time zone 'UTC')::date) order by first_day desc, id desc limit 1`, [place, day ?? null])
      return terms ?? (is.own ? FREE : null)
    })
  }
  /** New terms, from today or a later day on. Of two for the same day the one written last counts. What was agreed before stays on record. */
  setTerms(place: PlaceId, x: Terms & { by: string }, tx?: Tx): Promise<Terms> {
    return this.do(tx, async (t) => {
      const [p] = await t.query<{ business: BusinessId; host: BusinessId; store: StoreId; own: boolean; late: boolean }>("select business, host, store, own, $2::date < (now() at time zone 'UTC')::date as late from registry.places where id = $1 for share", [place, x.firstDay])
      if (!p) return refuse("There is no such seller place", 404)
      if (p.own) refuse("A store's own business pays no commission in it", 409)
      if (p.late) refuse("New terms can't begin in the past", 409)
      await t.query("insert into registry.terms (place, business, host, store, first_day, commission, fixed, least, most, currency, on_delivery, payout_days) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
        [place, p.business, p.host, p.store, x.firstDay, x.commission, x.fixed, x.least, x.most, x.currency, x.onDelivery, x.payoutDays])
      await this.note(t, { business: p.business, host: p.host, store: p.store, place }, x.by, `New terms from ${x.firstDay}`)
      await this.events.say(t, placeChanged, { place, business: p.business })
      const { by: _, ...terms } = x
      return terms
    })
  }

  /** How much a new seller may do in this store: null is no limit, and so is a time that is past. */
  async limitsOf(place: PlaceId, tx?: Tx): Promise<Limits> {
    return (await this.one<Limits>(tx, "select most_offers as offers, most_orders as orders from registry.places where id = $1 and (limits_until is null or limits_until > now())", [place])) ?? { offers: null, orders: null }
  }
  setLimits(id: PlaceId, x: Limits & { until: Date | null; by: string }, tx?: Tx): Promise<void> {
    return this.do(tx, async (t) => {
      const [p] = await t.query<{ business: BusinessId; host: BusinessId; store: StoreId; own: boolean }>("select business, host, store, own from registry.places where id = $1 for update", [id])
      if (!p) return refuse("There is no such seller place", 404)
      if (p.own) refuse("A store's own business has no limits in it", 409)
      const [changed] = await t.query("update registry.places set most_offers = $2, most_orders = $3, limits_until = $4, changed_at = now() where id = $1 and (most_offers, most_orders, limits_until) is distinct from ($2::integer, $3::integer, $4::timestamptz) returning id", [id, x.offers, x.orders, x.until])
      if (!changed) return
      await this.note(t, { business: p.business, host: p.host, store: p.store, place: id }, x.by, `Limits: ${x.offers ?? "any number of"} offers, ${x.orders ?? "any number of"} orders${x.until ? `, until ${x.until.toISOString().slice(0, 10)}` : ""}`)
      await this.events.say(t, placeChanged, { place: id, business: p.business })
    })
  }

  /** Makes the change, and says `selling` for each of these places that may sell now and couldn't before, or the reverse. */
  private async sellingAround(tx: Tx, which: string, id: string, change: () => Promise<unknown>) {
    const look = () => tx.query<{ id: PlaceId; business: BusinessId; sells: boolean }>(`${PLACES} where ${which} order by p.id`, [id])
    const before = new Map((await look()).map((p) => [p.id, p.sells]))
    await change()
    for (const p of await look()) if (before.get(p.id) !== p.sells) await this.events.say(tx, selling, { place: p.id, business: p.business })
  }
  private async active(tx: Tx, id: BusinessId) {
    const [b] = await tx.query<{ status: BusinessStatus }>("select status from registry.businesses where id = $1 for share", [id])
    if (!b) return refuse("There is no such business", 404)
    if (b.status !== "active") refuse(`This business is ${b.status}`, 409)
  }
  private async write(tx: Tx, id: BusinessId | StoreId, { system, kind, theirs }: Known, by: string) {
    const [is] = await tx.query<{ business: BusinessId; store: StoreId | null }>("select business::text, id::text as store from registry.stores where id = $1 union all select id::text, null from registry.businesses where id = $1", [id])
    if (!is) return refuse("There is no such business or store", 404)
    const [made] = await tx.query("insert into registry.names (system, kind, theirs, business, store) values ($1, $2, $3, $4, $5) on conflict do nothing returning system", [system, kind, theirs, is.business, is.store])
    if (made) {
      await this.note(tx, { business: is.business, store: is.store }, by, `${system} calls it ${theirs} (${kind})`)
      return void await (is.store ? this.events.say(tx, storeChanged, { store: is.store, business: is.business }) : this.events.say(tx, businessChanged, { business: is.business }))
    }
    const had = await this.known({ system, kind, theirs }, tx)
    if (had?.business !== is.business || had.store !== is.store) refuse(had ? "This name belongs to somebody else" : "It has another name there already", 409)
  }
  private note(tx: Tx, of: { business: BusinessId; host?: BusinessId; store?: StoreId | null; place?: PlaceId }, by: string, what: string) {
    return tx.query("insert into registry.history (business, host, store, place, who, what) values ($1, $2, $3, $4, $5, $6)", [of.business, of.host ?? null, of.store ?? null, of.place ?? null, by, what])
  }
}

/**
 * One change at a time, until the transaction ends. Otherwise a business and its place could begin again in the same
 * moment, each seeing the other still stopped, and nobody would say that the place sells. Such changes are rare.
 */
const inTurn = (tx: Tx) => tx.query("select pg_advisory_xact_lock(hashtextextended('registry status', 0))")
/** A shop's short name may begin or end with a line or have two in a row; a name in an address may not. */
const handleOf = (key: string) => key.replace(/-+/g, "-").replace(/^-|-$/g, "") || "shop"
