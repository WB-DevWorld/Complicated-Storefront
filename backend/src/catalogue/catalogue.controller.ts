import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { FromDashboard, Shape, Who } from "../platform/index.js"
import { Offers } from "./offers.service.js"
import { type Of, shapes } from "./shapes.js"

/** For sellers and the store's staff, through the dashboard, which has checked that they may. */
@Controller("catalogue")
@UseGuards(FromDashboard)
export class CatalogueController {
  constructor(@Inject(Offers) private readonly offers: Offers) {}

  // The seller's own side.
  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { place }: Of<"list">) { return this.offers.list(place) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) { place, offer }: Of<"one">) { return this.offers.one(place, offer) }
  @Post("make") @HttpCode(200) @Header("cache-control", "no-store")
  make(@Body(new Shape(shapes.make)) x: Of<"make">) { return this.offers.make(x) }
  @Post("save") @HttpCode(200) @Header("cache-control", "no-store")
  save(@Body(new Shape(shapes.save)) x: Of<"save">) { return this.offers.save(x) }
  @Post("move") @HttpCode(200) @Header("cache-control", "no-store")
  move(@Body(new Shape(shapes.move)) x: Of<"move">) { return this.offers.move(x) }

  // The store's side: nothing of an outside business is shown before a person looked at it.
  @Post("waiting") @HttpCode(200) @Header("cache-control", "no-store")
  waiting(@Body(new Shape(shapes.waiting)) { shop }: Of<"waiting">) { return this.offers.waiting(shop) }
  @Post("look") @HttpCode(200) @Header("cache-control", "no-store")
  look(@Body(new Shape(shapes.look)) { shop, offer }: Of<"look">) { return this.offers.look(shop, offer) }
  @Post("decide") @HttpCode(200) @Header("cache-control", "no-store")
  decide(@Body(new Shape(shapes.decide)) x: Of<"decide">) { return this.offers.decide(x) }

  // A store that sells its own goods, in the name of a person. What they may do is decided here.
  @Post("own") @HttpCode(200) @Header("cache-control", "no-store")
  own(@Who() who: Who, @Body(new Shape(shapes.own)) { store }: Of<"own">) { return this.offers.ownOf(who.id, store) }
  @Post("own/release") @HttpCode(200) @Header("cache-control", "no-store")
  release(@Who() who: Who, @Body(new Shape(shapes.release)) x: Of<"release">) { return this.offers.release(who.id, x) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.offers.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.offers.taken(ids) }
}
