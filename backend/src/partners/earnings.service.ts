import { Inject, Injectable } from "@nestjs/common"
import { historyOf, type Person, refuse, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { type OrderFacts, Sales } from "../sales/index.js"
import { type Decided, type Earned, earningOf, OPEN, type State, type Terms } from "./earnings.js"
import { NONE } from "./partners.service.js"

type Partner = { id: number; code: string; email: string | null; until: string | null; createdAt: Date }
type Line = Decided & { id: string; partner: number; order: string; currency: string; handed: boolean }
type Kept = { terms: Map<number, (Terms & { by: string; at: Date })[]>; lines: Map<number, Line[]> }
export type Where = { shop: string; channel: string; /** Orders that say no shop count too. */ unmarked: boolean }
/** One decision, with the figures that the person saw. */
export type Item = { order: string; state: State; step: number; base: number; rate: number; amount: number; do: "approve" | "leave" }

const CHANGED = "Something changed since you opened this page. Look at the figures again."
const PARTNER = `id, code, email, until::text, created_at as "createdAt"`
const history = historyOf("partners"), note = (tx: Tx, shop: string, person: Person, words: string) => history.note(tx, shop, person, "referrals", words)
const orders = (n: number) => (n === 1 ? "1 order" : `${n} orders`)
const grouped = <T extends { partner: number }>(rows: T[]) => Map.groupBy(rows, (r) => r.partner)
/** What can be handed on now, for each currency. `upTo`: the last line in it, so that nobody hands on one they haven't seen. */
const payable = (lines: Line[]) => [...Map.groupBy(lines.filter((l) => !l.handed && l.decision !== "left"), (l) => l.currency)].map(([currency, all]) => ({ currency, amount: all.reduce((a, l) => a + l.amount, 0), lines: all.length, upTo: all.at(-1)!.id })).sort((a, b) => a.currency.localeCompare(b.currency))

/** What partners earn by their terms, the decisions of staff about it, and what they handed on to ERPNext. Nothing is paid here. */
@Injectable()
export class Earnings {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(Sales) private readonly sales: Sales) {}
  private readonly in = <T>(shop: string, work: (tx: Tx) => Promise<T>) => this.registry.inShop(shop, "partners", work)

  /** Whoever changes something about a partner's money waits here for the one before. */
  private async hold(tx: Tx, shop: string, code: string) {
    const [p] = await tx.query<Partner>(`select ${PARTNER} from partners.partners where shop = $1 and code = $2 for update`, [shop, code])
    return p ?? refuse(NONE, 404)
  }

  private async kept(tx: Tx, partners: Partner[]): Promise<Kept> {
    const ids = [partners.map((p) => p.id)]
    return {
      terms: grouped(await tx.query<Terms & { partner: number; by: string; at: Date }>("select partner, from_day::text as from, rate, waiting_days as \"waitingDays\", who as by, at from partners.terms where partner = any($1) order by id", ids)),
      lines: grouped(await tx.query<Line>("select l.id::text, l.partner, l.order_id as order, l.currency, l.step, l.decision, l.base::float8, l.rate, l.amount::float8, h.line is not null as handed from partners.lines l left join partners.handed_lines h on h.line = l.id where l.partner = any($1) order by l.id", ids)),
    }
  }

  /** The orders of these partners, and what each earns. An order that was decided about stays in, also after the partner's last day was moved. */
  private async worked({ shop, channel, unmarked }: Where, partners: Partner[], { terms, lines }: Kept) {
    // Asked first: an order that comes in between is then in the list and not promised.
    const until = await this.sales.completeUntil(), now = new Date(), byCode = new Map(partners.map((p) => [p.code, p]))
    const facts = partners.length ? await this.sales.referredIn(channel, partners.map((p) => p.code), new Date(Math.min(...partners.map((p) => p.createdAt.getTime())))) : []
    const found = facts.flatMap((o) => {
      const p = byCode.get(o.referral!.code)!, of = (lines.get(p.id) ?? []).filter((l) => l.order === o.id), counts = Date.parse(o.placedAt) >= p.createdAt.getTime() && !(p.until && o.placedAt.slice(0, 10) > p.until)
      return (o.shop === null ? unmarked : o.shop === shop) && (of.length || counts) ? [{ o, p, with: { terms: terms.get(p.id) ?? [], lines: of, until, now } }] : []
    })
    // Medusa is asked whose they are only for orders that somebody could decide about for the first time.
    const mail = found.filter((x) => x.p.email && ["ready", "look"].includes(earningOf(x.o, { ...x.with, own: false }).state)), own = await this.sales.madeWith(mail.map((x) => ({ order: x.o.id, email: x.p.email! })))
    return { until, now, own, found: found.map((x) => ({ ...x, earned: earningOf(x.o, { ...x.with, own: own.has(x.o.id) }) })) }
  }

  /** For staff: of one partner every order and what became of it, or of all partners only how much there is to do. */
  async report({ code, ...where }: Where & { code?: string | undefined }) {
    await this.registry.sameBusiness(where.shop, where.channel)
    const { partners, kept, handed } = await this.in(where.shop, async (tx) => {
      const partners = await tx.query<Partner>(`select ${PARTNER} from partners.partners where shop = $1 and ($2::text is null or code = $2) order by name, id`, [where.shop, code ?? null])
      if (code && !partners.length) refuse(NONE, 404)
      const handed = code ? await tx.query<{ currency: string; amount: number; reference: string; by: string; at: Date }>("select currency, amount::float8, reference, who as by, at from partners.handed where partner = $1 order by id desc", [partners[0]!.id]) : []
      return { partners, kept: await this.kept(tx, partners), handed }
    })
    const { until, found } = await this.worked(where, partners, kept)
    const of = partners.map((p) => {
      const mine = found.filter((x) => x.p === p), many = (...states: State[]) => mine.filter((x) => states.includes(x.earned.state)).length
      return { code: p.code, terms: (kept.terms.get(p.id) ?? []).toReversed(), ready: many("ready", "change"), judge: many("look", "own"), waiting: many("unpaid", "early", "unsure"), pay: payable(kept.lines.get(p.id) ?? []),
        ...(code ? { handed, orders: mine.reverse().map(({ o, earned }) => ({ order: o.id, number: o.number, at: o.placedAt, currency: o.currency, ...earned })) } : {}) }
    })
    return { ordersUntil: until?.toISOString() ?? null, partners: of }
  }

  /** New terms, beside the old ones. They never reach back to an order that was decided about. */
  setTerms(shop: string, person: Person, code: string, { from, rate, waitingDays }: Terms) {
    return this.in(shop, async (tx) => {
      const p = await this.hold(tx, shop, code), [last] = await tx.query<Terms>("select from_day::text as from, rate, waiting_days as \"waitingDays\" from partners.terms where partner = $1 order by id desc limit 1", [p.id])
      if (last && last.from === from && last.rate === rate && last.waitingDays === waitingDays) return { done: true }
      if ((await tx.query("select 1 from partners.lines where partner = $1 and (placed_at at time zone 'UTC')::date >= $2 limit 1", [p.id, from])).length) refuse("An order from that day or later was decided about already. Choose a later day.", 409)
      await tx.query("insert into partners.terms (shop, partner, from_day, rate, waiting_days, staff, who) values ($1, $2, $3, $4, $5, $6, $7)", [shop, p.id, from, rate, waitingDays, person.id, person.name])
      await note(tx, shop, person, `Set ${rate / 100}% after ${waitingDays === 1 ? "1 day" : `${waitingDays} days`} for the referral code ${code}, for orders from ${from}`)
      return { done: true }
    })
  }

  /** All of these decisions or none. Each is taken only while it still says what the person saw, and the same again changes nothing. */
  async decide({ code, ...where }: Where & { code: string }, person: Person, items: Item[]) {
    await this.registry.sameBusiness(where.shop, where.channel)
    const [seen, before] = await this.in(where.shop, async (tx) => { const p = (await tx.query<Partner>(`select ${PARTNER} from partners.partners where shop = $1 and code = $2`, [where.shop, code]))[0] ?? refuse(NONE, 404); return [p, await this.kept(tx, [p])] as const })
    // Medusa is asked before anything is held.
    const { found, until, now, own } = await this.worked(where, [seen], before), facts = new Map<string, { o: OrderFacts; earned: Earned }>(found.map((x) => [x.o.id, x]))
    return this.in(where.shop, async (tx) => {
      const p = await this.hold(tx, where.shop, code)
      if (p.id !== seen.id || p.email !== seen.email || p.until !== seen.until) refuse(CHANGED, 409)
      const kept = await this.kept(tx, [p]), lines = kept.lines.get(p.id) ?? [], done = { approve: 0, leave: 0 }
      for (const item of items) {
        const mine = lines.filter((l) => l.order === item.order), had = mine.find((l) => l.step === item.step)
        if (had) {
          if (item.do === "leave" ? had.decision !== "left" : had.decision === "left" || had.base !== item.base || had.rate !== item.rate || had.amount !== item.amount) refuse("Somebody decided otherwise about one of these orders. Look at the figures again.", 409)
          continue
        }
        const f = facts.get(item.order), e = f && earningOf(f.o, { terms: kept.terms.get(p.id) ?? [], lines: mine, until, now, own: own.has(item.order) })
        // The second look also says whether it was known then whose order it is.
        if (!f || !e || e.state !== f.earned.state || e.state !== item.state || !(OPEN as readonly State[]).includes(e.state) || e.step !== item.step || e.base !== item.base || e.rate !== item.rate || e.amount !== item.amount || (item.do === "leave" && e.state === "change")) return refuse(CHANGED, 409)
        const left = item.do === "leave", decision = left ? "left" : e.state === "ready" ? "counts" : e.state
        await tx.query("insert into partners.lines (shop, partner, order_id, number, placed_at, currency, step, decision, base, rate, amount, staff, who) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)",
          [where.shop, p.id, f.o.id, f.o.number, f.o.placedAt, f.o.currency, e.step, decision, left ? 0 : e.base, e.rate, left ? 0 : e.amount, person.id, person.name])
        done[item.do]++
      }
      if (done.approve) await note(tx, where.shop, person, `Approved what ${orders(done.approve)} earned the referral code ${code}`)
      if (done.leave) await note(tx, where.shop, person, `Decided that ${orders(done.leave)} earn${done.leave === 1 ? "s" : ""} the referral code ${code} nothing`)
      return { done: true }
    })
  }

  /** Staff wrote it into ERPNext, which books and pays. The same again with the same number changes nothing. */
  async handOn({ code, ...where }: Where & { code: string }, person: Person, { currency, amount, upTo, reference }: { currency: string; amount: number; upTo: string; reference: string }) {
    const { shop } = where, seen = await this.report({ ...where, code }), back = seen.partners[0]!.orders!.some((o) => o.state === "change" && o.amount < 0 && o.currency === currency)
    return this.in(shop, async (tx) => {
      const p = await this.hold(tx, shop, code), [had] = await tx.query<{ partner: number; currency: string; amount: number }>("select partner, currency, amount::float8 from partners.handed where shop = $1 and reference = $2", [shop, reference])
      if (had) return had.partner === p.id && had.currency === currency && had.amount === amount ? { done: true } : refuse("This number of ERPNext stands beside another payment already.", 409)
      if (back) refuse("Goods of an approved order came back since. Approve what that takes off first.", 409)
      const lines = ((await this.kept(tx, [p])).lines.get(p.id) ?? []).filter((l) => l.currency === currency && BigInt(l.id) <= BigInt(upTo)), [now] = payable(lines)
      if (!now || now.amount !== amount || now.upTo !== upTo || amount <= 0) refuse(CHANGED, 409)
      const [made] = await tx.query<{ id: string }>("insert into partners.handed (shop, partner, currency, amount, reference, staff, who) values ($1, $2, $3, $4, $5, $6, $7) on conflict (shop, reference) do nothing returning id::text", [shop, p.id, currency, amount, reference, person.id, person.name])
      if (!made) return refuse("This number of ERPNext stands beside another payment already.", 409)
      await tx.query("insert into partners.handed_lines (shop, line, handed) select $1, unnest($2::bigint[]), $3", [shop, lines.filter((l) => !l.handed && l.decision !== "left").map((l) => l.id), made.id])
      await note(tx, shop, person, `Handed on to ERPNext what was approved for the referral code ${code}, as ${reference}`)
      return { done: true }
    })
  }
}
