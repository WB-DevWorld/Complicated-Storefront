import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { Reports } from "./reports.service.js"

const MOST_DAYS = 400, day = z.iso.date()
/** `before` is the first day that isn't in it any more. */
const period = z.strictObject({ channel: z.string().min(1).max(100), shop: z.string().regex(/^[a-z0-9-]+$/), from: day, before: day })
  .refine(({ from, before }) => { const days = (Date.parse(before) - Date.parse(from)) / 86_400_000; return days > 0 && days <= MOST_DAYS }, "A year at most, and not the wrong way round")

@Controller("insight")
@UseGuards(FromDashboard)
export class ReportsController {
  constructor(@Inject(Reports) private readonly reports: Reports) {}

  @Post("profit") @HttpCode(200) @Header("cache-control", "no-store")
  profit(@Body(new Shape(period)) { channel, shop, from, before }: z.infer<typeof period>) { return this.reports.overview(channel, shop, from, before) }
}
