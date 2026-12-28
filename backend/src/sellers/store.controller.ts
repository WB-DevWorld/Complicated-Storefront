import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Sellers } from "./sellers.service.js"
import { forStore as shapes } from "./shapes.js"

type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For a store's staff. The dashboard has checked that they may look after this store's sellers. */
@Controller("sellers")
@UseGuards(FromDashboard)
export class StoreController {
  constructor(@Inject(Sellers) private readonly sellers: Sellers) {}

  @Post("store/which") @HttpCode(200) @Header("cache-control", "no-store")
  which(@Body(new Shape(shapes.which)) { shops }: Of<"which">) { return this.sellers.which(shops) }
  @Post("store/list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.shop)) { shop }: Of<"shop">) { return this.sellers.list(shop) }
  @Post("store/one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) { shop, id }: Of<"one">) { return this.sellers.forStore(shop, id) }
  @Post("store/settings") @HttpCode(200) @Header("cache-control", "no-store")
  settings(@Body(new Shape(shapes.settings)) { shop, person, ...x }: Of<"settings">) { return this.sellers.settle(shop, person, x) }
  @Post("store/terms") @HttpCode(200) @Header("cache-control", "no-store")
  terms(@Body(new Shape(shapes.terms)) { shop, person, ...x }: Of<"terms">) { return this.sellers.publishTerms(shop, person, x) }
  @Post("store/invite") @HttpCode(200) @Header("cache-control", "no-store")
  invite(@Body(new Shape(shapes.invite)) { shop, person, note }: Of<"invite">) { return this.sellers.invite(shop, person, note) }
  @Post("store/withdraw") @HttpCode(200) @Header("cache-control", "no-store")
  withdraw(@Body(new Shape(shapes.withdraw)) { shop, person, invitation }: Of<"withdraw">) { return this.sellers.withdraw(shop, person, invitation) }
  @Post("store/decide") @HttpCode(200) @Header("cache-control", "no-store")
  decide(@Body(new Shape(shapes.decide)) { shop, person, id, do: act, reason }: Of<"decide">) { return this.sellers.decide(shop, person, id, act, reason) }
  @Post("store/limits") @HttpCode(200) @Header("cache-control", "no-store")
  limits(@Body(new Shape(shapes.limits)) { shop, person, id, limits }: Of<"limits">) { return this.sellers.limit(shop, person, id, limits) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.sellers.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.sellers.taken(ids) }
}
