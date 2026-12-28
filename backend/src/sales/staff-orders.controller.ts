import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { LISTS, StaffOrders } from "./staff-orders.js"

const shop = { channel: z.string().min(1).max(200), shop: z.string().regex(/^[a-z0-9-]+$/), unmarked: z.boolean() }
const time = z.string().max(40).refine((x) => !Number.isNaN(Date.parse(x)))
const shapes = {
  list: z.strictObject({ ...shop, list: z.enum(Object.keys(LISTS) as [keyof typeof LISTS]), status: z.string().regex(/^\w{1,40}$/).optional(), number: z.int().positive().optional(), from: time.optional(), before: time.optional(), enough: z.int().positive().optional() }),
  one: z.strictObject({ ...shop, id: z.string().regex(/^\w[\w-]{0,99}$/) }),
}

/** For staff. The dashboard has checked that they may see this shop's orders. Every question is a POST, so that no order stands in a log of addresses. */
@Controller("orders")
@UseGuards(FromDashboard)
export class StaffOrdersController {
  constructor(@Inject(StaffOrders) private readonly orders: StaffOrders) {}

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { channel, shop, unmarked, ...wanted }: z.infer<typeof shapes.list>) { return this.orders.list({ channel, shop, unmarked }, wanted) }
  @Post("one") @HttpCode(200) @Header("cache-control", "no-store")
  one(@Body(new Shape(shapes.one)) { id, ...shop }: z.infer<typeof shapes.one>) { return this.orders.one(shop, id) }
}
