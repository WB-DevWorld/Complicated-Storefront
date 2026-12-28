import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { type BusinessId, FromDashboard, idShape, placeId, Shape, type StoreId, storeId, Who, type Whom } from "../platform/index.js"
import { type At, type Right, Rights } from "../registry/index.js"
import { Customers } from "./customers.js"
import { Parts, VIEWS } from "./parts.service.js"

/** A store's own people look at the store, a seller's at their place in it. */
const at = z.union([z.strictObject({ store: storeId }), z.strictObject({ place: placeId })]), store = z.strictObject({ store: storeId })
const part = idShape("prt"), minor = z.int().min(0).max(1e12), short = z.string().trim().min(1).max(200).nullable(), lines = z.array(z.strictObject({ line: z.string().min(1).max(100), pieces: z.int().min(1).max(1e6) })).min(1).max(200)
/** Made by the page with the form, so that a form sent twice does its work once. */
const key = z.uuid().optional(), order = z.string().regex(/^[\w-]{1,100}$/), shop = z.string().regex(/^[a-z0-9-]{1,100}$/)
const shapes = {
  list: z.strictObject({ at, view: z.enum(VIEWS), page: z.int().min(1).max(100_000).default(1), find: z.string().trim().min(1).max(100).optional() }), one: z.strictObject({ at, part }), troubles: z.strictObject({ at: store }),
  send: z.strictObject({ at, part, lines, carrier: short, tracking: short, key }), arrived: z.strictObject({ at, parcel: idShape("pcl") }), cameBack: z.strictObject({ at, parcel: idShape("pcl"), why: z.string().trim().min(1).max(300) }),
  askReturn: z.strictObject({ at, part, lines, reason: z.enum(["mind", "faulty", "wrong", "damaged", "other"]), key }), decide: z.strictObject({ at, return: idShape("rtn"), to: z.enum(["agree", "refuse", "withdraw"]), answer: z.string().trim().min(1).max(1000).nullable() }), received: z.strictObject({ at, return: idShape("rtn"), delivery: z.boolean() }),
  refund: z.strictObject({ at, part, goods: minor, delivery: minor, key }), cancel: z.strictObject({ at, part, lines: lines.optional(), key }), claim: z.strictObject({ at: store, part, refund: z.string().min(1).max(100) }),
  days: z.strictObject({ at: store, days: z.int().min(0).max(365) }), taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
  look: z.strictObject({ shop, order }), ask: z.strictObject({ shop, order, part, lines, reason: z.enum(["mind", "faulty", "wrong", "damaged", "other"]), condition: z.enum(["not_here", "unopened", "opened", "damaged"]).optional(), note: z.string().trim().max(1000).optional(), key: z.uuid() }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For sellers and a store's staff, through the dashboard's server, which has checked who they are. What they may do is decided here, and the database shows each business only its own rows. */
@Controller("parts")
@UseGuards(FromDashboard)
export class PartsController {
  constructor(@Inject(Parts) private readonly parts: Parts, @Inject(Rights) private readonly rights: Rights, @Inject(Customers) private readonly customers: Customers) {}

  /** For whom the work is done, if this person may do it there. */
  private async for(who: Who, right: Right, at: At): Promise<Whom & { business: BusinessId; store: StoreId }> {
    const { business, store, place } = await this.rights.must(who.id, right, at)
    return { business, store: store!, ...(place ? { place } : {}) }
  }

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  async list(@Who() who: Who, @Body(new Shape(shapes.list)) { at, ...x }: Of<"list">) { return this.parts.list(await this.for(who, "orders.see", at), x) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  async one(@Who() who: Who, @Body(new Shape(shapes.one)) x: Of<"one">) { return this.parts.one(await this.for(who, "orders.see", x.at), x.part) }
  @Post("troubles") @HttpCode(200) @Header("cache-control", "no-store")
  async troubles(@Who() who: Who, @Body(new Shape(shapes.troubles)) x: Of<"troubles">) { return this.parts.troubles(await this.for(who, "orders.see", x.at)) }

  @Post("send") @HttpCode(200)
  async send(@Who() who: Who, @Body(new Shape(shapes.send)) { at, part, ...x }: Of<"send">) { return this.parts.send(await this.for(who, "orders.send", at), part, who.id, x) }
  @Post("arrived") @HttpCode(200)
  async arrived(@Who() who: Who, @Body(new Shape(shapes.arrived)) x: Of<"arrived">) { return this.parts.arrived(await this.for(who, "orders.send", x.at), x.parcel, who.id) }
  @Post("came-back") @HttpCode(200)
  async cameBack(@Who() who: Who, @Body(new Shape(shapes.cameBack)) x: Of<"cameBack">) { return this.parts.cameBack(await this.for(who, "orders.send", x.at), x.parcel, who.id, x.why) }

  @Post("returns/ask") @HttpCode(200)
  async askReturn(@Who() who: Who, @Body(new Shape(shapes.askReturn)) { at, part, ...x }: Of<"askReturn">) { return this.parts.askReturn(await this.for(who, "orders.refund", at), part, who.id, x) }
  @Post("returns/decide") @HttpCode(200)
  async decide(@Who() who: Who, @Body(new Shape(shapes.decide)) { at, return: id, ...x }: Of<"decide">) { return this.parts.decideReturn(await this.for(who, "orders.refund", at), id, who.id, x) }
  @Post("returns/received") @HttpCode(200)
  async received(@Who() who: Who, @Body(new Shape(shapes.received)) { at, return: id, ...x }: Of<"received">) { return this.parts.receivedReturn(await this.for(who, "orders.refund", at), id, who.id, x) }

  @Post("refund") @HttpCode(200)
  async refund(@Who() who: Who, @Body(new Shape(shapes.refund)) { at, part, ...x }: Of<"refund">) { return this.parts.refund(await this.for(who, "orders.refund", at), part, who.id, x) }
  @Post("cancel") @HttpCode(200)
  async cancel(@Who() who: Who, @Body(new Shape(shapes.cancel)) x: Of<"cancel">) { return this.parts.cancel(await this.for(who, "orders.refund", x.at), x.part, who.id, { lines: x.lines, key: x.key }) }
  @Post("claim") @HttpCode(200)
  async claim(@Who() who: Who, @Body(new Shape(shapes.claim)) x: Of<"claim">) { return this.parts.claim(await this.for(who, "orders.refund", x.at), x.refund, x.part, who.id) }
  @Post("return-days") @HttpCode(200)
  async days(@Who() who: Who, @Body(new Shape(shapes.days)) x: Of<"days">) { return this.parts.setReturnDays(await this.for(who, "orders.rules", x.at), who.id, x.days) }

  // For the customer. The shop's own server asks, and has checked that this visitor may see the order.
  @Post("customer/look") @HttpCode(200) @Header("cache-control", "no-store")
  look(@Body(new Shape(shapes.look)) x: Of<"look">) { return this.customers.look(x) }
  @Post("customer/return") @HttpCode(200)
  ask(@Body(new Shape(shapes.ask)) x: Of<"ask">) { return this.customers.askReturn(x) }

  // The dashboard's server keeps the history of every shop.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.parts.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.parts.taken(ids) }
}
