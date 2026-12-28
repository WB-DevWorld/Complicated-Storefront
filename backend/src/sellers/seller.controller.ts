import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Disputes } from "./disputes.service.js"
import { DisputePictures } from "./pictures.service.js"
import { Ratings } from "./ratings.service.js"
import { Sellers } from "./sellers.service.js"
import { forSeller as shapes } from "./shapes.js"

type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/**
 * For the people who sell. The dashboard only knows who they are, from their own AccessLobby session. Whether they
 * work for the seller they name is checked here, at every question.
 */
@Controller("sellers/mine")
@UseGuards(FromDashboard)
export class SellerController {
  constructor(@Inject(Sellers) private readonly sellers: Sellers, @Inject(Disputes) private readonly disputes: Disputes, @Inject(DisputePictures) private readonly pictures: DisputePictures, @Inject(Ratings) private readonly ratings: Ratings) {}

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.person)) { person }: Of<"person">) { return this.sellers.mine(person) }
  @Post("look") @HttpCode(200) @Header("cache-control", "no-store")
  look(@Body(new Shape(shapes.look)) { token }: Of<"look">) { return this.sellers.look(token) }
  @Post("accept") @HttpCode(200) @Header("cache-control", "no-store")
  accept(@Body(new Shape(shapes.accept)) { person, token }: Of<"accept">) { return this.sellers.accept(person, token) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) { person, id }: Of<"one">) { return this.sellers.forSeller(person, id) }
  @Post("save") @HttpCode(200) @Header("cache-control", "no-store")
  save(@Body(new Shape(shapes.save)) { person, id, details }: Of<"save">) { return this.sellers.save(person, id, details) }
  @Post("agree") @HttpCode(200) @Header("cache-control", "no-store")
  agree(@Body(new Shape(shapes.agree)) { person, id, terms }: Of<"agree">) { return this.sellers.agree(person, id, terms) }
  @Post("send") @HttpCode(200) @Header("cache-control", "no-store")
  send(@Body(new Shape(shapes.send)) { person, id, offer }: Of<"send">) { return this.sellers.send(person, id, offer) }
  @Post("act") @HttpCode(200) @Header("cache-control", "no-store")
  act(@Body(new Shape(shapes.act)) { person, id, do: act }: Of<"act">) { return this.sellers.act(person, id, act) }
  @Post("disputes") @HttpCode(200) @Header("cache-control", "no-store")
  quarrels(@Body(new Shape(shapes.one)) { person, id }: Of<"one">) { return this.disputes.listOf(person, id) }
  @Post("dispute") @HttpCode(200) @Header("cache-control", "no-store")
  dispute(@Body(new Shape(shapes.dispute)) { person, id, dispute }: Of<"dispute">) { return this.disputes.oneOf(person, id, dispute) }
  @Post("answer") @HttpCode(200) @Header("cache-control", "no-store")
  answer(@Body(new Shape(shapes.answer)) { person, id, dispute, ...x }: Of<"answer">) { return this.disputes.bySeller(person, id, dispute, x) }
  @Post("picture") @HttpCode(200) @Header("cache-control", "no-store")
  picture(@Body(new Shape(shapes.picture)) { person, id, dispute, picture }: Of<"picture">) { return this.pictures.forSeller(person, id, dispute, picture) }
  @Post("picture-add") @HttpCode(200) @Header("cache-control", "no-store")
  add(@Body(new Shape(shapes.add)) { person, id, dispute, data }: Of<"add">) { return this.pictures.addBySeller(person, id, dispute, data) }
  @Post("picture-drop") @HttpCode(200) @Header("cache-control", "no-store")
  drop(@Body(new Shape(shapes.picture)) { person, id, dispute, picture }: Of<"picture">) { return this.pictures.dropBySeller(person, id, dispute, picture) }
  @Post("ratings") @HttpCode(200) @Header("cache-control", "no-store")
  rated(@Body(new Shape(shapes.one)) { person, id }: Of<"one">) { return this.ratings.listOf(person, id) }
  @Post("reply") @HttpCode(200) @Header("cache-control", "no-store")
  reply(@Body(new Shape(shapes.reply)) { person, id, rating, words }: Of<"reply">) { return this.ratings.reply(person, id, rating, words) }
}
