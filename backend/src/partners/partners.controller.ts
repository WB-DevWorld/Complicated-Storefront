import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { carryFor, carrySchema, Database, FromDashboard, Shape } from "../platform/index.js"
import { Partners } from "./partners.service.js"

const shop = z.string().regex(/^[a-z0-9-]+$/), person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) }), code = z.string().max(100)
// Longer than allowed, so that staff read why in the service's own words.
const box = z.string().max(5000).nullish(), boxes = { name: box, email: box, until: box, note: box }
const shapes = {
  shop: z.strictObject({ shop }), make: z.strictObject({ shop, person, code: code.nullish(), ...boxes }), change: z.strictObject({ shop, person, code, ...boxes }), remove: z.strictObject({ shop, person, code }),
  report: z.strictObject({ shop, channel: z.string().min(1).max(100), /** Orders that say no shop count too. */ unmarked: z.boolean(), from: z.iso.datetime() }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>

/** For staff. The dashboard has checked that they may. Every question is a POST, so that no code or name stands in a log of addresses. */
@Controller("partners")
@UseGuards(FromDashboard)
export class PartnersController {
  constructor(@Inject(Partners) private readonly partners: Partners, @Inject(Database) private readonly db: Database) {}

  @Post("list") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.shop)) { shop }: Of<"shop">) { return this.partners.list(shop) }
  @Post("make") @HttpCode(200) @Header("cache-control", "no-store")
  make(@Body(new Shape(shapes.make)) { shop, person, ...x }: Of<"make">) { return this.partners.make(shop, person, x) }
  @Post("change") @HttpCode(200) @Header("cache-control", "no-store")
  change(@Body(new Shape(shapes.change)) { shop, person, code, ...x }: Of<"change">) { return this.partners.change(shop, person, code, x) }
  @Post("remove") @HttpCode(200) @Header("cache-control", "no-store")
  remove(@Body(new Shape(shapes.remove)) { shop, person, code }: Of<"remove">) { return this.partners.remove(shop, person, code) }
  @Post("report") @HttpCode(200) @Header("cache-control", "no-store")
  report(@Body(new Shape(shapes.report)) x: Of<"report">) { return this.partners.report(x) }

  // What the dashboard had before, moved once.
  @Post("carry") @HttpCode(200)
  carry(@Body(new Shape(carrySchema)) x: z.infer<typeof carrySchema>) { return carryFor(this.db, "partners", ["partners"])(x) }

  // The dashboard keeps the history.
  @Post("history") @HttpCode(200) @Header("cache-control", "no-store")
  history() { return this.partners.history() }
  @Post("history/taken") @HttpCode(204)
  taken(@Body(new Shape(shapes.taken)) { ids }: Of<"taken">) { return this.partners.taken(ids) }
}
