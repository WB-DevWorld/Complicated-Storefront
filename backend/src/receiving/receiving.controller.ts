import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, placeId, Shape } from "../platform/index.js"
import { ReceivingAccounts } from "./receiving.service.js"

const by = z.string().min(1).max(200), business = businessId, currency = z.string().regex(/^[A-Z]{3}$/), id = idShape<string>("rcv")
// Spaces and lines that people type inside a number are taken out.
const account = z.string().max(40).transform((x) => x.replace(/[\s-]/g, "")).pipe(z.string().regex(/^\d{8,20}$/)), number = { currency, bank: z.string().min(1).max(20), account }
const shapes = {
  banks: z.strictObject({ currency }), look: z.strictObject({ business, ...number }), add: z.strictObject({ business, by, ...number, nameThere: z.string().min(1).max(300) }),
  list: z.strictObject({ business }), choose: z.strictObject({ business, by, place: placeId, account: id, tell: z.strictObject({ shop: z.string().trim().min(1).max(120), key: z.string().regex(/^[a-z0-9-]{1,40}$/), emails: z.array(z.email().max(254)).max(50) }).optional() }), takeBack: z.strictObject({ business, by, place: placeId }),
  main: z.strictObject({ business, by, currency }), status: z.strictObject({ business, by, account: id, status: z.enum(["usable", "stopped"]) }), waiting: z.strictObject({}),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For the dashboard, which has checked that the person may. All of it is a POST, so that no number stands in a log of addresses. */
@Controller("receiving")
@UseGuards(FromDashboard)
export class ReceivingController {
  constructor(@Inject(ReceivingAccounts) private readonly accounts: ReceivingAccounts) {}

  @Post("banks") @HttpCode(200)
  async banks(@Body(new Shape(shapes.banks)) x: Of<"banks">) { return { banks: await this.accounts.banks(x.currency) } }
  @Post("look") @HttpCode(200) @Header("cache-control", "no-store")
  look(@Body(new Shape(shapes.look)) { business, ...x }: Of<"look">) { return this.accounts.look(business, x) }
  @Post("add") @HttpCode(200) @Header("cache-control", "no-store")
  add(@Body(new Shape(shapes.add)) { business, ...x }: Of<"add">) { return this.accounts.add(business, x) }
  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.list)) { business }: Of<"list">) { return this.accounts.list(business) }
  @Post("choose") @HttpCode(200) @Header("cache-control", "no-store")
  choose(@Body(new Shape(shapes.choose)) { business, place, ...x }: Of<"choose">) { return this.accounts.choose(business, place, x) }
  @Post("take-back") @HttpCode(200) @Header("cache-control", "no-store")
  takeBack(@Body(new Shape(shapes.takeBack)) { business, place, by }: Of<"takeBack">) { return this.accounts.takeBack(business, place, by) }

  // The platform's own people only.
  @Post("main") @HttpCode(200) @Header("cache-control", "no-store")
  main(@Body(new Shape(shapes.main)) { business, ...x }: Of<"main">) { return this.accounts.addMain(business, x) }
  @Post("status") @HttpCode(200) @Header("cache-control", "no-store")
  status(@Body(new Shape(shapes.status)) { business, account, ...x }: Of<"status">) { return this.accounts.setStatus(business, account, x) }
  @Post("waiting") @HttpCode(200) @Header("cache-control", "no-store")
  waiting(@Body(new Shape(shapes.waiting)) _: Of<"waiting">) { return this.accounts.waiting() }
}
