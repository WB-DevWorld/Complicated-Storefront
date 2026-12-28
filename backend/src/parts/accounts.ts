import { Inject, Injectable } from "@nestjs/common"
import { type Fee, Plans } from "../plans/index.js"
import { type PlaceId, refuse, type StoreId, type Tx } from "../platform/index.js"
import { ReceivingAccounts } from "../receiving/index.js"
import { Registry } from "../registry/index.js"
import { slice } from "./split.js"

/** Paystack's code of an account. Null: the platform's own, whose money isn't divided off. */
type Code = string | null
export type Going = { /** Undefined: the store can't take money yet, or has no plan. */ store: Code | undefined; fee: Fee | null; /** A place that can't take money yet is left out. */ places: Map<PlaceId, Code> }

/** `at`: the moment that counts, now when none is named. An account for another currency, or one that was only tried, is none. */
export type Payment = { currency: string; test: boolean; at?: Date }

/** Where a store's and its sellers' money goes, and what the platform takes. Read afresh for each payment, so an account that was stopped a second ago gets nothing. */
@Injectable()
export class Accounts {
  constructor(@Inject(Registry) private readonly registry: Registry, @Inject(ReceivingAccounts) private readonly receiving: ReceivingAccounts, @Inject(Plans) private readonly plans: Plans) {}

  async of(store: StoreId, places: PlaceId[], { currency, test, at }: Payment, tx?: Tx): Promise<Going> {
    const code = async (place: PlaceId): Promise<Code | undefined> => {
      const a = await this.receiving.accountFor(place, at, tx)
      if ("why" in a || a.currency !== currency) return undefined
      // The platform's own account is the one of the key in use, so it is right for tests and for real money.
      return a.code === "main" ? null : a.test === test ? a.code : undefined
    }
    // One after the other: inside a transaction they share a connection.
    const { own } = (await this.registry.store(store, tx))!, to = await code(own), fee = await this.plans.feeFor(store, at, tx), found = new Map<PlaceId, Code>()
    for (const p of places) { const c = p === own ? to : await code(p); if (c !== undefined) found.set(p, c) }
    // Our own companies are paid into the platform's own account, and nothing is taken off.
    return { store: fee ? to : undefined, fee: to === null ? null : fee, places: found }
  }
}

/** The store's fee for each of its parts, in their order. The fixed amount is taken once, so each part bears some of it by its size. */
export function feesOf(fee: Fee | null, totals: number[], currency: string): ({ percent: number; fixed: number } | null)[] {
  if (!fee) return totals.map(() => null)
  if (fee.fixed && fee.currency !== currency) refuse("This store can't take payments in this currency", 409)
  const all = totals.reduce((a, b) => a + b, 0); let before = 0
  return totals.map((t) => { const fixed = slice(fee.fixed, all, before, t); before += t; return { percent: fee.percent, fixed } })
}
