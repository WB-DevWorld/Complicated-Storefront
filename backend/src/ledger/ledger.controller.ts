import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { businessId, FromDashboard, placeId, Shape, storeId } from "../platform/index.js"
import { Compare } from "./compare.js"
import { Ledger } from "./ledger.service.js"
import { Payouts } from "./payouts.service.js"
import { rulesShape } from "./shares.js"

const by = z.string().min(1).max(200), words = z.string().trim().min(3).max(500), currency = z.string().regex(/^[A-Z]{3}$/)
/** For whom: "platform" for our own staff, else one business, which sees its own rows and those of its stores, narrowed to a store or a seller place where that is all the person may see. */
const whom = z.union([z.literal("platform"), z.strictObject({ business: businessId, store: storeId.optional(), place: placeId.optional() })])
const shapes = {
  balances: z.strictObject({ for: whom, store: storeId }), statement: z.strictObject({ for: whom, place: placeId, before: z.string().regex(/^\d{1,18}$/).optional() }),
  payouts: z.strictObject({ for: whom, store: storeId.optional(), place: placeId.optional() }), propose: z.strictObject({ for: whom, by, id: z.uuid(), place: placeId, currency }),
  one: z.strictObject({ for: whom, by, id: z.uuid() }), paid: z.strictObject({ for: whom, by, id: z.uuid(), reference: z.string().trim().min(3).max(200) }), stop: z.strictObject({ for: whom, by, id: z.uuid(), why: words }),
  correct: z.strictObject({ for: whom, by, id: z.uuid(), place: placeId, currency, amount: z.int().refine((n) => n !== 0), why: words }), decide: z.strictObject({ for: whom, by, id: z.uuid(), yes: z.boolean() }), corrections: z.strictObject({ for: whom, store: storeId }),
  rules: z.strictObject({ for: whom, store: storeId }), setRules: z.strictObject({ by, store: storeId, rules: rulesShape }), state: z.strictObject({}), explain: z.strictObject({ by, id: z.string().regex(/^\d{1,18}$/), words }),
}
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For staff and sellers, through the dashboard's server, which has checked who they are and what they may do. The database shows a business only its own rows, whatever is asked. */
@Controller("ledger")
@UseGuards(FromDashboard)
export class LedgerController {
  constructor(@Inject(Ledger) private readonly ledger: Ledger, @Inject(Payouts) private readonly payouts: Payouts, @Inject(Compare) private readonly compare: Compare) {}

  @Post("balances") @HttpCode(200) @Header("cache-control", "no-store")
  balances(@Body(new Shape(shapes.balances)) x: Of<"balances">) { return this.ledger.balances(x.for, x.store) }
  @Post("statement") @HttpCode(200) @Header("cache-control", "no-store")
  statement(@Body(new Shape(shapes.statement)) x: Of<"statement">) { return this.ledger.statement(x.for, x.place, { before: x.before }) }

  @Post("payouts") @HttpCode(200) @Header("cache-control", "no-store")
  list(@Body(new Shape(shapes.payouts)) x: Of<"payouts">) { return this.payouts.list(x.for, x) }
  @Post("payouts/propose") @HttpCode(200) @Header("cache-control", "no-store")
  propose(@Body(new Shape(shapes.propose)) x: Of<"propose">) { return this.payouts.propose(x.for, x.by, x) }
  @Post("payouts/approve") @HttpCode(200) @Header("cache-control", "no-store")
  approve(@Body(new Shape(shapes.one)) x: Of<"one">) { return this.payouts.approve(x.for, x.by, x.id) }
  @Post("payouts/paid") @HttpCode(200) @Header("cache-control", "no-store")
  paid(@Body(new Shape(shapes.paid)) x: Of<"paid">) { return this.payouts.paid(x.for, x.by, x.id, x.reference) }
  @Post("payouts/stop") @HttpCode(200) @Header("cache-control", "no-store")
  stop(@Body(new Shape(shapes.stop)) x: Of<"stop">) { return this.payouts.stop(x.for, x.by, x.id, x.why) }

  @Post("corrections") @HttpCode(200) @Header("cache-control", "no-store")
  corrections(@Body(new Shape(shapes.corrections)) x: Of<"corrections">) { return this.payouts.corrections(x.for, x.store) }
  @Post("corrections/ask") @HttpCode(200) @Header("cache-control", "no-store")
  correct(@Body(new Shape(shapes.correct)) x: Of<"correct">) { return this.payouts.correct(x.for, x.by, x) }
  @Post("corrections/decide") @HttpCode(200) @Header("cache-control", "no-store")
  decide(@Body(new Shape(shapes.decide)) x: Of<"decide">) { return this.payouts.decide(x.for, x.by, x.id, x.yes) }

  @Post("rules") @HttpCode(200) @Header("cache-control", "no-store")
  rules(@Body(new Shape(shapes.rules)) x: Of<"rules">) { return this.ledger.rules(x.for, x.store) }

  // Only for the platform's own staff.
  @Post("rules/set") @HttpCode(204)
  setRules(@Body(new Shape(shapes.setRules)) x: Of<"setRules">) { return this.ledger.setRules(x.store, x.rules, x.by) }
  @Post("compared") @HttpCode(200) @Header("cache-control", "no-store")
  state(@Body(new Shape(shapes.state)) _: Of<"state">) { return this.compare.state() }
  @Post("compared/explain") @HttpCode(200) @Header("cache-control", "no-store")
  explain(@Body(new Shape(shapes.explain)) x: Of<"explain">) { return this.compare.explain(x.by, x.id, x.words) }
}
