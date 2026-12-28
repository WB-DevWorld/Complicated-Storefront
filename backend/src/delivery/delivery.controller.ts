import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { type BusinessId, FromDashboard, idShape, placeId, Shape, type StoreId, storeId, Who, type Whom } from "../platform/index.js"
import { type At, type Right, Rights } from "../registry/index.js"
import { Options, WAYS, WEEKDAYS } from "./options.service.js"
import { Trips, VIEWS } from "./trips.service.js"

/** A store's own people look at the store, a seller's at their place in it. */
const at = z.union([z.strictObject({ store: storeId }), z.strictObject({ place: placeId })]), store = z.strictObject({ store: storeId })
const trip = idShape("dlv"), part = idShape("prt"), minor = z.int().min(0).max(1e12), line = (most: number) => z.string().trim().min(1).max(most)
// Intl knows a code by its form alone, so the form is enough here. Medusa says no to one that it doesn't know.
const said = { name: line(200), description: line(1000).nullable(), way: z.enum(WAYS), country: z.string().regex(/^[A-Z]{2}$/), regions: z.array(line(100)).max(100), currency: z.string().regex(/^[A-Z]{3}$/), price: minor, freeFrom: minor.min(1).nullable(), before: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().default(null), off: z.array(z.enum(WEEKDAYS)).max(6).default([]), live: z.boolean() }
const shapes = {
  options: z.strictObject({ at, place: placeId.optional() }), save: z.strictObject({ at, id: idShape("dlo").nullable(), place: placeId, ...said }),
  carriers: z.strictObject({ at }), carrier: z.strictObject({ at: store, place: placeId, channel: z.string().regex(/^[\w.-]{1,100}$/).nullable() }),
  trips: z.strictObject({ at, view: z.enum(VIEWS), page: z.int().min(1).max(100_000).default(1), part: part.optional() }), book: z.strictObject({ at, part }), trip: z.strictObject({ at, trip }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For sellers and a store's staff, through the dashboard's server, which has checked who they are. What they may do is decided here, and the database shows each business only its own rows. */
@Controller("delivery")
@UseGuards(FromDashboard)
export class DeliveryController {
  constructor(@Inject(Options) private readonly options: Options, @Inject(Trips) private readonly trips: Trips, @Inject(Rights) private readonly rights: Rights) {}

  /** For whom the work is done, if this person may do it there. */
  private async for(who: Who, right: Right, at: At): Promise<Whom & { business: BusinessId; store: StoreId }> {
    const { business, store, place } = await this.rights.must(who.id, right, at)
    return { business, store: store!, ...(place ? { place } : {}) }
  }

  // What a seller offers is one matter with its offers. Who carries the goods is the store's to decide.
  @Post("options") @HttpCode(200) @Header("cache-control", "no-store")
  async list(@Who() who: Who, @Body(new Shape(shapes.options)) x: Of<"options">) { return this.options.list(await this.for(who, "offers.see", x.at), x.place) }
  @Post("options/save") @HttpCode(200)
  async save(@Who() who: Who, @Body(new Shape(shapes.save)) { at, id, place, ...x }: Of<"save">) { return this.options.save(await this.for(who, "offers.edit", at), id, place, who.id, x) }

  @Post("carriers") @HttpCode(200) @Header("cache-control", "no-store")
  async carriers(@Who() who: Who, @Body(new Shape(shapes.carriers)) x: Of<"carriers">) { return this.trips.carriers(await this.for(who, "orders.see", x.at)) }
  @Post("carriers/set") @HttpCode(200)
  async carrier(@Who() who: Who, @Body(new Shape(shapes.carrier)) x: Of<"carrier">) { return this.trips.setCarrier(await this.for(who, "sellers.decide", x.at), x.place, who.id, x.channel) }

  @Post("trips") @HttpCode(200) @Header("cache-control", "no-store")
  async all(@Who() who: Who, @Body(new Shape(shapes.trips)) { at, ...x }: Of<"trips">) { return this.trips.list(await this.for(who, "orders.see", at), x) }
  @Post("trips/book") @HttpCode(200)
  async book(@Who() who: Who, @Body(new Shape(shapes.book)) x: Of<"book">) { return this.trips.book(await this.for(who, "orders.send", x.at), x.part, who.id) }
  @Post("trips/again") @HttpCode(200)
  async again(@Who() who: Who, @Body(new Shape(shapes.trip)) x: Of<"trip">) { return this.trips.again(await this.for(who, "orders.send", x.at), x.trip, who.id) }
  @Post("trips/cancel") @HttpCode(200)
  async cancel(@Who() who: Who, @Body(new Shape(shapes.trip)) x: Of<"trip">) { return this.trips.cancel(await this.for(who, "orders.send", x.at), x.trip, who.id) }

  // The dashboard's server keeps the history of every shop.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.options.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.options.taken(ids) }
}
