import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Joining } from "./joining.service.js"
import { forStaff as shapes, type JoinAsk, joinAskSchema } from "./shapes.js"

type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** Businesses that ask to join (joining.service.ts). Every question is a POST, so that nothing about anybody stands in a log of addresses. */
@Controller("joining")
@UseGuards(FromDashboard)
export class JoiningController {
  constructor(@Inject(Joining) private readonly joining: Joining) {}

  // From the shop's server, through the dashboard.
  @Post("ask") @HttpCode(200) @Header("cache-control", "no-store")
  ask(@Body(new Shape(joinAskSchema)) ask: JoinAsk) { return this.joining.ask(ask) }

  // For staff. The dashboard has checked that they may.
  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { shop }: Of<"list">) { return this.joining.list(shop) }
  @Post("stores") @HttpCode(200) @Header("cache-control", "no-store")
  stores(@Body(new Shape(shapes.stores)) _: Of<"stores">) { return this.joining.stores() }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) { shop, id }: Of<"one">) { return this.joining.one(shop, id) }
  @Post("takes") @HttpCode(200) @Header("cache-control", "no-store")
  takes(@Body(new Shape(shapes.takes)) { shop, person, ...x }: Of<"takes">) { return this.joining.take(shop, person, x) }
  @Post("answer") @HttpCode(200) @Header("cache-control", "no-store")
  answer(@Body(new Shape(shapes.answer)) x: Of<"answer">) { return this.joining.answer(x.shop, x.person, x.id, x.do, x.brand) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.joining.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.joining.taken(ids) }
}
