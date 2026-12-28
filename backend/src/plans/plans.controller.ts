import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, Shape, storeId } from "../platform/index.js"
import { Plans } from "./plans.service.js"

const by = z.string().min(1).max(200), business = businessId, plan = idShape<string>("pln"), name = z.string().trim().min(1).max(80), words = z.string().trim().max(500), most = z.int().min(0).max(10_000_000).nullable()
const currency = z.string().regex(/^[A-Z]{3}$/), terms = z.strictObject({ currency, price: z.int().min(0).max(1e12), percent: z.int().min(0).max(10_000), fixed: z.int().min(0).max(1e12), trialDays: z.int().min(0).max(366), introMonths: z.int().min(0).max(12).default(0), introPrice: z.int().min(0).max(1e12).default(0), marketplace: z.boolean(), limits: z.strictObject({ products: most, people: most, domains: most }) }).refine((t) => t.introPrice <= t.price, "The lower price is above the price")
const shapes = {
  offered: z.strictObject({ kind: z.enum(["single", "marketplace"]), country: z.string().regex(/^[A-Z]{2}$/) }), of: z.strictObject({ business, store: storeId }), choose: z.strictObject({ business, store: storeId, by, plan }),
  rates: z.strictObject({}), rate: z.strictObject({ by, base: currency, currency, rate: z.number().min(0.000001).max(1e9) }).refine((x) => x.base !== x.currency),
  all: z.strictObject({}), make: z.strictObject({ by, name, words, terms }), change: z.strictObject({ by, plan, name: name.optional(), words: words.optional(), offered: z.boolean().optional(), sort: z.int().min(0).max(1000).optional(), terms: terms.optional() }),
  settle: z.strictObject({ business, by, charge: idShape<string>("chg"), how: z.enum(["paid", "waived"]), why: z.string().trim().min(1).max(300) }),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For the dashboard, which has checked that the person may. */
@Controller("plans")
@UseGuards(FromDashboard)
export class PlansController {
  constructor(@Inject(Plans) private readonly plans: Plans) {}

  @Post("offered") @HttpCode(200)
  async offered(@Body(new Shape(shapes.offered)) { kind, country }: Of<"offered">) { return { plans: await this.plans.offered(kind, country) } }
  @Post("of") @HttpCode(200) @Header("cache-control", "no-store")
  of(@Body(new Shape(shapes.of)) { business, store }: Of<"of">) { return this.plans.of(business, store) }
  @Post("choose") @HttpCode(200) @Header("cache-control", "no-store")
  choose(@Body(new Shape(shapes.choose)) { business, store, ...x }: Of<"choose">) { return this.plans.choose(business, store, x) }

  // The platform's own people only.
  @Post("all") @HttpCode(200) @Header("cache-control", "no-store")
  async all(@Body(new Shape(shapes.all)) _: Of<"all">) { return { plans: await this.plans.all() } }
  @Post("rates") @HttpCode(200) @Header("cache-control", "no-store")
  rates(@Body(new Shape(shapes.rates)) _: Of<"rates">) { return this.plans.ratesWanted() }
  @Post("rate") @HttpCode(200)
  async rate(@Body(new Shape(shapes.rate)) x: Of<"rate">) { return { rates: await this.plans.setRate(x) } }
  @Post("make") @HttpCode(200)
  make(@Body(new Shape(shapes.make)) x: Of<"make">) { return this.plans.make(x) }
  @Post("change") @HttpCode(200)
  change(@Body(new Shape(shapes.change)) { plan, ...x }: Of<"change">) { return this.plans.change(plan, x) }
  @Post("give") @HttpCode(200)
  give(@Body(new Shape(shapes.choose)) { business, store, ...x }: Of<"choose">) { return this.plans.choose(business, store, { ...x, given: true }) }
  @Post("settle") @HttpCode(200)
  settle(@Body(new Shape(shapes.settle)) { business, charge, ...x }: Of<"settle">) { return this.plans.settle(business, charge, x) }
}
