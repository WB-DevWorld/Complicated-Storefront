import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, Shape } from "../platform/index.js"
import { OPEN } from "./earnings.js"
import { Earnings } from "./earnings.service.js"

const shop = z.string().regex(/^[a-z0-9-]+$/), person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) }), code = z.string().max(100), minor = z.int(), rate = z.int().min(0).max(10_000)
const where = { shop, channel: z.string().min(1).max(100), unmarked: z.boolean() }
const item = z.strictObject({ order: z.string().min(1).max(100), state: z.enum(OPEN), step: z.int().min(1).max(10_000), base: minor, rate, amount: minor, do: z.enum(["approve", "leave"]) })
const shapes = {
  report: z.strictObject({ ...where, code: code.optional() }), terms: z.strictObject({ shop, person, code, from: z.iso.date(), rate, waitingDays: z.int().min(0).max(365) }),
  decide: z.strictObject({ ...where, person, code, items: z.array(item).min(1).max(200).refine((all) => new Set(all.map((x) => x.order)).size === all.length, "Each order once") }),
  handOn: z.strictObject({ ...where, person, code, currency: z.string().regex(/^[A-Z]{3}$/), amount: minor.positive(), upTo: z.string().regex(/^\d{1,18}$/), reference: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ./_-]{2,99}$/) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** What partners earn. For staff: the dashboard has checked that they may. */
@Controller("partners")
@UseGuards(FromDashboard)
export class EarningsController {
  constructor(@Inject(Earnings) private readonly earnings: Earnings) {}

  @Post("earnings") @HttpCode(200) @Header("cache-control", "no-store")
  report(@Body(new Shape(shapes.report)) x: Of<"report">) { return this.earnings.report(x) }
  @Post("terms") @HttpCode(200) @Header("cache-control", "no-store")
  terms(@Body(new Shape(shapes.terms)) { shop, person, code, ...terms }: Of<"terms">) { return this.earnings.setTerms(shop, person, code, terms) }
  @Post("decide") @HttpCode(200) @Header("cache-control", "no-store")
  decide(@Body(new Shape(shapes.decide)) { person, items, ...where }: Of<"decide">) { return this.earnings.decide(where, person, items) }
  @Post("hand-on") @HttpCode(200) @Header("cache-control", "no-store")
  handOn(@Body(new Shape(shapes.handOn)) { shop, channel, unmarked, code, person, ...x }: Of<"handOn">) { return this.earnings.handOn({ shop, channel, unmarked, code }, person, x) }
}
