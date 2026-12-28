import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Filling } from "./filling.js"
import { Finding } from "./finding.js"
import { Sellers } from "./sellers.js"
import { type AskedSeller, type Compare, compareShape, doneShape, goodsShape, marketsShape, type Search, searchShape, sellerShape, turnShape } from "./shapes.js"

/** For the shop's servers, which reach it through the dashboard. Every question is a POST, so that nobody's search stands in a log of addresses. */
@Controller("search")
@UseGuards(FromDashboard)
export class SearchController {
  constructor(@Inject(Filling) private readonly filling: Filling, @Inject(Finding) private readonly finding: Finding, @Inject(Sellers) private readonly sellers: Sellers) {}

  @Post("turn") @HttpCode(200)
  turn(@Body(new Shape(turnShape)) { stores }: z.infer<typeof turnShape>) { return this.filling.turn(stores) }
  @Post("goods") @HttpCode(204)
  goods(@Body(new Shape(goodsShape)) x: z.infer<typeof goodsShape>) { return this.filling.goods(x) }
  @Post("done") @HttpCode(204)
  done(@Body(new Shape(doneShape)) x: z.infer<typeof doneShape>) { return this.filling.done(x) }

  @Post("search") @HttpCode(200) @Header("cache-control", "no-store")
  search(@Body(new Shape(searchShape)) x: Search) { return this.finding.search(x) }
  @Post("compare") @HttpCode(200) @Header("cache-control", "no-store")
  compare(@Body(new Shape(compareShape)) x: Compare) { return this.finding.compare(x) }

  @Post("markets") @HttpCode(200)
  markets(@Body(new Shape(marketsShape)) { stores }: z.infer<typeof marketsShape>) { return this.sellers.markets(stores) }
  @Post("seller") @HttpCode(200)
  seller(@Body(new Shape(sellerShape)) x: AskedSeller) { return this.sellers.seller(x) }
}
