import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, idShape, refuse, Shape, storeId, Who } from "../platform/index.js"
import { Rights } from "../registry/index.js"
import { Plans } from "./plans.service.js"

const business = businessId, plan = idShape<string>("pln"), name = z.string().trim().min(1).max(80), words = z.string().trim().max(500), most = z.int().min(0).max(10_000_000).nullable()
const currency = z.string().regex(/^[A-Z]{3}$/), terms = z.strictObject({ currency, price: z.int().min(0).max(1e12), percent: z.int().min(0).max(10_000), fixed: z.int().min(0).max(1e12), trialDays: z.int().min(0).max(366), introMonths: z.int().min(0).max(12).default(0), introPrice: z.int().min(0).max(1e12).default(0), marketplace: z.boolean(), limits: z.strictObject({ products: most, people: most, domains: most }) }).refine((t) => t.introPrice <= t.price, "The lower price is above the price")
const shapes = {
  offered: z.strictObject({ kind: z.enum(["single", "marketplace"]), country: z.string().regex(/^[A-Z]{2}$/) }), of: z.strictObject({ store: storeId }), choose: z.strictObject({ store: storeId, plan }),
  limits: z.strictObject({ business, store: storeId }), give: z.strictObject({ business, store: storeId, plan }),
  rates: z.strictObject({}), rate: z.strictObject({ base: currency, currency, rate: z.number().min(0.000001).max(1e9) }).refine((x) => x.base !== x.currency),
  all: z.strictObject({}), make: z.strictObject({ name, words, terms }), change: z.strictObject({ plan, name: name.optional(), words: words.optional(), offered: z.boolean().optional(), sort: z.int().min(0).max(1000).optional(), terms: terms.optional() }),
  settle: z.strictObject({ business, charge: idShape<string>("chg"), how: z.enum(["paid", "waived"]), why: z.string().trim().min(1).max(300) }),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For the dashboard, in the name of a person. What they may do is decided here, by their rights at the store. */
@Controller("plans")
@UseGuards(FromDashboard)
export class PlansController {
  constructor(@Inject(Plans) private readonly plans: Plans, @Inject(Rights) private readonly rights: Rights) {}
  private ours(who: Who) { if (!this.rights.isOwner(who.id)) refuse("Only the platform's owner does this.", 403) }

  /** What anybody who opens a store may choose from, so it needs a person and no right. */
  @Post("offered") @HttpCode(200)
  async offered(@Who() _: Who, @Body(new Shape(shapes.offered)) { kind, country }: Of<"offered">) { return { plans: await this.plans.offered(kind, country) } }
  @Post("of") @HttpCode(200) @Header("cache-control", "no-store")
  async of(@Who() who: Who, @Body(new Shape(shapes.of)) { store }: Of<"of">) { const { business } = await this.rights.must(who.id, "plan.see", { store }); return this.plans.of(business, store) }
  @Post("choose") @HttpCode(200) @Header("cache-control", "no-store")
  async choose(@Who() who: Who, @Body(new Shape(shapes.choose)) { store, ...x }: Of<"choose">) { const { business } = await this.rights.must(who.id, "plan.change", { store }); return this.plans.choose(business, store, { ...x, by: who.id }) }
  /**
   * Without a person: the dashboard's server asks for itself, when somebody without any right here, such as an administrator,
   * invites a colleague. So it says the plan's name and limits, and never a price, a charge or another plan.
   */
  @Post("limits") @HttpCode(200) @Header("cache-control", "no-store")
  async limits(@Body(new Shape(shapes.limits)) { business, store }: Of<"limits">) { return { now: await this.plans.limitsOf(business, store) } }

  // The platform's owner only.
  @Post("all") @HttpCode(200) @Header("cache-control", "no-store")
  async all(@Who() who: Who, @Body(new Shape(shapes.all)) _: Of<"all">) { this.ours(who); return { plans: await this.plans.all() } }
  @Post("rates") @HttpCode(200) @Header("cache-control", "no-store")
  rates(@Who() who: Who, @Body(new Shape(shapes.rates)) _: Of<"rates">) { this.ours(who); return this.plans.ratesWanted() }
  @Post("rate") @HttpCode(200)
  async rate(@Who() who: Who, @Body(new Shape(shapes.rate)) x: Of<"rate">) { this.ours(who); return { rates: await this.plans.setRate({ ...x, by: who.id }) } }
  @Post("make") @HttpCode(200)
  make(@Who() who: Who, @Body(new Shape(shapes.make)) x: Of<"make">) { this.ours(who); return this.plans.make({ ...x, by: who.id }) }
  @Post("change") @HttpCode(200)
  change(@Who() who: Who, @Body(new Shape(shapes.change)) { plan, ...x }: Of<"change">) { this.ours(who); return this.plans.change(plan, { ...x, by: who.id }) }
  @Post("give") @HttpCode(200)
  give(@Who() who: Who, @Body(new Shape(shapes.give)) { business, store, ...x }: Of<"give">) { this.ours(who); return this.plans.choose(business, store, { ...x, by: who.id, given: true }) }
  @Post("settle") @HttpCode(200)
  settle(@Who() who: Who, @Body(new Shape(shapes.settle)) { business, charge, ...x }: Of<"settle">) { this.ours(who); return this.plans.settle(business, charge, { ...x, by: who.id }) }
}
