import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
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
  constructor(@Inject(Sellers) private readonly sellers: Sellers) {}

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
  @Post("invite") @HttpCode(200) @Header("cache-control", "no-store")
  invite(@Body(new Shape(shapes.invite)) { person, id, note }: Of<"invite">) { return this.sellers.inviteHelper(person, id, note) }
  @Post("withdraw") @HttpCode(200) @Header("cache-control", "no-store")
  withdraw(@Body(new Shape(shapes.withdraw)) { person, id, invitation }: Of<"withdraw">) { return this.sellers.withdrawHelper(person, id, invitation) }
  @Post("remove") @HttpCode(200) @Header("cache-control", "no-store")
  remove(@Body(new Shape(shapes.remove)) { person, id, who }: Of<"remove">) { return this.sellers.removePerson(person, id, who) }
}
