import { Body, Controller, Header, HttpCode, Inject, NotFoundException, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { entryShape, Spending } from "./spending.service.js"

const channel = z.string().min(1).max(100), ofChannel = z.strictObject({ channel }), back = z.strictObject({ channel, id: z.uuid(), by: z.string().min(1).max(100) })

/** What staff write down that a campaign cost. The dashboard has checked that they may. Nothing here changes an entry. */
@Controller("marketing/spending")
@UseGuards(FromDashboard)
export class SpendingController {
  constructor(@Inject(Spending) private readonly spending: Spending) {}

  @Post("write") @HttpCode(204)
  write(@Body(new Shape(entryShape)) entry: z.output<typeof entryShape>) { return this.spending.write(entry) }

  /** Answers with the entry as it is afterwards. One that was taken back already stays as it is, so asking again does no harm. */
  @Post("take-back") @HttpCode(200) @Header("cache-control", "no-store")
  async takeBack(@Body(new Shape(back)) { channel, id, by }: z.infer<typeof back>) {
    await this.spending.takeBack(channel, id, by)
    const entry = await this.spending.one(channel, id)
    if (!entry) throw new NotFoundException({ error: "There is no such entry in this shop" })
    return entry
  }

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(ofChannel)) { channel }: z.infer<typeof ofChannel>) { return this.spending.list(channel) }
}
