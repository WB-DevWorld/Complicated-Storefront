import { randomUUID } from "node:crypto"
import { Inject, Injectable } from "@nestjs/common"
import { Ledger } from "../ledger/index.js"
import { Database, newId, refuse } from "../platform/index.js"
import { Accounts, feesOf } from "./accounts.js"
import { REFERENCE } from "./see.js"
import { amountsOf, shares } from "./split.js"
import { byPlace, type Carrying, type Goods, NeedsPerson, Whose } from "./whose.js"

/** `total`: what Paystack will charge, in whole minor units. The basket is as Medusa has it, not as the browser says. */
export type Ask = { session: string; channel: string; shop: string | null; currency: string; total: number; test: boolean; lines: Goods[]; deliveries: Carrying[] }
/** `shares`: what goes to each account but the platform's own, which keeps the rest. `bearer`: whose share Paystack takes its fee from, or null for the platform's. */
export type Quote = { reference: string; shares: { account: string; share: number }[]; bearer: string | null }

/** How a payment is divided between the sellers of a basket. Medusa asks when a payment begins in a marketplace, and begins none without this answer. */
@Injectable()
export class Quotes {
  constructor(@Inject(Database) private readonly db: Database, @Inject(Whose) private readonly whose: Whose, @Inject(Ledger) private readonly ledger: Ledger, @Inject(Accounts) private readonly accounts: Accounts) {}

  async ask(x: Ask): Promise<Quote> {
    const store = await this.whose.store(x.channel, x.shop) ?? refuse("This sales channel is no store of the platform", 404)
    try {
      const all = byPlace(shares(await this.whose.leaves(store, x.lines, x.deliveries), x.total, x.currency)), places = [...all.keys()], facts = await this.whose.facts(places, new Date().toISOString().slice(0, 10)), going = await this.accounts.of(store.id, places, x)
      if (going.store === undefined) refuse("This store can't take payments yet", 409)
      for (const f of facts.values()) {
        if (!f.sells) refuse(`${f.name} doesn't sell at the moment`, 409)
        if (!going.places.has(f.id)) refuse(`Goods of ${f.name} can't be paid for yet`, 409)
      }
      const fees = feesOf(going.fee, places.map((p) => amountsOf(all.get(p)!).total), x.currency)
      const division = await this.ledger.divide({ store: store.id, business: store.business, currency: x.currency, test: x.test, account: going.store!,
        parts: places.map((place, i) => { const { goods, delivery, tax } = amountsOf(all.get(place)!), { business, terms } = facts.get(place)!; return { part: newId("prt"), place, business, goods, delivery, tax, terms, fee: fees[i]!, account: going.places.get(place)! } }) })
      // One seller may have places' money in one account. Paystack wants each account once, and none that gets nothing.
      const sums = new Map<string, number>()
      for (const { account, share } of [division, ...division.parts]) if (account && share) sums.set(account, (sums.get(account) ?? 0) + share)
      // A new one each time: Paystack takes a reference once, and a basket may change while an older page is still open.
      const id = randomUUID()
      await this.db.within({ business: store.business }, "parts", (tx) => tx.query("insert into parts.quotes (id, session, business, store, currency, total, test, division) values ($1, $2, $3, $4, $5, $6, $7, $8)", [id, x.session, store.business, store.id, x.currency, x.total, x.test, JSON.stringify(division)]))
      return { reference: `${REFERENCE}${id}`, shares: [...sums].map(([account, share]) => ({ account, share })), bearer: division.bearer }
    } catch (error) {
      if (error instanceof NeedsPerson) refuse(error.message, 409)
      throw error
    }
  }
}
