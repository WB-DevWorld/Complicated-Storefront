import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import type { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { asked, type Batch, batchShape, carriedShape, ofShop, soldAsked } from "./shapes.js"
import { Totals } from "./totals.service.js"

/** Every question is a POST, so that no shop's name stands in a log of addresses. */
@Controller("measuring")
@UseGuards(FromDashboard)
export class MeasuringController {
  constructor(@Inject(Totals) private readonly totals: Totals) {}

  @Post("add") @HttpCode(204)
  add(@Body(new Shape(batchShape)) batch: Batch) { return this.totals.add(batch) }

  @Post("carry") @HttpCode(204)
  carry(@Body(new Shape(carriedShape)) { rows }: z.infer<typeof carriedShape>) { return this.totals.carry(rows) }

  @Post("report") @HttpCode(200) @Header("cache-control", "no-store")
  report(@Body(new Shape(asked)) of: z.infer<typeof asked>) { return this.totals.report(of) }

  @Post("reads") @HttpCode(200) @Header("cache-control", "no-store")
  reads(@Body(new Shape(asked)) of: z.infer<typeof asked>) { return this.totals.reads(of) }

  @Post("sold") @HttpCode(200) @Header("cache-control", "no-store")
  sold(@Body(new Shape(soldAsked)) { shops }: z.infer<typeof soldAsked>) { return this.totals.sold(shops) }

  @Post("all") @HttpCode(200) @Header("cache-control", "no-store")
  all(@Body(new Shape(ofShop)) { shop }: z.infer<typeof ofShop>) { return this.totals.all(shop) }
}
