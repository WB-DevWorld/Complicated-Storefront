import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Database, decimalsOf, Events, historyOf, newId, type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { Engine, engineDone, engineRefused } from "../engine/index.js"
import { Plans } from "../plans/index.js"
import { type Place, placeChanged, Registry, Rights, selling } from "../registry/index.js"
import { Stock } from "../stock/index.js"
import { type Code, CODES } from "./codes.js"
import { offerChanged } from "./events.js"
import type { Of, Seller, What } from "./shapes.js"

type State = "draft" | "live" | "paused" | "ended"
type Offer = { id: string; product: string; place: PlaceId; business: string; store: string; host: string; handle: string; language: string; currency: string; state: State; asked: Date | null; released: string | null; answer: string | null; item: string | null; refused: string | null; condition: "new"; revision: number; updated: Date }
type Version = { offer: string; id: string; code: string | null; price: string | null; stock: number | null; released: boolean; off: boolean }
type Value = { offer: string; version: string | null; code: Code; value: unknown }
type Texts = { name?: string; description?: string; brand?: string; pictures?: string[] }

/** What the seller and the store's staff see. `changed`: words or pictures that shoppers don't see yet. */
export type Told = Texts & { id: string; product: string; handle: string; language: string; currency: string; state: State; asked: string | null; answer: string | null; /** Medusa didn't take it. A person of the platform has to look. */ stuck: boolean; changed: boolean; revision: number; updated: string
  versions: { id: string; choice?: string; barcode?: string; code: string | null; /** Whole minor units. */ price: number | null; stock: number | null; off: boolean; /** Shoppers can see it. */ released: boolean }[] }
/** For the seller: `left` is what customers can still have, as Medusa said at `leftAt`. Null while nobody knows, or when the seller counted after that. */
export type Mine = Told & { leftAt: string | null; versions: (Told["versions"][number] & { left: number | null })[] }
/** What anybody may see. `price`: of the cheapest version in stock, or of the cheapest one. `from`: others cost more. */
export type Shown = { offer: string; store: string; place: PlaceId; product: string; /** A person or a proven code says that others sell this very thing. Nothing decides that yet. */ matched: false; handle: string; language: string; title: string; description: string | null; brand: string | null; categories: string[]; codes: string[]; picture: string; pictures: string[]
  /** Medusa's number of it. Null until `engine` has made it there. */ item: string | null; condition: "new"; price: number; was: null; from: boolean; currency: string; inStock: boolean; versions: { id: string; choice: string | null; barcode: string | null; price: number; inStock: boolean }[] }

const OFFER = `id, product, place, business, store, host, handle, language, currency, state, asked_at as asked, released::text, answer, item, refused, condition, revision, updated_at as updated`
const history = historyOf("catalogue"), MOST_VERSIONS = 100
const CHANGED = "Somebody changed this offer meanwhile. Load the page again, and look first what is there now.", NONE = "There is no such offer here.", ENDED = "This offer has ended. Make a new one."
const FROM_PIM = "The products of this store come from the PIM. They are made and changed there."
const empty = (x: string | null | undefined) => (x === undefined ? undefined : x?.trim() || null)
const tail = (id: string) => id.replaceAll("-", "").slice(-10)
const slug = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-+|-+$/g, "") || "offer"

/** An amount as people write it, 12.50, in whole minor units. Never rounded: a digit too many is a typing error. */
function priceOf(typed: string, currency: string): number {
  const most = decimalsOf(currency), [, whole, part = ""] = /^(\d{1,9})(?:\.(\d+))?$/.exec(typed.replace(/[\s,](?=\d{3}(\D|$))/g, "")) ?? []
  if (!whole || part.length > most) refuse(`Write the price like ${most ? `1250.${"5".padEnd(most, "0")}` : "1250"}, in ${currency}`)
  const minor = Number(whole + part.padEnd(most, "0"))
  return minor > 0 ? minor : refuse("The price has to be more than nothing")
}
function countOf(typed: string): number {
  return /^\d{1,7}$/.test(typed) ? Number(typed) : refuse("The number of pieces has to be a whole number, 0 or more")
}

/**
 * Offers of outside businesses. Prices and counts count at once. Words, pictures and versions are shown after a person
 * of the store has let them, so that nothing unlawful or false gets into a shop unseen, also not later. Nothing that
 * was ever said is overwritten: shoppers see what was said up to the last release.
 */
@Injectable()
export class Offers implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights, @Inject(Plans) private readonly plans: Plans, @Inject(Engine) private readonly engine: Engine, @Inject(Stock) private readonly stock: Stock) {}
  /** A place that may not sell now can still prepare its offers. `shown` asks whether it may. */
  onModuleInit() {
    this.events.on(selling, "catalogue", "place", async (tx, { place }) => {
      for (const { id } of await tx.query<{ id: string }>("select id from catalogue.offers where place = $1 and state = 'live' order by id", [place])) await this.events.say(tx, offerChanged, { offer: id })
    })
    // Its name stands beside each offer in Medusa, also of one that is paused.
    this.events.on(placeChanged, "catalogue", "place-name", async (tx, { place }) => {
      for (const { id } of await tx.query<{ id: string }>("select id from catalogue.offers where place = $1 and released is not null order by id", [place])) await this.send(tx, id)
    })
    this.events.on(offerChanged, "catalogue", "to-medusa", (tx, { offer }) => this.send(tx, offer))
    this.events.on(engineDone, "catalogue", "in-medusa", async (tx, { kind, id, medusa }) => {
      if (kind !== "offer") return
      // Said only the first time: from now on it can be bought.
      const [was] = await tx.query<{ item: string | null }>("select item from catalogue.offers where id = $1 for update", [id])
      await tx.query("update catalogue.offers set item = $2, refused = null where id = $1 and (item is distinct from $2 or refused is not null)", [id, medusa])
      if (was && was.item !== medusa) await this.events.say(tx, offerChanged, { offer: id })
    })
    this.events.on(engineRefused, "catalogue", "refused", async (tx, { kind, id, why }) => { if (kind === "offer") await tx.query("update catalogue.offers set refused = $2 where id = $1", [id, why]) })
  }

  /** What Medusa should have of this offer now. Never a word or a version that the store hasn't let through. */
  private async send(tx: Tx, id: string) {
    // Locked before it is read, so that what is read last is also asked for last.
    const [o] = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where id = $1 for update`, [id])
    if (!o?.released) return
    const said = await this.values(tx, [id], true), x = said(id), versions = ((await this.versions(tx, [id])).get(id) ?? []).filter((v) => v.released)
    const counts = new Map((await tx.query<{ version: string; which: string; pieces: string | null }>("select distinct on (version) version, id::text which, amount::text pieces from catalogue.figures where offer = $1 and what = 'stock' order by version, id desc", [id])).map((c) => [c.version, c]))
    const open = versions.some((v) => !v.off && v.price !== null), at = (await this.registry.place(o.place))!, of = { business: o.business, about: "" }
    if (!o.item) await this.engine.want(tx, { ...of, kind: "shipping-profile", id: o.place, facts: {} })
    await this.engine.want(tx, { ...of, kind: "offer", id, facts: {
      store: o.store, place: o.place, seller: at.name, handle: o.handle, language: o.language, title: x.name!, description: x.description ?? null, pictures: x.pictures ?? [], currency: o.currency, onSale: o.state === "live" && at.sells && open,
      versions: versions.map((v) => ({ id: v.id, name: said(id, v.id).choice ?? null, code: v.code, price: v.price === null ? null : Number(v.price), off: v.off, counted: { which: counts.get(v.id)?.which ?? "0", pieces: Number(counts.get(v.id)?.pieces ?? 0) } })),
    } })
  }

  /** For the seller of a place. `shop`: the store's short name, for the dashboard's history. */
  private async at<T>(id: PlaceId, work: (tx: Tx, place: Place & { shop: string }) => Promise<T>) {
    const place = await this.registry.place(id) ?? refuse(NONE, 404), { key: shop } = (await this.registry.store(place.store))!
    return this.db.within({ business: place.business }, "catalogue", (tx) => work(tx, { ...place, shop }))
  }
  /** For the business that owns a store. */
  private async in<T>(shop: string, work: (tx: Tx, store: StoreId) => Promise<T>) {
    const store = await this.registry.storeByKey(shop) ?? refuse(NONE, 404)
    return this.db.within({ business: store.business }, "catalogue", (tx) => work(tx, store.id))
  }
  /** What a person of the store reads: the offer, and who sells it. */
  private async asked(offers: Offer[], told: Told[]) {
    return Promise.all(told.map(async (o, i) => ({ ...o, place: offers[i]!.place, seller: (await this.registry.place(offers[i]!.place))!.name })))
  }

  // ---- A store that sells its own goods ----

  /** The place where a store sells itself, and what this person may do with its goods there. `ours`: a company of the platform's owner, whose products come from the PIM. */
  async ownOf(person: string, store: StoreId) {
    const { may } = await this.rights.here(person, { store })
    if (!may.includes("offers.see") && !may.includes("offers.edit")) refuse("You may not see the products here. Ask the owner.", 403)
    const { own, key, name, business } = (await this.registry.store(store))!, edit = may.includes("offers.edit")
    return { place: own, shop: key, name, ours: (await this.registry.business(business))!.ours, may: { edit, release: edit && may.includes("offers.decide") },
      /** Whether customers find anything of its own. */ sells: (await this.at(own, (tx) => tx.query("select 1 from catalogue.offers where place = $1 and state = 'live' limit 1", [own]))).length > 0 }
  }
  /** Shows goods of the store itself at once: whoever decides for the store what is sold has nobody else to ask. */
  async release(person: string, { store, name, offer: id, revision }: Of<"release">) {
    const { place: at, ours, may } = await this.ownOf(person, store)
    if (!may.release) refuse("You may not decide what is sold here. Ask the owner.", 403)
    if (ours) refuse(FROM_PIM, 409)
    return this.at(at, async (tx, place) => {
      const offer = await this.own(tx, place, id, revision)
      if (offer.state === "ended") refuse(ENDED, 409)
      if (offer.state !== "draft" && !(await this.told(tx, [offer]))[0]!.changed) refuse("Customers see everything already.")
      return this.show(tx, place.shop, offer, { id: null, name })
    })
  }

  // ---- The seller ----

  async list(place: PlaceId) {
    return { offers: await this.withLeft(place, await this.at(place, async (tx, place) => this.told(tx, await tx.query<Offer>(`select ${OFFER} from catalogue.offers where place = $1 order by state = 'ended', updated_at desc, id`, [place.id])))) }
  }
  async one(place: PlaceId, id: string) { return (await this.withLeft(place, await this.at(place, async (tx, place) => this.told(tx, [await this.own(tx, place, id)]))))[0]! }
  private async withLeft(at: PlaceId, offers: Told[]): Promise<Mine[]> {
    const { store } = (await this.registry.place(at))!, channel = offers.length ? await this.registry.nameOf(store, "medusa", "sales_channel") : null
    const { readAt, pieces } = channel ? await this.stock.left(channel, offers.flatMap((o) => o.versions.map((v) => v.id))) : { readAt: null, pieces: new Map<string, number>() }
    // What Medusa said before the seller counted again is no longer true.
    const since = new Set(readAt && (await this.at(at, (tx) => tx.query<{ version: string }>("select distinct f.version from catalogue.figures f join catalogue.sources s on s.id = f.source where f.offer = any($1) and f.what = 'stock' and s.at >= $2", [offers.map((o) => o.id), readAt]))).map((r) => r.version))
    return offers.map((o) => ({ ...o, leftAt: readAt?.toISOString() ?? null, versions: o.versions.map((v) => ({ ...v, left: since.has(v.id) ? null : pieces.get(v.id) ?? null })) }))
  }

  make({ place: at, person, currency, language, what }: Of<"make">) {
    if (!empty(what.name)) refuse("The product needs a name")
    return this.at(at, async (tx, place) => {
      // The end is taken from the lasting id, because Medusa has each address once for all stores.
      const product = newId("prd"), id = newId("off"), handle = `${slug(what.name!)}-${tail(id)}`
      await tx.query("insert into catalogue.products (id, business) values ($1, $2)", [product, place.business])
      const [offer] = await tx.query<Offer>(`insert into catalogue.offers (id, product, place, business, store, host, handle, language, currency) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning ${OFFER}`, [id, product, place.id, place.business, place.store, place.host, handle, language, currency])
      await this.write(tx, offer!, person, { ...what, versions: what.versions ?? [{}] })
      return { done: true, offer: id }
    })
  }

  save({ place: at, person, offer: id, revision, what }: Of<"save">) {
    return this.at(at, async (tx, place) => {
      const offer = await this.own(tx, place, id, revision)
      if (offer.state === "ended") refuse(ENDED, 409)
      const did = await this.write(tx, offer, person, what)
      if (!did.length) return { done: true, revision }
      await this.moved(tx, offer, {})
      if (offer.state === "live") {
        const now = await this.told(tx, [offer])
        if (now[0]!.versions.some((v) => v.released && !v.off && v.price === null)) refuse("An offer on sale needs its price. Pause it first.")
        if (!now[0]!.versions.some((v) => v.released && !v.off)) refuse("Nothing of this offer would be left on sale. Pause it instead.")
        // Words wait for the store. Until then nothing changed for shoppers.
        if (did.some((d) => d !== "words")) await this.events.say(tx, offerChanged, { offer: offer.id })
      }
      await this.note(tx, place, offer, person, `Changed the ${did.map((d) => (d === "words" ? "words or pictures" : d)).join(", ")} of the offer ${offer.handle}`)
      return { done: true, revision: revision + 1 }
    })
  }

  move({ place: at, person, offer: id, revision, to }: Of<"move">) {
    return this.at(at, async (tx, place) => {
      const offer = await this.own(tx, place, id, revision), note = (words: string) => this.note(tx, place, to === "ask" ? { ...offer, asked: new Date() } : offer, person, `${words} the offer ${offer.handle}`)
      if (offer.state === "ended") refuse(ENDED, 409)
      if (to === "ask") {
        const [now] = await this.told(tx, [offer]), missing = missingIn(now!)
        if (missing.length) refuse(`Before the store can look at it, this is missing: ${missing.join(", ")}`)
        if (offer.state !== "draft" && !now!.changed) refuse("Nothing waits for the store: shoppers see everything already.")
        if (offer.state === "draft") await this.roomFor(tx, offer)
        await this.moved(tx, offer, { asked_at: new Date(), answer: null }); await note("Asked the store to look at")
        return { done: true }
      }
      const next = ({ pause: offer.state === "live" ? "paused" : null, resume: offer.state === "paused" ? "live" : null, end: "ended" } as const)[to] ?? refuse(to === "pause" ? "Only an offer that is on sale can be paused" : "Only a paused offer can go back on sale", 409)
      if (next === "live") {
        const [now] = await this.told(tx, [offer]), open = now!.versions.filter((v) => v.released && !v.off)
        if (!open.length || open.some((v) => v.price === null)) refuse("Everything on sale needs its price first")
      }
      await this.moved(tx, offer, next === "ended" ? { state: next, asked_at: null } : { state: next })
      if (offer.state === "live" || next === "live") await this.events.say(tx, offerChanged, { offer: offer.id })
      await note({ paused: "Paused", live: "Put back on sale", ended: "Ended" }[next])
      return { done: true }
    })
  }

  // ---- The store ----

  /** What sellers have asked this store to look at, the longest waiting first. */
  waiting(shop: string) {
    return this.in(shop, async (tx, store) => {
      const offers = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where store = $1 and asked_at is not null order by asked_at, id`, [store])
      return { offers: await this.asked(offers, await this.told(tx, offers)) }
    })
  }
  /** One of them, beside what shoppers see now. */
  look(shop: string, id: string) {
    return this.in(shop, async (tx, store) => {
      const offers = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where id = $1 and store = $2 and asked_at is not null`, [id, store])
      if (!offers.length) refuse(NONE, 404)
      return { offer: (await this.asked(offers, await this.told(tx, offers)))[0]!, shown: (await this.shownIn(tx, [id]))[0] ?? null }
    })
  }
  decide({ shop, person, offer: id, revision, release, words }: Of<"decide">) {
    return this.in(shop, async (tx, store) => {
      const [offer] = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where id = $1 and store = $2 for update`, [id, store])
      if (!offer) return refuse(NONE, 404)
      if (offer.revision !== revision) refuse(CHANGED, 409)
      if (!offer.asked) refuse("The seller doesn't ask about this offer any more.", 409)
      const why = empty(words)
      if (!release) {
        if (!why || why.length > 1000) return refuse("Write to the seller what has to change, in 1,000 letters at most")
        await this.moved(tx, offer, { asked_at: null, answer: why }); await history.note(tx, shop, person, "offers", `Sent back the offer ${offer.handle}`)
        return { done: true }
      }
      // It was whole when the seller asked, and may have been changed since.
      return this.show(tx, shop, offer, person)
    })
  }
  /** From now on shoppers see all that was said up to now. */
  private async show(tx: Tx, shop: string, offer: Offer, person: { id: number | null; name: string }) {
    const missing = missingIn((await this.told(tx, [offer]))[0]!)
    if (missing.length) refuse(`This can't be shown yet. Missing: ${missing.join(", ")}`)
    if (offer.state === "draft") await this.roomFor(tx, offer)
    const [last] = await tx.query<{ id: string }>("select max(id)::text id from catalogue.said where product = $1", [offer.product])
    await tx.query("update catalogue.offer_versions set released = true where offer = $1 and not off", [offer.id])
    const state = offer.state === "draft" ? "live" : offer.state
    await this.moved(tx, offer, { asked_at: null, answer: null, released: last!.id, state })
    if (state === "live") await this.events.say(tx, offerChanged, { offer: offer.id })
    await history.note(tx, shop, person, "offers", `Let the offer ${offer.handle} be shown`)
    return { done: true }
  }

  history() { return this.db.as("catalogue", history.waiting) }
  taken(ids: string[]) { return this.db.as("catalogue", (tx) => history.taken(tx, ids)) }

  // ---- Other areas ----

  /** The public view of each offer that a shopper may see. One that may not be seen is left out. */
  async shown(ids: string[]): Promise<Shown[]> {
    const all = await this.db.as("catalogue", (tx) => this.shownIn(tx, ids)), places = [...new Set(all.map((o) => o.place))]
    const open = new Set((await Promise.all(places.map((id) => this.registry.place(id)))).flatMap((p) => (p?.sells ? p.id : [])))
    return all.filter((o) => open.has(o.place))
  }
  /** The offers on sale in the order of their ids, to go through all of them. */
  async after(id: string | null, limit: number) {
    return (await this.db.as("catalogue", (tx) => tx.query<{ id: string }>("select id from catalogue.offers where state = 'live' and ($1::text is null or id > $1) order by id limit $2", [id, limit]))).map((o) => o.id)
  }

  // ---- Inside ----

  /** The history is the store's. A draft that its staff never saw is nobody's business there, not even its name. */
  private async note(tx: Tx, place: { shop: string }, offer: Offer, person: Seller, words: string) {
    if (offer.asked || offer.answer !== null || offer.released !== null) await history.note(tx, place.shop, { id: null, name: person.name }, "offers", words)
  }

  /** With a revision, it is locked, and must still be the one that the person looked at. */
  private async own(tx: Tx, place: Place, id: string, revision?: number): Promise<Offer> {
    const [offer] = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where id = $1 and place = $2${revision === undefined ? "" : " for update"}`, [id, place.id])
    if (!offer) return refuse(NONE, 404)
    if (revision !== undefined && offer.revision !== revision) refuse(CHANGED, 409)
    return offer
  }

  /**
   * A new seller has only so many offers at once: those on sale or paused, and those that wait for the store. For a
   * store's own goods its plan says how many. A smaller plan takes nothing off sale. It only stops the next one.
   */
  private async roomFor(tx: Tx, { id, place }: Offer) {
    const { own, store } = (await this.registry.place(place, tx))!, most = own ? await this.plans.limitOf(store, "products", tx) : (await this.registry.limitsOf(place, tx)).offers
    if (most === null) return
    // One after the other, or two asked at the same moment would each find the last free one.
    await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`catalogue offers ${place}`])
    const [had] = await tx.query<{ n: number }>("select count(*)::int n from catalogue.offers where place = $1 and id <> $2 and (state in ('live', 'paused') or (state = 'draft' and asked_at is not null))", [place, id])
    if (had!.n >= most && own) refuse(`This store's plan allows ${most || "no"} ${most === 1 ? "product" : "products"}. End one first, or its owner can choose a larger plan under Money and plan.`, 409)
    if (had!.n >= most) refuse(`A new seller can have ${most} ${most === 1 ? "offer" : "offers"} at once in this store. End one first, or ask the store for more.`, 409)
  }

  private moved(tx: Tx, offer: Offer, to: { state?: State; asked_at?: Date | null; answer?: string | null; released?: string }) {
    const set = Object.entries(to)
    return tx.query(`update catalogue.offers set revision = revision + 1, updated_at = now()${set.map(([k], i) => `, ${k} = $${i + 2}`).join("")} where id = $1`, [offer.id, ...set.map(([, v]) => v)])
  }

  /** Writes only what is different, each with where it came from. Says what changed. */
  private async write(tx: Tx, offer: Offer, person: Seller, what: What) {
    // One product can be offered in several stores of a business, and what is said has to stay in order.
    await tx.query("select id from catalogue.products where id = $1 for update", [offer.product])
    const now = (await this.told(tx, [offer]))[0]!, did = new Set<"words" | "versions" | "codes" | "prices" | "stock">()
    let source: string | undefined
    const from = async () => (source ??= (await tx.query<{ id: string }>("insert into catalogue.sources (business, way, person, who) values ($1, 'typed', $2, $3) returning id::text", [offer.business, `accesslobby:${person.id}`, person.name]))[0]!.id)
    const say = async (code: Code, version: string | null, given: unknown, was: unknown) => {
      const value = typeof given === "string" || given === null ? empty(given) : Array.isArray(given) && !given.length ? null : given
      if (value === undefined) return
      const rule = CODES[code], read = value === null ? null : rule.is.safeParse(value)
      if (read && !read.success) refuse(rule.wrong)
      const next = read?.data ?? null
      if (JSON.stringify(next) === JSON.stringify(was ?? null)) return
      await tx.query("insert into catalogue.said (business, product, version, code, language, state, value, source) values ($1, $2, $3, $4, $5, $6, $7, $8)", [offer.business, offer.product, version, code, rule.spoken ? offer.language : null, next === null ? "taken_back" : "value", next === null ? null : JSON.stringify(next), await from()])
      did.add("words")
    }
    if (what.name !== undefined && !empty(what.name)) refuse("The product needs a name")
    for (const code of ["name", "description", "brand", "pictures"] as const) await say(code, null, what[code], now[code])

    const known = new Map(now.versions.map((v) => [v.id, v]))
    if (known.size + (what.versions?.filter((v) => !v.id).length ?? 0) > MOST_VERSIONS) refuse(`An offer has ${MOST_VERSIONS} versions at most`)
    const asked = (what.versions ?? []).flatMap((v) => v.id ?? [])
    if (new Set(asked).size < asked.length) refuse("One version came twice", 400)
    // First those taken off sale, whose codes are then free again.
    for (const v of (what.versions ?? []).toSorted((a, b) => Number(b.off ?? false) - Number(a.off ?? false))) {
      let was = v.id ? known.get(v.id) ?? refuse("This offer has no such version", 404) : undefined, id = v.id
      if (!was) {
        id = newId("ver"); was = { id, code: null, price: null, stock: null, off: false, released: false }
        await tx.query("insert into catalogue.versions (id, business, product, place) select $1, $2, $3, coalesce(max(place), 0) + 1 from catalogue.versions where product = $3", [id, offer.business, offer.product])
        await tx.query("insert into catalogue.offer_versions (offer, version, place, business) values ($1, $2, $3, $4)", [offer.id, id, offer.place, offer.business]); did.add("versions")
      }
      await say("choice", id!, v.choice, was.choice); await say("barcode", id!, v.barcode, was.barcode)
      const typed = { code: empty(v.code), price: empty(v.price), stock: empty(v.stock) }
      if (typed.code && (typed.code.length > 60 || /\p{Cc}/u.test(typed.code))) refuse("Your own code has 60 letters at most")
      const next = { code: typed.code === undefined ? was.code : typed.code, price: typed.price === undefined ? was.price : typed.price && priceOf(typed.price, offer.currency), stock: typed.stock === undefined ? was.stock : typed.stock && countOf(typed.stock), off: v.off ?? was.off } as { code: string | null; price: number | null; stock: number | null; off: boolean }
      if (next.code !== null && !next.off && (next.code !== was.code || was.off) && (await tx.query("select 1 from catalogue.offer_versions where place = $1 and lower(code) = lower($2) and not off and not (offer = $3 and version = $4)", [offer.place, next.code, offer.id, id])).length) refuse(`You use the code ${next.code} for something else already`, 409)
      if (next.code !== was.code) did.add("codes")
      if (next.off !== was.off) did.add("versions")
      for (const [kind, name] of [["price", "prices"], ["stock", "stock"]] as const) if (next[kind] !== was[kind] || (kind === "stock" && typed.stock)) {
        // A count is what lay on the shelf at that moment. Medusa has sold some since, so the same number again is news.
        await tx.query("insert into catalogue.figures (business, offer, version, what, currency, amount, source) values ($1, $2, $3, $4, $5, $6, $7)", [offer.business, offer.id, id, kind, kind === "price" ? offer.currency : null, next[kind], await from()]); did.add(name)
      }
      await tx.query("update catalogue.offer_versions set code = $3, price = $4, stock = $5, off = $6 where offer = $1 and version = $2", [offer.id, id, next.code, next.price, next.stock, next.off])
    }
    return [...did]
  }

  /** The newest value of everything said about these offers' products, or the newest that shoppers may see. */
  private async values(tx: Tx, ids: string[], released: boolean) {
    const rows = await tx.query<Value>(`select offer, version, code, value from (select distinct on (o.id, s.version, s.code) o.id offer, s.version, s.code, s.state, s.value from catalogue.offers o
      join catalogue.said s on s.product = o.product and (s.language is null or s.language = o.language)${released ? " and s.id <= o.released" : ""} where o.id = any($1) order by o.id, s.version, s.code, s.id desc) x where state = 'value'`, [ids])
    const of = Map.groupBy(rows, (r) => `${r.offer} ${r.version ?? ""}`)
    return (offer: string, version = "") => Object.fromEntries((of.get(`${offer} ${version}`) ?? []).map((r) => [r.code, r.value])) as Texts & { choice?: string; barcode?: string }
  }
  private async versions(tx: Tx, ids: string[]) {
    return Map.groupBy(await tx.query<Version>("select ov.offer, ov.version id, ov.code, ov.price::text, ov.stock, ov.released, ov.off from catalogue.offer_versions ov join catalogue.versions v on v.id = ov.version where ov.offer = any($1) order by v.place", [ids]), (v) => v.offer)
  }

  private async told(tx: Tx, offers: Offer[]): Promise<Told[]> {
    const ids = offers.map((o) => o.id), now = await this.values(tx, ids, false), seen = await this.values(tx, ids, true), versions = await this.versions(tx, ids)
    return offers.map((o) => {
      const list = versions.get(o.id) ?? [], open = list.filter((v) => !v.off), same = (version?: string) => JSON.stringify(Object.entries(now(o.id, version)).sort()) === JSON.stringify(Object.entries(seen(o.id, version)).sort())
      return { id: o.id, product: o.product, handle: o.handle, language: o.language, currency: o.currency, state: o.state, asked: o.asked?.toISOString() ?? null, answer: o.answer, stuck: o.refused !== null, revision: o.revision, updated: o.updated.toISOString(),
        changed: !same() || open.some((v) => !v.released || !same(v.id)), ...now(o.id),
        versions: list.map((v) => ({ id: v.id, ...now(o.id, v.id), code: v.code, price: v.price === null ? null : Number(v.price), stock: v.stock, off: v.off, released: v.released })) }
    })
  }

  private async shownIn(tx: Tx, ids: string[]): Promise<Shown[]> {
    const offers = await tx.query<Offer>(`select ${OFFER} from catalogue.offers where id = any($1) and state = 'live' order by id`, [ids]), found = offers.map((o) => o.id), said = await this.values(tx, found, true), versions = await this.versions(tx, found)
    return offers.flatMap((o) => {
      const open = (versions.get(o.id) ?? []).filter((v) => v.released && !v.off && v.price !== null).map((v) => ({ v, is: said(o.id, v.id), price: Number(v.price), inStock: (v.stock ?? 0) > 0 })), x = said(o.id)
      if (!open.length || !x.name || !x.pictures) return []
      const there = open.filter((v) => v.inStock), prices = (there.length ? there : open).map((v) => v.price), price = Math.min(...prices)
      return [{ offer: o.id, store: o.store, place: o.place, product: o.product, matched: false as const, handle: o.handle, language: o.language, title: x.name, description: x.description ?? null, brand: x.brand ?? null, categories: [], codes: open.flatMap(({ v, is }) => [v.code, is.barcode].flatMap((c) => c ?? [])), picture: x.pictures[0]!, pictures: x.pictures, item: o.item, condition: o.condition,
        price, was: null, from: prices.some((p) => p !== price), currency: o.currency, inStock: there.length > 0, versions: open.map(({ v, is, price, inStock }) => ({ id: v.id, choice: is.choice ?? null, barcode: is.barcode ?? null, price, inStock })) }]
    })
  }
}

/** What an offer can't do without. What a kind of product needs besides is decided after the trial with real products. */
function missingIn(o: Told) {
  const open = o.versions.filter((v) => !v.off)
  return [!o.name && "a name", !o.description && "a description", !o.pictures && "a picture", !open.length && "something to sell", open.some((v) => v.price === null) && "a price for each version", open.some((v) => v.stock === null) && "how many pieces there are of each version",
    open.length > 1 && (open.some((v) => !v.choice) || new Set(open.map((v) => v.choice?.toLowerCase())).size < open.length) && "a name of its own for each version"].filter((x) => x !== false)
}
