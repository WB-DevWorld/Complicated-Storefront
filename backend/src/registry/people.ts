import { Inject, Injectable } from "@nestjs/common"
import { createHash, randomBytes } from "node:crypto"
import { type BusinessId, Database, type PlaceId, refuse, Refused, type StoreId, type Tx } from "../platform/index.js"
import { Registry } from "./registry.service.js"
import { type At, type Held, type Holds, type Mine, type Right, Rights } from "./rights.js"

/** Somebody signed in, with the name from their own session. */
export type Named = { id: string; name: string | null }
type Names = { business: string; store: string | null; place: string | null }
export type Open = { id: number; owner: boolean; rights: Right[]; lastDay: string | null; note: string | null; byName: string; expiresAt: Date }
/** One page about the people of a business, a store or a seller's place. */
export type Team = {
  names: Names; stopped: boolean
  /** What whoever asks may give here. `owner`: also that somebody is an owner. */
  give: { owner: boolean; rights: Right[] }
  /** Only for the platform's owner, at a whole business: whether it is one of their own companies. */
  ours: boolean | null
  people: Held[]
  /** Those of the business around it, who reach this too. They are changed there. */
  above: Held[]
  invitations: Open[]
  /** What a business has, each with people of its own. */
  inside: { id: StoreId | PlaceId; name: string; /** Whose store a seller's place is in. */ in: string | null }[]
}
type Link = { id: number; business: BusinessId; store: StoreId | null; place: PlaceId | null; owner: boolean; rights: Right[]; lastDay: string | null; byPerson: string; byName: string }

const LINK_DAYS = 7, MOST_OPEN = 50, PAGE = 50
const TOKEN = /^[A-Za-z0-9_-]{43}$/, printOf = (token: string) => createHash("sha256").update(token).digest("hex")
const GONE = "This invitation doesn't work any more. It was used or withdrawn, or it is older than seven days. Ask for a new one."
const STILL_OPEN = "used_at is null and withdrawn_at is null and expires_at > now()"
const HERE = "business = $1 and store is not distinct from $2 and place is not distinct from $3"
const atOf = (x: { business: BusinessId; store: StoreId | null; place: PlaceId | null }): At => (x.place ? { place: x.place } : x.store ? { store: x.store } : { business: x.business })
const nameOf = (who: Named) => who.name?.trim().slice(0, 300) || null

/** What the pages about people need beside the rights themselves: names, links that invite, and what there is. Every rule about who may is in Rights. */
@Injectable()
export class People {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights) {}

  /** Where this person has anything. They tell their name themselves, by coming here. */
  mine(who: Named): Promise<{ platform: boolean; held: Mine[] }> {
    return this.db.as("registry", async (tx) => {
      const name = nameOf(who)
      if (name) await tx.query("update registry.people set name = $2 where person = $1 and name is distinct from $2", [who.id, name])
      return { platform: await this.rights.isPlatform(who.id, tx), held: await this.rights.mine(who.id, tx) }
    })
  }

  /** What a page about one store or place begins with. The sellers' names are for the store's own people: every shopper reads them too. */
  here(who: Named, at: At): Promise<{ names: Names; stopped: boolean; may: Right[]; places: { id: PlaceId; name: string }[] }> {
    return this.db.as("registry", async (tx) => {
      const { where, ...x } = await this.rights.here(who.id, at, tx)
      return { names: await this.names(tx, where), ...x, places: "store" in at ? (await this.registry.placesIn(at.store, tx)).map(({ id, name }) => ({ id, name })) : [] }
    })
  }

  team(who: Named, at: At): Promise<Team> {
    return this.db.as("registry", async (tx) => {
      const { where, stopped, give } = await this.rights.decides(who.id, at, tx), here = [where.business, "place" in at ? null : where.store ?? null, where.place ?? null]
      const people = await this.rights.people(at, tx), above = "business" in at ? [] : await this.rights.people({ business: where.business }, tx)
      return {
        names: await this.names(tx, where), stopped, give, people, above,
        invitations: await tx.query<Open>(`select id::int, owner, rights, last_day::text as "lastDay", note, by_name as "byName", expires_at as "expiresAt" from registry.invitations where ${HERE} and ${STILL_OPEN} order by id desc`, here),
        inside: "business" in at ? await this.inside(tx, where.business) : [],
        ours: "business" in at && this.rights.isOwner(who.id) ? (await this.registry.business(where.business, tx))!.ours : null,
      }
    })
  }

  /** Whether it is one of the companies of the platform's owner. Nobody else may say so, also not the platform's staff. */
  async setOurs(who: Named, business: BusinessId, ours: boolean): Promise<void> { return this.rights.isOwner(who.id) ? this.registry.setOurs(business, ours, who.id) : refuse("There is no such page, or it isn't yours", 404) }

  /** The link shows once. It gives what `who` may give when somebody accepts it, and nothing if that is over by then. */
  invite(who: Named, at: At, holds: Holds, note: string | null): Promise<{ token: string; expiresAt: Date }> {
    return this.db.as("registry", async (tx) => {
      const w = await this.rights.mayGive(who.id, at, holds, tx), here = [w.business, w.place ? null : w.store ?? null, w.place ?? null]
      if ((await tx.query<{ n: number }>(`select count(*)::int n from registry.invitations where ${HERE} and ${STILL_OPEN}`, here))[0]!.n >= MOST_OPEN) refuse(`There are ${MOST_OPEN} invitations already that nobody has used. Withdraw some first.`, 409)
      // Names and notes stay no longer than somebody could still ask about them.
      await tx.query("delete from registry.invitations where business = $1 and expires_at < now() - interval '30 days'", [w.business])
      const token = randomBytes(32).toString("base64url")
      const [made] = await tx.query<{ expiresAt: Date }>(`insert into registry.invitations (business, store, place, print, owner, rights, last_day, note, by_person, by_name, expires_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() + make_interval(days => $11)) returning expires_at as "expiresAt"`,
        [...here, printOf(token), holds.owner === true, holds.owner ? [] : [...new Set(holds.rights)].sort(), holds.owner ? null : holds.lastDay ?? null, note, who.id, nameOf(who) ?? "Somebody there", LINK_DAYS])
      return { token, expiresAt: made!.expiresAt }
    })
  }
  withdraw(who: Named, at: At, id: number): Promise<void> {
    return this.db.as("registry", async (tx) => {
      const { where: w } = await this.rights.decides(who.id, at, tx)
      if (!(await tx.query(`update registry.invitations set withdrawn_at = now() where ${HERE} and id = $4 and ${STILL_OPEN} returning id`, [w.business, w.place ? null : w.store ?? null, w.place ?? null, id])).length) refuse("There is no such open invitation here", 404)
    })
  }
  /** What a link offers. Whoever has it may read this much, also before they sign in. */
  look(token: string): Promise<{ names: Names; by: string; owner: boolean; rights: Right[]; lastDay: string | null }> {
    return this.db.as("registry", async (tx) => { const i = await this.link(tx, token); return { names: await this.names(tx, i), by: i.byName, owner: i.owner, rights: i.rights, lastDay: i.lastDay } })
  }
  accept(who: Named, token: string): Promise<{ id: BusinessId | StoreId | PlaceId }> {
    return this.db.as("registry", async (tx) => {
      const i = await this.link(tx, token), at = atOf(i)
      // Whoever has something here already would lose it to the link.
      if ((await this.rights.mine(who.id, tx)).some((x) => x.business === i.business && x.store === i.store && x.place === i.place)) refuse("You work here already. Whoever decides about the people here can change what you may do. The link still works for somebody else.", 409)
      await this.rights.give(who.id, at, holdsOf(i), i.byPerson, tx, nameOf(who))
      await tx.query("update registry.invitations set used_at = now() where id = $1", [i.id])
      return { id: i.place ?? i.store ?? i.business }
    })
  }

  /** Every business with its stores, for the platform's own people: somebody has to give each its first owner. */
  businesses(who: Named, find: string, page: number) {
    return this.db.as("registry", async (tx) => {
      if (!await this.rights.isPlatform(who.id, tx)) refuse("There is no such page, or it isn't yours", 404)
      const rows = await tx.query<{ id: BusinessId; name: string; status: string; stores: { id: StoreId; name: string }[]; owners: number }>(`select b.id, b.name, b.status, (select count(*)::int from registry.people p where p.business = b.id and p.store is null and p.place is null and p.owner) as owners,
          coalesce((select json_agg(json_build_object('id', s.id, 'name', s.name) order by s.name, s.id) from registry.stores s where s.business = b.id), '[]') as stores
        from registry.businesses b where $1 = '' or strpos(lower(b.name), lower($1)) > 0 or exists (select 1 from registry.stores s where s.business = b.id and (strpos(lower(s.name), lower($1)) > 0 or s.key = lower($1)))
        order by lower(b.name), b.id limit $2 offset $3`, [find, PAGE + 1, (page - 1) * PAGE])
      return { businesses: rows.slice(0, PAGE), more: rows.length > PAGE }
    })
  }

  /** The invitation, for whoever comes first, and only while the person who wrote it could still write it. */
  private async link(tx: Tx, token: string): Promise<Link> {
    const [i] = TOKEN.test(token) ? await tx.query<Link>(`select id::int, business, store, place, owner, rights, last_day::text as "lastDay", by_person as "byPerson", by_name as "byName" from registry.invitations
      where print = $1 and ${STILL_OPEN} and (last_day is null or last_day >= (now() at time zone 'UTC')::date) for update`, [printOf(token)]) : []
    if (!i) return refuse(GONE, 404)
    await this.rights.mayGive(i.byPerson, atOf(i), holdsOf(i), tx).catch((error: unknown) => { if (error instanceof Refused) refuse(GONE, 404); throw error })
    return i
  }
  private async inside(tx: Tx, business: BusinessId): Promise<Team["inside"]> {
    const stores = await this.registry.storesOf(business, tx), places = (await this.registry.placesOf(business, tx)).filter((p) => !p.own)
    return [...stores.map((s) => ({ id: s.id, name: s.name, in: null })), ...await Promise.all(places.map(async (p) => ({ id: p.id, name: p.name, in: (await this.registry.store(p.store, tx))!.name })))]
  }
  /** For a seller's place also the store it is in, which belongs to somebody else. */
  private async names(tx: Tx, x: { business: BusinessId; store?: StoreId | null; place?: PlaceId | null }): Promise<Names> {
    const place = x.place ? await this.registry.place(x.place, tx) : null, store = place?.store ?? x.store
    return { business: (await this.registry.business(x.business, tx))!.name, store: store ? (await this.registry.store(store, tx))!.name : null, place: place?.name ?? null }
  }
}
const holdsOf = (i: Link): Holds => (i.owner ? { owner: true } : { rights: i.rights, lastDay: i.lastDay })
