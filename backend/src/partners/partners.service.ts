import { randomInt } from "node:crypto"
import { Inject, Injectable } from "@nestjs/common"
import { z } from "zod"
import { Database, decimalsOf, historyOf, type Person, refuse, type Tx } from "../platform/index.js"
import { Registry } from "../registry/index.js"
import { type OrderFacts, Sales } from "../sales/index.js"

type Row = { code: string; name: string; email: string | null; until: string | null; note: string | null; createdAt: Date }
type Boxes = { [K in "name" | "email" | "until" | "note"]?: string | null | undefined }
/** What became of an order that a code brought. Only a paid one can count for a reward. "look": partly paid back, or something a person must judge. The same rules as in the dashboard's src/orders.ts. */
export type Fate = "own" | "lost" | "look" | "paid" | "waiting"

const COLUMNS = `code, name, email, until::text, note, created_at as "createdAt"`, CODE = /^[A-Z0-9]{4,8}$/, DAY = 86_400_000
const LENGTH = 8, LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789" // without I, O, 0 and 1, which people mix up
const newCode = () => Array.from({ length: LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join("")
const history = historyOf("partners")
export const note = (tx: Tx, shop: string, person: Person, words: string) => history.note(tx, shop, person, "referrals", words)
export const NONE = "This shop has no partner with this code."

/** What staff typed, or why not. A box that didn't come stays as it was. An empty one is empty. */
function read(x: Boxes): Boxes {
  const { name, email, until, note } = Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined).map(([k, v]) => [k, v?.trim() || null])) as Boxes
  if (name === null || (name && name.length > 120)) refuse("The partner needs a name, of 120 letters at most")
  if (email && !z.email().max(254).safeParse(email).success) refuse("This is not an email address")
  if (until && !z.iso.date().safeParse(until).success) refuse("The last day has to be a day")
  if (note && note.length > 1000) refuse("The note is too long: 1,000 letters at most")
  return { name, email, until, note }
}
export function fateOf(o: Pick<OrderFacts, "cancelled" | "status" | "payment" | "refunded">, own: boolean): Fate {
  return own ? "own" : o.cancelled || ["refunded", "canceled"].includes(o.payment!) ? "lost"
    : o.refunded > 0 || o.status === "requires_action" || ["partially_refunded", "requires_action"].includes(o.payment!) ? "look" : o.payment === "captured" ? "paid" : "waiting"
}

/** Each shop's partners and their codes, and the orders that each code brought. */
@Injectable()
export class Partners {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Registry) private readonly registry: Registry, @Inject(Sales) private readonly sales: Sales) {}
  private readonly in = <T>(shop: string, work: (tx: Tx) => Promise<T>) => this.registry.inShop(shop, "partners", work)

  async list(shop: string) { return { partners: await this.in(shop, (tx) => tx.query<Row>(`select ${COLUMNS} from partners.partners where shop = $1 order by name, id`, [shop])) } }

  make(shop: string, person: Person, { code: typed, ...given }: Boxes & { code?: string | null | undefined }) {
    const code = typed?.trim().toUpperCase() || newCode(), x = read({ name: null, ...given })
    if (!CODE.test(code)) refuse("4 to 8 letters and digits, without spaces")
    return this.in(shop, async (tx) => {
      const [made] = await tx.query("insert into partners.partners (shop, code, name, email, until, note) values ($1, $2, $3, $4, $5, $6) on conflict (shop, code) do nothing returning id", [shop, code, x.name, x.email, x.until, x.note])
      if (!made) refuse("Another partner of this shop has this code. Choose another, or leave it empty.", 409)
      await note(tx, shop, person, `Made the referral code ${code}`)
      return { done: true, code }
    })
  }

  change(shop: string, person: Person, code: string, given: Boxes) {
    const x = read(given)
    return this.in(shop, async (tx) => {
      const [was] = await tx.query<Row>(`select ${COLUMNS} from partners.partners where shop = $1 and code = $2 for update`, [shop, code])
      if (!was) return refuse(NONE, 404)
      const now = { ...was, ...Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) }
      await tx.query("update partners.partners set name = $3, email = $4, until = $5, note = $6, updated_at = now() where shop = $1 and code = $2", [shop, code, now.name, now.email, now.until, now.note])
      await note(tx, shop, person, now.until === was.until ? `Changed the partner with the referral code ${code}` : now.until ? `Set ${now.until} as the last day of the referral code ${code}` : `Took the last day off the referral code ${code}`)
      return { done: true }
    })
  }

  /** Not once something was decided about their orders: who was paid for what has to stay readable. */
  remove(shop: string, person: Person, code: string) {
    return this.in(shop, async (tx) => {
      const [p] = await tx.query<{ id: number }>("select id from partners.partners where shop = $1 and code = $2 for update", [shop, code])
      if (p && (await tx.query("select 1 from partners.lines where partner = $1 limit 1", [p.id])).length) refuse("Something was decided already about what this partner earned, so they stay on the list. Choose a last day to stop them.", 409)
      if (!(await tx.query("delete from partners.partners where shop = $1 and code = $2 returning id", [shop, code])).length) refuse(NONE, 404)
      await note(tx, shop, person, `Deleted the referral code ${code}`)
      return { done: true }
    })
  }

  /**
   * The orders since a moment that came by a link of each partner. A code counts from the day it was made until its last
   * day, so that nobody inherits the orders of somebody who had the same code before. Whatever is on no partner's
   * list is only counted (`unknown`). Goods: after discounts, without tax and delivery, as people write amounts.
   * `known`: how many orders of this time we have heard of at all. `ordersUntil`: all orders placed before then are surely here, null when nobody can tell.
   */
  async report({ shop, channel, unmarked, from }: { shop: string; channel: string; unmarked: boolean; from: string }) {
    await this.registry.sameBusiness(shop, channel)
    // Asked first: an order that comes in between is then in the report and not promised.
    const until = await this.sales.completeUntil(), { partners } = await this.list(shop), byCode = new Map(partners.map((p) => [p.code, p]))
    const all = (await this.sales.ordersIn(channel, new Date(from), new Date(Date.now() + DAY))).filter((o) => (o.shop === null ? unmarked : o.shop === shop))
    const coded = all.filter((o) => o.referral), found = coded.flatMap((o) => {
      const p = byCode.get(o.referral!.code)
      return p && Date.parse(o.placedAt) >= p.createdAt.getTime() && !(p.until && o.placedAt.slice(0, 10) > p.until) ? [{ o, p }] : []
    }).reverse()
    const own = await this.sales.madeWith(found.flatMap(({ o, p }) => (p.email ? [{ order: o.id, email: p.email }] : [])))
    return { ordersUntil: until?.toISOString() ?? null, known: all.length, unknown: coded.length - found.length, orders: found.map(({ o, p }) => ({ id: o.id, number: o.number, at: o.placedAt, code: p.code, status: o.status ?? "", payment: o.payment ?? "", fate: fateOf(o, own.has(o.id)), currency: o.currency.toLowerCase(), goods: Number(`${o.goods}e-${decimalsOf(o.currency)}`) })) }
  }

  // The dashboard takes the lines of every shop at once.
  history() { return this.db.as("partners", history.waiting) }
  taken(ids: string[]) { return this.db.as("partners", (tx) => history.taken(tx, ids)) }
}
