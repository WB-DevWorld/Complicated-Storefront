import { APIError, type Endpoint } from "payload"
import { refuse } from "./access"
import { Away, askBackend, told } from "./backend"
import { atOf, businessesOn, type Now, personNow } from "./businesses"
import { PRIVATE } from "./orders"
import { NotReached } from "./part"
import { sent } from "./together"

/**
 * What each seller earned, payouts and corrections (docs/architecture/SELLER-LEDGER.md), for a store's people and for
 * those who sell in it. The back end keeps the money and decides who may see and do what; this server only says who
 * asks. Off until BACKEND_PARTS names both `registry` and `ledger`.
 */
export const moneyOn = () => businessesOn() && (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("ledger")

/** Amounts are whole minor units. `free`: what a payout may take now. */
export type Balance = { place: string; currency: string; balance: number; free: number; onItsWay: number }
export type Balances = { test: boolean; name: string; /** Null for a seller, who isn't shown it. */ store: { currency: string; balance: number }[] | null; /** What it owes for its plan, below nothing. */ plan: { currency: string; balance: number }[] | null; sellers: Balance[]; names: Record<string, string>; may: ("payouts.propose" | "payouts.approve" | "ledger.correct")[] }
/** Who proposed and decided is there only for the store's people, by AccessLobby's number. */
export type Payout = { id: string; place: string; currency: string; amount: number; state: "proposed" | "approved" | "paid" | "refused" | "failed"; proposedAt: string; approvedAt: string | null; endedAt: string | null; reference: string | null; why: string | null; proposedBy?: string; approvedBy?: string | null }
export type Correction = { id: string; place: string; currency: string; amount: number; why: string; state: "proposed" | "approved" | "refused"; proposedAt: string; decidedAt: string | null; proposedBy?: string }
export type Line = { id: string; what: string; currency: string; amount: number; order: string | null; /** What the customer calls the order. */ number: number | null; note: string | null; at: string }
export type Compared = { looks: { day: string; test: boolean; endedAt: string | null; compared: number | null; differ: number | null; others: number | null }[]
  differences: { id: string; kind: string; reference: string; test: boolean; account: string | null; currency: string | null; ours: number | null; theirs: number | null; since: string; explanation: string | null }[] }

/** How a store's money is handled (backend/src/ledger/shares.ts). `feeAtMost` in hundredths of a percent. */
export type Rules = { way: "divided" | "later"; freeWhen: "closed" | "delivered" | "paid"; feeBearer: "store" | "sellers" | "platform"; feeAtMost: number; recover: boolean; refundFrom: "main" | "accounts"; commissionBack: boolean; leastPayout: number }

async function ask<T>(what: string, body: object, { who }: Now): Promise<T> {
  try { return await askBackend<T>(`ledger/${what}`, body, undefined, who) } catch (error) {
    if (!(error instanceof Away)) throw error
    if (error.words) throw new APIError(error.words, error.status, undefined, true)
    console.error(JSON.stringify({ event: "ledger_away", reason: told(error) }))
    throw new NotReached("The money can't be reached right now. Try again in a few minutes, and look first whether your last change is there.")
  }
}
export const balancesAt = (person: Now, at: object) => ask<Balances>("balances", { at }, person)
export const payoutsAt = async (person: Now, at: object) => (await ask<{ payouts: Payout[] }>("payouts", { at }, person)).payouts
export const correctionsIn = async (person: Now, store: string) => (await ask<{ corrections: Correction[] }>("corrections", { store }, person)).corrections
export const statementOf = (person: Now, at: object, before?: string) => ask<{ more: boolean; lines: Line[] }>("statement", { at, ...(before ? { before } : {}) }, person)
export const rulesIn = (person: Now, store: string) => ask<{ rules: Rules; may: boolean }>("rules", { store }, person)
export const comparedFor = (person: Now) => ask<Compared>("compared", {}, person)

const decimals = (currency: string) => new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!
/** An amount as people write it, such as 12.50, in minor units. Counted in digits, so that nothing is rounded. */
export function minorOf(words: unknown, currency: unknown) {
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) return refuse("Choose a currency", 400)
  const [, whole, part = ""] = /^(\d{1,10})(?:[.,](\d{1,3}))?$/.exec(typeof words === "string" ? words.trim() : "") ?? [], most = decimals(currency)
  const minor = whole === undefined || part.length > most ? 0 : Number(whole + part.padEnd(most, "0"))
  return minor || refuse(`Write an amount above nothing, such as ${most ? `12.${"5".padEnd(most, "0")}` : "12"}`, 400)
}

/** All that the pages about money can press. */
export const moneyEndpoint: Endpoint = { path: "/money/:what", method: "post", handler: async (req) => {
  const x = await sent(req), what = req.routeParams?.what, { state, person } = await personNow(req.headers)
  if (!moneyOn()) refuse("There is nothing here.", 404)
  if (state === "unavailable") refuse("We can't check your sign-in right now. Please try again in a minute.", 503)
  if (!person) return refuse("Sign in first", 401)
  const go = async (to: string, body: object) => { await ask(to, body, person); return Response.json({ done: true }, { headers: PRIVATE }) }
  if (what === "explain") return go("compared/explain", { id: x.id, words: x.why })
  const store = (atOf(x.store) as { store?: string } | null)?.store ?? refuse("There is no such page, or it isn't yours", 404), { id } = x
  if (what === "rules") return go("rules/set", { store, rules: x.rules, was: x.was })
  if (what === "propose") return go("payouts/propose", { store, id, place: x.seller, currency: x.currency })
  if (what === "approve") return go("payouts/approve", { store, id })
  if (what === "paid") return go("payouts/paid", { store, id, reference: x.reference })
  if (what === "stop") return go("payouts/stop", { store, id, why: x.why })
  if (what === "correct") return go("corrections/ask", { store, id, place: x.seller, currency: x.currency, amount: minorOf(x.amount, x.currency) * (x.way === "less" ? -1 : 1), why: x.why })
  if (what === "decide") return go("corrections/decide", { store, id, yes: x.yes === true })
  return refuse("Nothing we can do came with this", 404)
} }
