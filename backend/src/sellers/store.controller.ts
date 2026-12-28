import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Disputes } from "./disputes.service.js"
import { DisputePictures } from "./pictures.service.js"
import { Ratings } from "./ratings.service.js"
import { Sellers } from "./sellers.service.js"
import { forStore as shapes } from "./shapes.js"

type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For a store's staff. The dashboard has checked that they may look after this store's sellers. */
@Controller("sellers")
@UseGuards(FromDashboard)
export class StoreController {
  constructor(@Inject(Sellers) private readonly sellers: Sellers, @Inject(Disputes) private readonly disputes: Disputes, @Inject(DisputePictures) private readonly pictures: DisputePictures, @Inject(Ratings) private readonly ratings: Ratings) {}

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

  @Post("store/disputes") @HttpCode(200) @Header("cache-control", "no-store")
  quarrels(@Body(new Shape(shapes.shop)) { shop }: Of<"shop">) { return this.disputes.forStore(shop) }
  @Post("store/dispute") @HttpCode(200) @Header("cache-control", "no-store")
  dispute(@Body(new Shape(shapes.dispute)) { shop, id }: Of<"dispute">) { return this.disputes.oneFor(shop, id) }
  @Post("store/judge") @HttpCode(200) @Header("cache-control", "no-store")
  judge(@Body(new Shape(shapes.judge)) { shop, person, id, ...x }: Of<"judge">) { return this.disputes.decide(shop, person, id, x) }
  @Post("store/say") @HttpCode(200) @Header("cache-control", "no-store")
  say(@Body(new Shape(shapes.say)) { shop, person, id, words }: Of<"say">) { return this.disputes.sayFor(shop, person, id, words) }
  @Post("store/letter") @HttpCode(200) @Header("cache-control", "no-store")
  letter(@Body(new Shape(shapes.letter)) { shop, person, id, key, do: how }: Of<"letter">) { return this.disputes.letterFor(shop, person, id, key, how) }
  @Post("store/picture") @HttpCode(200) @Header("cache-control", "no-store")
  picture(@Body(new Shape(shapes.picture)) { shop, id, picture }: Of<"picture">) { return this.pictures.forStore(shop, id, picture) }
  @Post("store/picture-drop") @HttpCode(200) @Header("cache-control", "no-store")
  drop(@Body(new Shape(shapes.drop)) { shop, person, id, picture }: Of<"drop">) { return this.pictures.dropByStore(shop, person, id, picture) }
  @Post("store/ratings") @HttpCode(200) @Header("cache-control", "no-store")
  rated(@Body(new Shape(shapes.shop)) { shop }: Of<"shop">) { return this.ratings.forStore(shop) }
  @Post("store/read") @HttpCode(200) @Header("cache-control", "no-store")
  read(@Body(new Shape(shapes.read)) { shop, person, id, ...x }: Of<"read">) { return this.ratings.read(shop, person, id, x) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.sellers.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.sellers.taken(ids) }
}
