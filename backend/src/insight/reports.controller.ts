import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, placeId, Shape, storeId, Who } from "../platform/index.js"
import { Rights } from "../registry/index.js"
import { GoodsReports } from "./goods.service.js"
import { Reports } from "./reports.service.js"

const MOST_DAYS = 400, day = z.iso.date()
/** `before` is the first day that isn't in it any more. */
const fields = { channel: z.string().min(1).max(100), shop: z.string().regex(/^[a-z0-9-]+$/), from: day, before: day }
const fits = ({ from, before }: { from: string; before: string }) => { const days = (Date.parse(before) - Date.parse(from)) / 86_400_000; return days > 0 && days <= MOST_DAYS }, WRONG = "A year at most, and not the wrong way round"
const period = z.strictObject(fields).refine(fits, WRONG)
/** What customers wait for, which the dashboard knows. Only which goods and how many people. */
const wish = z.strictObject({ product: z.string().min(1).max(100), variant: z.string().min(1).max(100).nullable(), people: z.int().min(1) })
const goodsAsked = z.strictObject({ ...fields, asked: z.array(wish).max(1000) }).refine(fits, WRONG)
/** A store's own people look at the store, a seller's at their place in it. */
const hereAsked = z.strictObject({ at: z.union([z.strictObject({ store: storeId }), z.strictObject({ place: placeId })]), from: day, before: day }).refine(fits, WRONG)

@Controller("insight")
@UseGuards(FromDashboard)
export class ReportsController {
  constructor(@Inject(Reports) private readonly reports: Reports, @Inject(GoodsReports) private readonly goodsReports: GoodsReports, @Inject(Rights) private readonly rights: Rights) {}

  @Post("profit") @HttpCode(200) @Header("cache-control", "no-store")
  profit(@Body(new Shape(period)) { channel, shop, from, before }: z.infer<typeof period>) { return this.reports.overview(channel, shop, from, before) }

  @Post("goods") @HttpCode(200) @Header("cache-control", "no-store")
  goods(@Body(new Shape(goodsAsked)) of: z.infer<typeof goodsAsked>) { return this.goodsReports.of(of) }

  /** For people who are mostly no staff of the dashboard. What they may see is decided here. */
  @Post("goods/here") @HttpCode(200) @Header("cache-control", "no-store")
  async here(@Who() who: Who, @Body(new Shape(hereAsked)) { at, ...period }: z.infer<typeof hereAsked>) {
    const where = await this.rights.must(who.id, "reports.see", at)
    return this.goodsReports.here({ ...where, store: where.store! }, await this.rights.may(who.id, "money.see", at), period)
  }
}
