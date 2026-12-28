import { Body, Controller, Header, HttpCode, Inject, Post, UseGuards } from "@nestjs/common"
import { z } from "zod"
import { FromDashboard, placeId, refuse, Shape, type StoreId, storeId, Who, type Whom } from "../platform/index.js"
import { type At, Registry, type Right, Rights } from "../registry/index.js"
import { Compare } from "./compare.js"
import { Ledger } from "./ledger.service.js"
import { Payouts } from "./payouts.service.js"
import { rulesShape } from "./shares.js"

const words = z.string().trim().min(3).max(500), currency = z.string().regex(/^[A-Z]{3}$/), store = storeId, place = placeId, id = z.uuid()
/** A store's own people look at the store, a seller's at their place in it. */
const at = z.union([z.strictObject({ store }), z.strictObject({ place })])
const shapes = {
  look: z.strictObject({ at }), statement: z.strictObject({ at: z.union([z.strictObject({ place }), z.strictObject({ store, place })]), before: z.string().regex(/^\d{1,18}$/).optional() }), store: z.strictObject({ store }),
  propose: z.strictObject({ store, id, place, currency }), one: z.strictObject({ store, id }), paid: z.strictObject({ store, id, reference: z.string().trim().min(3).max(200) }), stop: z.strictObject({ store, id, why: words }),
  correct: z.strictObject({ store, id, place, currency, amount: z.int().refine((n) => n !== 0), why: words }), decide: z.strictObject({ store, id, yes: z.boolean() }),
  setRules: z.strictObject({ store, rules: rulesShape, /** What this person was looking at. Refused when somebody else changed it meanwhile. */ was: rulesShape.optional() }), state: z.strictObject({}), explain: z.strictObject({ id: z.string().regex(/^\d{1,18}$/), words }),
}
/** What a person can do about the money of a store. */
const DECIDES = ["payouts.propose", "payouts.approve", "ledger.correct"] as const satisfies Right[]
type Of<K extends keyof typeof shapes> = z.output<(typeof shapes)[K]>

/** For staff and sellers, through the dashboard's server, which has checked who they are. What they may do is decided here, and the database shows each business only its own rows. */
@Controller("ledger")
@UseGuards(FromDashboard)
export class LedgerController {
  constructor(@Inject(Ledger) private readonly ledger: Ledger, @Inject(Payouts) private readonly payouts: Payouts, @Inject(Compare) private readonly compare: Compare, @Inject(Rights) private readonly rights: Rights, @Inject(Registry) private readonly registry: Registry) {}

  /** For whom the work is done, if this person may do it there. */
  private async for(who: Who, right: Right, at: At): Promise<Whom & { store: string }> {
    const { business, store, place } = await this.rights.must(who.id, right, at)
    return { business, store: store!, ...(place ? { place } : {}) }
  }
  private async platform(who: Who) { if (!(await this.rights.isPlatform(who.id))) refuse("There is no such page, or it isn't yours", 404) }

  @Post("balances") @HttpCode(200) @Header("cache-control", "no-store")
  async balances(@Who() who: Who, @Body(new Shape(shapes.look)) x: Of<"look">) {
    const whom = await this.for(who, "money.see", x.at), store = whom.store as StoreId, seen = (await this.registry.placesIn(store)).filter((p) => !p.own && (!whom.place || p.id === whom.place))
    // For the page: what to call each seller, and what it offers this person. Every address decides again by itself.
    const may = "store" in x.at ? await Promise.all(DECIDES.map(async (r) => ((await this.rights.may(who.id, r, x.at)) ? [r] : []))) : []
    return { ...await this.ledger.balances(whom, store), name: (await this.registry.store(store))!.name, names: Object.fromEntries(seen.map((p) => [p.id, p.name])), may: may.flat() }
  }
  @Post("statement") @HttpCode(200) @Header("cache-control", "no-store")
  async statement(@Who() who: Who, @Body(new Shape(shapes.statement)) { at, before }: Of<"statement">) { return this.ledger.statement(await this.for(who, "money.see", "store" in at ? { store: at.store } : at), at.place, { before }) }

  @Post("payouts") @HttpCode(200) @Header("cache-control", "no-store")
  async list(@Who() who: Who, @Body(new Shape(shapes.look)) x: Of<"look">) { const whom = await this.for(who, "money.see", x.at); return this.payouts.list(whom, { store: whom.store, place: whom.place }) }
  @Post("payouts/propose") @HttpCode(200) @Header("cache-control", "no-store")
  async propose(@Who() who: Who, @Body(new Shape(shapes.propose)) { store, ...x }: Of<"propose">) { return this.payouts.propose(await this.for(who, "payouts.propose", { store }), who.id, x) }
  @Post("payouts/approve") @HttpCode(200) @Header("cache-control", "no-store")
  async approve(@Who() who: Who, @Body(new Shape(shapes.one)) x: Of<"one">) { return this.payouts.approve(await this.for(who, "payouts.approve", x), who.id, x.id) }
  @Post("payouts/paid") @HttpCode(200) @Header("cache-control", "no-store")
  async paid(@Who() who: Who, @Body(new Shape(shapes.paid)) x: Of<"paid">) { return this.payouts.paid(await this.for(who, "payouts.approve", x), who.id, x.id, x.reference) }
  @Post("payouts/stop") @HttpCode(200) @Header("cache-control", "no-store")
  async stop(@Who() who: Who, @Body(new Shape(shapes.stop)) x: Of<"stop">) { return this.payouts.stop(await this.for(who, "payouts.approve", x), who.id, x.id, x.why) }

  @Post("corrections") @HttpCode(200) @Header("cache-control", "no-store")
  async corrections(@Who() who: Who, @Body(new Shape(shapes.store)) x: Of<"store">) { return this.payouts.corrections(await this.for(who, "money.see", x), x.store) }
  @Post("corrections/ask") @HttpCode(200) @Header("cache-control", "no-store")
  async correct(@Who() who: Who, @Body(new Shape(shapes.correct)) { store, ...x }: Of<"correct">) { return this.payouts.correct(await this.for(who, "ledger.correct", { store }), who.id, x) }
  @Post("corrections/decide") @HttpCode(200) @Header("cache-control", "no-store")
  async decide(@Who() who: Who, @Body(new Shape(shapes.decide)) x: Of<"decide">) { return this.payouts.decide(await this.for(who, "ledger.correct", x), who.id, x.id, x.yes) }

  @Post("rules") @HttpCode(200) @Header("cache-control", "no-store")
  async rules(@Who() who: Who, @Body(new Shape(shapes.store)) x: Of<"store">) {
    const rules = await this.ledger.rules(await this.for(who, "money.see", x), x.store)
    return { rules, /** Whether this person may change them. */ may: (await this.rights.isPlatform(who.id)) && Boolean(await this.rights.may(who.id, "ledger.rules", x)) }
  }

  // Only for the platform's own staff: these rest on what Paystack and the law allow, or show every business.
  @Post("rules/set") @HttpCode(204)
  async setRules(@Who() who: Who, @Body(new Shape(shapes.setRules)) x: Of<"setRules">) { await this.platform(who); await this.for(who, "ledger.rules", x); await this.ledger.setRules(x.store, x.rules, who.id, x.was) }
  @Post("compared") @HttpCode(200) @Header("cache-control", "no-store")
  async state(@Who() who: Who, @Body(new Shape(shapes.state)) _: Of<"state">) { await this.rights.mustPlatform(who.id, "money.see"); return this.compare.state() }
  @Post("compared/explain") @HttpCode(200) @Header("cache-control", "no-store")
  async explain(@Who() who: Who, @Body(new Shape(shapes.explain)) x: Of<"explain">) { await this.rights.mustPlatform(who.id, "ledger.correct"); return this.compare.explain(who.id, x.id, x.words) }
}
