import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, placeId, Shape, storeId } from "../platform/index.js"
import { Options, WAYS } from "./options.service.js"
import { Trips, VIEWS } from "./trips.service.js"

const whom = z.strictObject({ business: businessId, store: storeId.optional(), place: placeId.optional() }), person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) })
const trip = idShape("dlv"), part = idShape("prt"), minor = z.int().min(0).max(1e12), line = (most: number) => z.string().trim().min(1).max(most)
// Intl knows a code by its form alone, so the form is enough here. Medusa says no to one that it doesn't know.
const said = { name: line(200), description: line(1000).nullable(), way: z.enum(WAYS), country: z.string().regex(/^[A-Z]{2}$/), regions: z.array(line(100)).max(100), currency: z.string().regex(/^[A-Z]{3}$/), price: minor, freeFrom: minor.min(1).nullable(), live: z.boolean() }
const shapes = {
  options: z.strictObject({ whom, place: placeId.optional() }), save: z.strictObject({ whom, id: idShape("dlo").nullable(), place: placeId, person, ...said }),
  carriers: z.strictObject({ whom }), carrier: z.strictObject({ whom: z.strictObject({ business: businessId, store: storeId }), place: placeId, person, channel: z.string().regex(/^[\w.-]{1,100}$/).nullable() }),
  trips: z.strictObject({ whom, view: z.enum(VIEWS), page: z.int().min(1).max(100_000).default(1), part: part.optional() }), book: z.strictObject({ whom, part, person }), trip: z.strictObject({ whom, trip, person }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For sellers and a store's staff, through the dashboard. It has checked that the person may, and names in `whom` what they may see. */
@Controller("delivery")
@UseGuards(FromDashboard)
export class DeliveryController {
  constructor(@Inject(Options) private readonly options: Options, @Inject(Trips) private readonly trips: Trips) {}

  @Post("options") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.options)) x: Of<"options">) { return this.options.list(x.whom, x.place) }
  @Post("options/save") @HttpCode(200)
  save(@Body(new Shape(shapes.save)) { whom, id, place, person, ...x }: Of<"save">) { return this.options.save(whom, id, place, person, x) }

  @Post("carriers") @HttpCode(200) @Header("cache-control", "no-store")
  carriers(@Body(new Shape(shapes.carriers)) x: Of<"carriers">) { return this.trips.carriers(x.whom) }
  @Post("carriers/set") @HttpCode(200)
  carrier(@Body(new Shape(shapes.carrier)) x: Of<"carrier">) { return this.trips.setCarrier(x.whom, x.place, x.person, x.channel) }

  @Post("trips") @HttpCode(200) @Header("cache-control", "no-store")
  all(@Body(new Shape(shapes.trips)) { whom, ...x }: Of<"trips">) { return this.trips.list(whom, x) }
  @Post("trips/book") @HttpCode(200)
  book(@Body(new Shape(shapes.book)) x: Of<"book">) { return this.trips.book(x.whom, x.part, x.person) }
  @Post("trips/again") @HttpCode(200)
  again(@Body(new Shape(shapes.trip)) x: Of<"trip">) { return this.trips.again(x.whom, x.trip, x.person) }
  @Post("trips/cancel") @HttpCode(200)
  cancel(@Body(new Shape(shapes.trip)) x: Of<"trip">) { return this.trips.cancel(x.whom, x.trip, x.person) }

  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.options.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.options.taken(ids) }
}
