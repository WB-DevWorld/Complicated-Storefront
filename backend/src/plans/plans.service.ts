import { Inject, Injectable, type OnModuleInit } from "@nestjs/common"
import { type BusinessId, Database, Events, newId, refuse, Rounds, type StoreId, type Tx } from "../platform/index.js"
import { Registry, type Store } from "../registry/index.js"
import { chargeMade, chargeSettled, planChanged } from "./events.js"
import { localOf, type Rate, wanted } from "./local.js"
import { dayOf, monthAround, plusDays, plusMonths } from "./months.js"

/** What a plan can limit. Null: no limit. Whoever adds one of these asks `limitOf` first. */
export type Limits = { products: number | null; people: number | null; domains: number | null }
/** `percent` in hundredths of a percent, amounts in whole minor units. `price` is for each month. After the free days, `introMonths` months cost only `introPrice`. */
export type PlanTerms = { currency: string; price: number; percent: number; fixed: number; trialDays: number; introMonths: number; introPrice: number; marketplace: boolean; limits: Limits }
export type Plan = { id: string; name: string; words: string; offered: boolean; sort: number; terms: PlanTerms }
export type Fee = { percent: number; fixed: number; currency: string }
type Held = PlanTerms & { id: string; terms: string; plan: string; name: string; countsFrom: Date; paysFrom: string; trial: boolean; /** So many months from paysFrom at the lower price. */ intro: number }
type Charge = { id: string; store: StoreId; business: BusinessId; firstDay: string; until: string; amount: number; currency: string; test: boolean; status: "open" | "paid" | "waived"; why: string | null; madeAt: Date }

const TERMS = `t.currency, t.price::float8 as price, t.percent, t.fixed::float8 as fixed, t.trial_days as "trialDays", t.intro_months as "introMonths", t.intro_price::float8 as "introPrice", t.marketplace, t.limits`
const PLANS = `select p.id, p.name, p.words, p.offered, p.sort, json_build_object('currency', t.currency, 'price', t.price, 'percent', t.percent, 'fixed', t.fixed, 'trialDays', t.trial_days, 'introMonths', t.intro_months, 'introPrice', t.intro_price, 'marketplace', t.marketplace, 'limits', t.limits) as terms, t.id::text as "termsId"
  from plans.plans p join lateral (select * from plans.terms where plan = p.id order by id desc limit 1) t on true`
const HELD = `select h.id::text, h.terms::text, t.plan, p.name, h.counts_from as "countsFrom", h.pays_from::text as "paysFrom", h.trial, h.intro_months as intro, ${TERMS} from plans.held h join plans.terms t on t.id = h.terms join plans.plans p on p.id = t.plan`
const CHARGE = `id, store, business, first_day::text as "firstDay", until::text, amount::float8 as amount, currency, test, status, settled_why as why, made_at as "madeAt"`
/** PLANS_CHARGING: "test" writes what stores would owe, "yes" what they do owe. Off otherwise. */
const charging = () => { const x = process.env.PLANS_CHARGING; return x === "yes" || x === "test" ? x : null }

/** What a store may use and pays for. The figures are the platform owner's and stand in the database only. Whether a person may ask is checked before. */
@Injectable()
export class Plans implements OnModuleInit {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Events) private readonly events: Events, @Inject(Rounds) private readonly rounds: Rounds, @Inject(Registry) private readonly registry: Registry) {}
  onModuleInit() { this.rounds.every("plans", () => 600, async () => { await this.tell(); await this.charge() }) }

  /** What the platform takes from a sale in this store at a moment, now when none is named. Null: no plan, so nothing was agreed and nobody can pay there. */
  async feeFor(store: StoreId, at?: Date, tx?: Tx): Promise<Fee | null> {
    const held = await this.everyone(tx, (t) => this.at(t, store, at))
    return held ? { percent: held.percent, fixed: held.fixed, currency: held.currency } : null
  }
  /** How many of something the store may have. Null: no limit, which also holds for a store without a plan, such as ours. */
  async limitOf(store: StoreId, what: keyof Limits, tx?: Tx): Promise<number | null> { return (await this.everyone(tx, (t) => this.at(t, store)))?.limits[what] ?? null }

  /** What a business in this country may choose by itself, with what it costs there. One that can't be said in the country's money isn't offered. */
  async offered(kind: Store["kind"], country: string): Promise<Plan[]> {
    const rates = await this.rates()
    return (await this.all()).flatMap((p) => { const here = p.offered && fits(p.terms, kind) ? localOf(p.terms, country, rates) : null; return here ? [{ ...p, terms: here.terms }] : [] })
  }
  /** The newest rate for each pair of currencies. */
  rates(tx?: Tx): Promise<Rate[]> { return this.everyone(tx, (t) => t.query<Rate>(`select distinct on (base, currency) base, currency, rate::float8 as rate, said_by as by, said_at as at from plans.rates order by base, currency, id desc`)) }
  /** The platform only: the rates there are, and those that a plan still needs. */
  async ratesWanted() {
    const rates = await this.rates(), needed = wanted((await this.all()).filter((p) => p.terms.price).map((p) => p.terms.currency))
    return { rates, missing: needed.filter((w) => !rates.some((r) => r.base === w.base && r.currency === w.currency)) }
  }
  /** The platform only. It counts for every month that is charged from now on, and for what businesses see at once. */
  setRate(x: { base: string; currency: string; rate: number; by: string }): Promise<Rate[]> {
    return this.db.as("plans", async (tx) => { await tx.query("insert into plans.rates (base, currency, rate, said_by) values ($1, $2, $3, $4)", [x.base, x.currency, x.rate, x.by]); return this.rates(tx) })
  }
  /** The platform only: every plan with its newest terms. */
  all(): Promise<Plan[]> { return this.db.as("plans", async (tx) => (await tx.query<Plan & { termsId?: string }>(`${PLANS} order by p.sort, p.made_at, p.id`)).map(({ termsId: _, ...p }) => p)) }

  /** The platform only. A new plan isn't offered until somebody says so. */
  async make(x: { name: string; words: string; terms: PlanTerms; by: string }): Promise<Plan> {
    const id = newId("pln")
    return this.db.as("plans", async (tx) => {
      await tx.query("insert into plans.plans (id, name, words) values ($1, $2, $3)", [id, x.name, x.words])
      await this.write(tx, id, x.terms, x.by)
      return this.plan(tx, id)
    })
  }
  /** The platform only. New terms count for whoever chooses the plan from now on. Stores that have it keep what they agreed to. */
  change(id: string, x: { name?: string; words?: string; offered?: boolean; sort?: number; terms?: PlanTerms; by: string }): Promise<Plan> {
    return this.db.as("plans", async (tx) => {
      if (!(await tx.query("update plans.plans set name = coalesce($2, name), words = coalesce($3, words), offered = coalesce($4, offered), sort = coalesce($5, sort) where id = $1 returning id", [id, x.name ?? null, x.words ?? null, x.offered ?? null, x.sort ?? null])).length) refuse("There is no such plan.", 404)
      if (x.terms) await this.write(tx, id, x.terms, x.by)
      return this.plan(tx, id)
    })
  }

  /** For the business's own page and the platform's. */
  /** Only what the plan allows, for the dashboard's own check before one more person or domain is added. */
  async limitsOf(business: BusinessId, store: StoreId): Promise<{ name: string; limits: PlanTerms["limits"] } | null> {
    await this.storeOf(business, store)
    const now = await this.db.within({ business }, "plans", (tx) => this.at(tx, store))
    return now ? { name: now.name, limits: now.limits } : null
  }
  async of(business: BusinessId, store: StoreId) {
    const { kind } = await this.storeOf(business, store), { country } = (await this.registry.business(business))!, offered = await this.offered(kind, country), rates = await this.rates()
    // Once somebody holds a plan, its price in their money can always be said: rates are never taken away.
    const here = (h?: Held) => h && { ...h, ...localOf(h, country, rates)?.terms }
    return this.db.within({ business }, "plans", async (tx) => ({
      now: withIntro(here(await this.at(tx, store))), next: withIntro(here(await this.waiting(tx, store))), offered, trialUsed: await this.trialUsed(tx, business),
      charges: await tx.query<Charge>(`select ${CHARGE} from plans.charges where store = $1 order by first_day desc, made_at desc limit 60`, [store]),
    }))
  }

  /**
   * Chooses a plan. When this month is already charged, the change counts from the next one; otherwise at once.
   * A business has the free days and the lower first price once. `given`: the platform gives one that isn't offered. `tx`: an area's open transaction.
   */
  async choose(business: BusinessId, store: StoreId, x: { plan: string; given?: boolean; by: string }, tx?: Tx): Promise<{ countsFrom: Date; paysFrom: string }> {
    const { kind } = await this.storeOf(business, store, tx), { country } = (await this.registry.business(business, tx))!
    const work = async (t: Tx) => {
      await this.turn(t, store)
      const [plan] = await t.query<Plan & { termsId: string }>(`${PLANS} where p.id = $1`, [x.plan])
      if (!plan || !(plan.offered || x.given)) return refuse("This plan isn't offered.", 409)
      if (!fits(plan.terms, kind)) refuse("This plan isn't for a marketplace.", 409)
      if (!localOf(plan.terms, country, await this.rates(t))) refuse("This plan has no price in your country's money yet. Choose another, or ask the platform.", 409)
      const now = await this.at(t, store), today = dayOf(new Date())
      await t.query("update plans.held set taken_back_at = now() where store = $1 and taken_back_at is null and counts_from > now()", [store])
      if (now?.terms === plan.termsId) return { countsFrom: now.countsFrom, paysFrom: now.paysFrom }
      const [charged] = await t.query<{ until: string }>("select until::text from plans.charges where store = $1 and first_day <= $2::date and until > $2::date and test = $3 order by until desc limit 1", [store, today, charging() === "test"])
      // Two stores of one business, opened in the same moment, would both be tried for nothing.
      await t.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`plans trial ${business}`])
      const trying = now && now.trial && now.paysFrom > today, fresh = !charged && !trying && plan.terms.price > 0 && (plan.terms.trialDays > 0 || plan.terms.introMonths > 0) && !(await this.trialUsed(t, business))
      const countsFrom = charged ? new Date(charged.until) : new Date(), paysFrom = charged ? charged.until : trying ? now.paysFrom : fresh ? plusDays(today, plan.terms.trialDays) : today
      // Whoever changes the plan in the cheap months keeps the ones that are left, at the new plan's lower price.
      const left = now?.intro ? now.intro - (monthAround(now.paysFrom, paysFrom)?.nth ?? 0) : 0, intro = fresh || trying ? plan.terms.introMonths : Math.min(Math.max(left, 0), plan.terms.introMonths)
      await t.query("insert into plans.held (business, store, terms, counts_from, pays_from, trial, intro_months, chosen_by, told_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [business, store, plan.termsId, countsFrom, paysFrom, Boolean(trying || fresh), intro, x.by, charged ? null : countsFrom])
      if (!charged) await this.events.say(t, planChanged, { store, business })
      return { countsFrom, paysFrom }
    }
    return tx ? this.db.inside(tx, "plans", work) : this.db.within({ business }, "plans", work)
  }

  /** The platform only: a charge was paid, or is let go. `why`: the payment's number, or the reason. */
  settle(business: BusinessId, id: string, x: { how: "paid" | "waived"; why: string; by: string }): Promise<Charge> {
    return this.db.within({ business }, "plans", async (tx) => {
      const [now] = await tx.query<Charge>(`update plans.charges set status = $3, settled_why = $4, settled_by = $5, settled_at = now() where id = $1 and business = $2 and status = 'open' returning ${CHARGE}`, [id, business, x.how, x.why, x.by])
      if (now) { await this.events.say(tx, chargeSettled, { id, store: now.store, business, amount: now.amount, currency: now.currency, how: x.how, test: now.test }); return now }
      const [had] = await tx.query<Charge>(`select ${CHARGE} from plans.charges where id = $1 and business = $2`, [id, business])
      return !had ? refuse("There is no such charge.", 404) : had.status === x.how && had.why === x.why ? had : refuse(`This charge is ${had.status}.`, 409)
    })
  }

  /** Says of each change that waited that it counts now. */
  private tell() {
    return this.db.as("plans", async (tx) => {
      for (const h of await tx.query<{ store: StoreId; business: BusinessId }>("update plans.held set told_at = now() where told_at is null and taken_back_at is null and counts_from <= now() returning store, business")) await this.events.say(tx, planChanged, h)
    })
  }
  /** Writes what each store owes for the month that runs. A store that isn't open to customers owes nothing. Never for months gone by. */
  private async charge() {
    const mode = charging(), today = dayOf(new Date())
    if (!mode) return
    const due = await this.db.as("plans", (tx) => tx.query<{ store: StoreId; business: BusinessId }>(`select h.store, h.business from (select distinct on (store) * from plans.held where taken_back_at is null and counts_from <= now() order by store, counts_from desc, id desc) h
      join plans.terms t on t.id = h.terms where t.price > 0 and h.pays_from <= $1::date and not exists (select 1 from plans.charges c where c.store = h.store and c.test = $2 and c.first_day <= $1::date and c.until > $1::date)`, [today, mode === "test"]))
    for (const { store, business } of due) {
      const is = await this.registry.store(store), whose = await this.registry.business(business)
      if (!is || !["open", "paused"].includes(is.status) || whose?.status !== "active") continue
      await this.db.within({ business }, "plans", async (tx) => {
        await this.turn(tx, store)
        const held = await this.at(tx, store), month = held && monthAround(held.paysFrom, today)
        if (!held || !month) return
        const here = localOf(held, whose.country, await this.rates(tx))
        // Nobody is charged in money that may not be asked for there.
        if (!here) return void console.error(JSON.stringify({ event: "plan_without_price", store, currency: held.currency, country: whose.country }))
        const { nth, ...days } = month, amount = nth < held.intro ? here.terms.introPrice : here.terms.price, currency = here.terms.currency
        if (!amount) return
        const id = newId("chg"), [made] = await tx.query(`insert into plans.charges (id, business, store, terms, first_day, until, amount, currency, test, rate) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (store, first_day, test) do nothing returning id`, [id, business, store, held.terms, days.firstDay, days.until, amount, currency, mode === "test", here.rate])
        if (made) await this.events.say(tx, chargeMade, { id, store, business, amount, currency, ...days, test: mode === "test" })
      })
    }
  }

  private everyone<T>(tx: Tx | undefined, work: (tx: Tx) => Promise<T>) { return tx ? this.db.inside(tx, "plans", work) : this.db.as("plans", work) }
  private turn(tx: Tx, store: StoreId) { return tx.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [`plans ${store}`]) }
  private async at(tx: Tx, store: StoreId, at?: Date) { return (await tx.query<Held>(`${HELD} where h.store = $1 and h.taken_back_at is null and h.counts_from <= coalesce($2::timestamptz, now()) order by h.counts_from desc, h.id desc limit 1`, [store, at ?? null]))[0] }
  private async waiting(tx: Tx, store: StoreId) { return (await tx.query<Held>(`${HELD} where h.store = $1 and h.taken_back_at is null and h.counts_from > now() order by h.counts_from limit 1`, [store]))[0] }
  private async trialUsed(tx: Tx, business: BusinessId) { return (await tx.query("select 1 from plans.held where business = $1 and trial and taken_back_at is null limit 1", [business])).length > 0 }
  private async plan(tx: Tx, id: string) { const [{ termsId: _, ...p }] = await tx.query<Plan & { termsId?: string }>(`${PLANS} where p.id = $1`, [id]) as [Plan & { termsId?: string }]; return p }
  private write(tx: Tx, plan: string, t: PlanTerms, by: string) {
    return tx.query("insert into plans.terms (plan, currency, price, percent, fixed, trial_days, intro_months, intro_price, marketplace, limits, made_by) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)", [plan, t.currency, t.price, t.percent, t.fixed, t.trialDays, t.introMonths, t.introPrice, t.marketplace, JSON.stringify(t.limits), by])
  }
  private async storeOf(business: BusinessId, id: StoreId, tx?: Tx) { const s = await this.registry.store(id, tx); return s?.business === business ? s : refuse("This business has no such store.", 404) }
}
/** The day from which the full price counts, for people. Null: it always does. */
const withIntro = (h?: Held) => (h ? { ...h, introUntil: h.intro ? plusMonths(h.paysFrom, h.intro) : null } : null)
const fits = (t: PlanTerms, kind: Store["kind"]) => kind === "single" || t.marketplace
