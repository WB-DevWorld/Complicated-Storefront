import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { type TradeAsk, tradeAskSchema, TradeRequests } from "./trade.js"

const shop = z.string().regex(/^[a-z0-9-]+$/), id = z.uuid()
const shapes = {
  shop: z.strictObject({ shop }), list: z.strictObject({ shop, find: z.string().max(500).optional() }), one: z.strictObject({ shop, id }),
  act: z.strictObject({ shop, id, person: z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) }), do: z.enum(["again", "remove"]) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** Businesses' requests for a trade account (trade.ts). Every question is a POST, so that nothing about a customer stands in a log of addresses. */
@Controller("service/trade")
@UseGuards(FromDashboard)
export class TradeController {
  constructor(@Inject(TradeRequests) private readonly trade: TradeRequests) {}

  // From the shop's server, through the dashboard.
  @Post("ask") @HttpCode(200) @Header("cache-control", "no-store")
  ask(@Body(new Shape(tradeAskSchema)) ask: TradeAsk) { return this.trade.ask(ask) }

  // For staff. The dashboard has checked that they may.
  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) x: Of<"list">) { return this.trade.list(x.shop, x.find) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.trade.one(x.shop, x.id) }
  @Post("act") @HttpCode(200) @Header("cache-control", "no-store")
  act(@Body(new Shape(shapes.act)) x: Of<"act">) { return this.trade.act(x.shop, x.id, x.person, x.do) }
  @Post("all") @HttpCode(200) @Header("cache-control", "no-store")
  all(@Body(new Shape(shapes.shop)) x: Of<"shop">) { return this.trade.all(x.shop) }
}
