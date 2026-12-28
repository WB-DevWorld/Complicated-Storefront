import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Disputes } from "./disputes.service.js"
import { DisputePictures } from "./pictures.service.js"
import { Ratings } from "./ratings.service.js"
import { Sellers } from "./sellers.service.js"
import { forCustomer as shapes } from "./shapes.js"

type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/**
 * For customers of a shop, through its server and the dashboard's. `email` is the one that AccessLobby has confirmed
 * for whoever is signed in, never one from a form. Whether they bought it is asked here, at every question.
 */
@Controller("sellers/customer")
@UseGuards(FromDashboard)
export class CustomerController {
  constructor(@Inject(Sellers) private readonly sellers: Sellers, @Inject(Disputes) private readonly disputes: Disputes, @Inject(DisputePictures) private readonly pictures: DisputePictures, @Inject(Ratings) private readonly ratings: Ratings) {}

  /** Each seller's part of one order, with what the customer may do about it. */
  @Post("order") @HttpCode(200) @Header("cache-control", "no-store")
  order(@Body(new Shape(shapes.order)) { shop, email, order }: Of<"order">) {
    return this.sellers.boughtOrder(shop, email, order, async (tx, part, seller) => ({ part: part.id, seller, state: part.state, currency: part.currency, ...await this.disputes.ofPart(tx, part), ...await this.ratings.ofPart(tx, part) }))
  }
  @Post("dispute/open") @HttpCode(200) @Header("cache-control", "no-store")
  open(@Body(new Shape(shapes.open)) { shop, email, part, ...x }: Of<"open">) { return this.disputes.open(shop, email, part, x) }
  @Post("dispute/act") @HttpCode(200) @Header("cache-control", "no-store")
  act(@Body(new Shape(shapes.act)) { shop, email, dispute, ...x }: Of<"act">) { return this.disputes.byCustomer(shop, email, dispute, x) }
  @Post("dispute/picture") @HttpCode(200) @Header("cache-control", "no-store")
  picture(@Body(new Shape(shapes.picture)) { shop, email, dispute, picture }: Of<"picture">) { return this.pictures.forCustomer(shop, email, dispute, picture) }
  @Post("dispute/picture/add") @HttpCode(200) @Header("cache-control", "no-store")
  add(@Body(new Shape(shapes.add)) { shop, email, dispute, data }: Of<"add">) { return this.pictures.addByCustomer(shop, email, dispute, data) }
  @Post("dispute/picture/drop") @HttpCode(200) @Header("cache-control", "no-store")
  drop(@Body(new Shape(shapes.picture)) { shop, email, dispute, picture }: Of<"picture">) { return this.pictures.dropByCustomer(shop, email, dispute, picture) }
  @Post("rate") @HttpCode(200) @Header("cache-control", "no-store")
  rate(@Body(new Shape(shapes.rate)) { shop, email, part, ...x }: Of<"rate">) { return this.ratings.rate(shop, email, part, x) }
  @Post("unrate") @HttpCode(200) @Header("cache-control", "no-store")
  unrate(@Body(new Shape(shapes.unrate)) { shop, email, part }: Of<"unrate">) { return this.ratings.unrate(shop, email, part) }
  /** For anybody who looks at a seller in the shop. */
  @Post("ratings") @HttpCode(200)
  shown(@Body(new Shape(shapes.ratings)) { shop, place, page }: Of<"ratings">) { return this.ratings.shown(shop, place, page) }
}
