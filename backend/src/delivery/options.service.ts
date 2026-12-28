import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { Engine, engineDone, engineRefused } from "../engine/index.js"
import type { By } from "../parts/index.js"
import { Database, decimalsOf, Events, historyOf, newId, type PlaceId, refuse, type StoreId, type Tx, type Whom } from "../platform/index.js"
import { type Place, placeChanged, Registry, Rights, storeChanged } from "../registry/index.js"
import { named } from "./named.js"

export const WAYS = ["pickup", "standard", "same-day", "next-day", "station", "rider"] as const
export type Way = (typeof WAYS)[number]
export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const
export type Weekday = (typeof WEEKDAYS)[number]
/** Amounts in whole minor units. `regions` as the shop's address form names them; none means the whole country. `before`: order by this hour, "17:00", for the day that the way promises. `off`: weekdays without delivery. */
export type Said = { name: string; description: string | null; way: Way; country: string; regions: string[]; currency: string; price: number; freeFrom: number | null; before: string | null; off: Weekday[]; live: boolean }
export type Option = Said & { id: string; place: PlaceId; state: "asked" | "there" | "refused"; problem: string | null }
type Row = { id: string; place: PlaceId; store: StoreId; business: string; name: string; description: string | null; way: Way; country: string; regions: string[]; currency: string; price: string; free_from: string | null; before: string | null; off_days: Weekday[]; live: boolean; state: Option["state"]; problem: string | null }
const MOST = 30, history = historyOf("delivery"), KIND = "delivery-option"
const shown = (r: Row): Option => ({ id: r.id, place: r.place, name: r.name, description: r.description, way: r.way, country: r.country, regions: r.regions, currency: r.currency, price: Number(r.price), freeFrom: r.free_from === null ? null : Number(r.free_from), before: r.before, off: r.off_days, live: r.live, state: r.state, problem: r.problem })

/**
 * The ways of delivery that a seller offers, and their prices. Medusa shows and charges them by itself, so selling goes
 * on when this back end or the Delivery Engine is away. A new price is for new orders: Medusa keeps the old one on an order.
 */
@Injectable()
export class Options implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Engine) private readonly engine: Engine, @Inject(Registry) private readonly registry: Registry, @Inject(Rights) private readonly rights: Rights) {}

  onModuleInit() {
    this.events.on(engineDone, "delivery", "option-there", async (tx, x) => {
      if (x.kind === KIND) await tx.query("update delivery.options set state = 'there', problem = null where id = $1", [x.id])
      // The seller's first goods are in Medusa, so its ways of delivery can be too.
      if (x.kind === "shipping-profile") await this.again(tx, x.id as PlaceId)
    })
    this.events.on(engineRefused, "delivery", "option-refused", async (tx, x) => { if (x.kind === KIND) await tx.query("update delivery.options set state = 'refused', problem = $2 where id = $1", [x.id, x.why]) })
    // The seller's name in the address is in the option's code.
    this.events.on(placeChanged, "delivery", "place-changed", (tx, { place }) => this.again(tx, place))
    // Other sellers may come now, and their goods must not make this one's delivery free.
    this.events.on(storeChanged, "delivery", "store-changed", async (tx, { store }) => {
      const s = await this.registry.store(store, tx)
      if (s?.kind === "marketplace" && (await tx.query("update delivery.options set free_from = null, state = 'asked' where store = $1 and free_from is not null returning id", [store])).length) await this.again(tx, s.own)
    })
  }
  private async again(tx: Tx, place: PlaceId) {
    const rows = await tx.query<Row>("select * from delivery.options where place = $1 order by id for update", [place]), p = rows.length ? await this.registry.place(place, tx) : null
    if (p) for (const r of rows) await this.want(tx, p, r)
  }

  list(whom: Whom, place?: PlaceId) {
    return this.db.within(whom, "delivery", async (tx) => ({ options: (await tx.query<Row>("select * from delivery.options where $1::text is null or place = $1 order by place, not live, name, id limit 500", [place ?? null])).map(shown) }))
  }

  /** A new one without `id`. All of it is said each time. */
  save(whom: Whom, id: string | null, place: PlaceId, person: By, x: Said) {
    return this.db.within(whom, "delivery", async (tx) => {
      const p = await this.registry.place(place, tx), store = p && (await this.registry.store(p.store, tx))
      if (!p || !store || (p.business !== whom.business && p.host !== whom.business) || (whom.store && whom.store !== p.store) || (whom.place && whom.place !== place)) return refuse("There is no such seller place", 404)
      if (p.status === "closed") refuse("This seller place is closed", 409)
      if (x.freeFrom !== null && store.kind === "marketplace") refuse("In a store with several sellers, delivery can't be free from an amount yet: the goods of the others would count too")
      if (x.freeFrom !== null && x.price === 0) refuse("This is free already")
      // These words stay on the order, and are how the shop and the seller know what was chosen.
      if (x.way === "pickup" && !/^pick up\b/i.test(x.name)) refuse('Begin the name with "Pick up"')
      if (x.way !== "pickup" && /^pick up\b/i.test(x.name)) refuse('Only a place to collect from may be called "Pick up"')
      if (x.way === "rider" && !(x.price === 0 && /paid to the rider/i.test(x.name))) refuse('When the customer pays the rider, the price here is 0 and the name says "paid to the rider"')
      if (x.way !== "rider" && /paid to the rider/i.test(x.name)) refuse('Only a delivery that the customer pays to the rider may say so')
      if (x.before && x.way !== "same-day" && x.way !== "next-day") refuse("Only delivery on the same or the next day has an hour to order by")
      await tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`delivery options ${place}`])
      const values = [x.name, x.description, x.way, x.country, [...new Set(x.regions)], x.currency, x.price, x.freeFrom, x.live, x.before, WEEKDAYS.filter((d) => x.off.includes(d))]
      if (!id && (await tx.query("select 1 from delivery.options where place = $1", [place])).length >= MOST) refuse(`${MOST} ways of delivery are the most. Change one that is switched off`, 409)
      const [row] = id
        ? await tx.query<Row>("update delivery.options set name = $3, description = $4, way = $5, country = $6, regions = $7, currency = $8, price = $9, free_from = $10, live = $11, before = $12, off_days = $13, state = 'asked', problem = null, changed_at = now() where id = $1 and place = $2 returning *", [id, place, ...values])
        : await tx.query<Row>("insert into delivery.options (id, place, business, host, store, name, description, way, country, regions, currency, price, free_from, live, before, off_days) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) returning *", [newId("dlo"), place, p.business, p.host, p.store, ...values])
      if (!row) return refuse("There is no such way of delivery", 404)
      await this.want(tx, p, row)
      await history.note(tx, store.key, await named(this.rights, tx, person), "delivery", `${id ? "Changed" : "Added"} the way of delivery "${x.name}" of ${p.name}${x.live ? "" : ", switched off"}`)
      return shown(row)
    })
  }

  private want(tx: Tx, p: Place, r: Row) {
    const people = (minor: string) => Number(minor) / 10 ** decimalsOf(r.currency), code = `${p.handle}-${r.way === "pickup" ? "pickup" : `delivery-${r.way}`}`
    return this.engine.want(tx, { kind: KIND, id: r.id, business: r.business, about: r.id, facts: { store: r.store, place: r.place, name: r.name, description: r.description ?? "", code, pickup: r.way === "pickup",
      country: r.country.toLowerCase(), regions: r.regions, currency: r.currency.toLowerCase(), price: people(r.price), freeFrom: r.free_from === null ? null : people(r.free_from), before: r.before, off: r.off_days, live: r.live } })
  }

  // ---- The dashboard's history, for all of this area ----
  history() { return this.db.as("delivery", (tx) => history.waiting(tx)) }
  taken(ids: string[]) { return this.db.as("delivery", (tx) => history.taken(tx, ids)) }
}
