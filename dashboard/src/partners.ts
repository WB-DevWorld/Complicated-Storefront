import type { Endpoint, Payload } from "payload"
import { covers, may, refuse } from "./access"
import { PRIVATE, type Referred, referredOf, Say, type Shop, shopOf, since } from "./orders"
import { keyOf, partOf } from "./part"
import { sent } from "./together"

/**
 * Referral partners, wherever they are kept: in this dashboard's own list (referrers.ts), or with BACKEND_PARTS=partners
 * by the back end, which then also works out what each code brought, from the orders it knows. How it is switched:
 * docs/architecture/REFERRALS.md.
 */
const { elsewhere, ask, change, follow } = partOf("partners", { own: [{ collection: "referrers", from: "referrers", to: "partners", as: "'until', (t.until at time zone 'UTC')::date" }], away: "The referral partners can't be reached right now. Try again in a few minutes, and look first whether your last change is there." })
export { elsewhere as partnersElsewhere, follow as followPartners }
const REPORT = 20_000 // The back end asks Medusa whose orders they are.

export type Partner = { /** Only of a partner in this dashboard's own list. */ id?: number; code: string; name: string; email?: string | null; until?: string | null; note?: string | null; createdAt: string }
/** By name. Whoever calls this has checked that the person may see them. */
export async function partnersOf(payload: Payload, shop: number): Promise<Partner[]> {
  if (await elsewhere(payload)) return (await ask<{ partners: Partner[] }>("list", { shop: await keyOf(payload, shop) })).partners
  return (await payload.find({ collection: "referrers", where: { shop: { equals: shop } }, sort: "name", depth: 0, pagination: false, overrideAccess: true })).docs.map((p) => ({ ...p, code: p.code! }))
}
/** `known`: how many orders of these days the back end has heard of. `ordersUntil`: all placed before then are surely in it, null when nobody can tell. Only when it worked this out. */
export async function broughtBy(payload: Payload, shop: Shop, partners: Partner[], days: number): Promise<Referred & { known?: number; ordersUntil?: string | null }> {
  if (!(await elsewhere(payload))) return referredOf(shop, partners, days)
  const { orders, ...rest } = await ask<Omit<Referred, "all"> & { known: number; ordersUntil: string | null }>("report", { shop: shop.key, channel: shop.channel, unmarked: shop.unmarked || !shop.shared, from: since(days) }, REPORT)
  // Whoever may not see amounts gets none, as in orders.ts.
  return { ...rest, all: true, orders: shop.money ? orders : orders.map((o) => ({ ...o, goods: null })) }
}

// ---- What they earn. Only the back end works that out: this dashboard's own list earns nobody anything ----
/** Seeing the page takes one of these. Approving takes `APPROVES`. */
export const SEES = ["referrals.manage", "referrals.approve"] as const
const APPROVES = ["referrals.approve", "money.see"] as const
export type EarnState = "lost" | "campaign" | "no-terms" | "unpaid" | "early" | "unsure" | "ready" | "look" | "own" | "change" | "approved" | "left"
/** Amounts are whole minor units. Null: not for this person. */
export type Earned = { order: string; number: number | null; at: string; currency: string; state: EarnState; step: number; base: number | null; rate: number; amount: number | null; readyAt: string | null }
export type Pay = { currency: string; amount: number; lines: number; upTo: string }
export type Earnings = { code: string; terms: { from: string; rate: number; waitingDays: number; by: string; at: string }[]; ready: number; judge: number; waiting: number; pay: Pay[]; /** Only when one partner is asked for. */ orders?: Earned[]; handed?: { currency: string; amount: number; reference: string; by: string; at: string }[] }
/** Not `shop.unmarked`: an order that names no shop would earn a commission in each of two shops with one channel, depending on who looks. */
const where = (shop: Shop) => ({ shop: shop.key, channel: shop.channel, unmarked: !shop.shared })
/** Null while this dashboard keeps the partners itself. */
export async function earningsOf(payload: Payload, shop: Shop, code?: string): Promise<{ ordersUntil: string | null; partners: Earnings[] } | null> {
  if (!(await elsewhere(payload))) return null
  const all = await ask<{ ordersUntil: string | null; partners: Earnings[] }>("earnings", { ...where(shop), code }, REPORT)
  return shop.money ? all : { ...all, partners: all.partners.map((p) => ({ ...p, pay: [], ...(p.orders ? { orders: p.orders.map((o) => ({ ...o, base: null, amount: null })), handed: [] } : {}) })) }
}
export const canApprove = (user: unknown, shop: number) => covers(user, shop, APPROVES)

const words = (x: unknown) => (typeof x === "string" ? x.trim() : "")
/** What the form sent. The back end checks it again. */
function termsIn(body: Record<string, unknown>) {
  const rate = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(words(body.rate)), days = /^\d{1,3}$/.exec(words(body.waitingDays)), from = words(body.from), hundredths = rate ? Number(rate[1]) * 100 + Number((rate[2] ?? "").padEnd(2, "0")) : NaN
  if (!(hundredths <= 10_000)) refuse("Write the percentage in digits, from 0 to 100, such as 5 or 7.5.", 400)
  if (!days || Number(days[0]) > 365) refuse("Write how many days to wait, from 0 to 365.", 400)
  if (!/^\d{4}-\d\d-\d\d$/.test(from)) refuse("Choose the first day.", 400)
  return { rate: hundredths, waitingDays: Number(days[0]), from }
}
/** A decision with the figures that stood on the page. */
const itemOf = (x: unknown) => { const { order, state, step, base, rate, amount, do: what } = Object(x) as Record<string, unknown>; return { order, state, step, base, rate, amount, do: what } }

const BOXES = ["code", "name", "email", "until", "note"] as const, DO = ["make", "change", "remove"], MONEY = ["decide", "hand-on"]
/** What staff press under Referral partners while the back end keeps them. This dashboard's own list has its own form. */
export const partnerEndpoints: Endpoint[] = [{ path: "/:id/partners", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  const shop = Number(req.routeParams?.id), body = await sent(req), done = (x: object) => Response.json(x, { headers: PRIVATE })
  if (MONEY.includes(String(body.do))) {
    if (!Number.isSafeInteger(shop) || !canApprove(req.user, shop)) refuse("You may not approve what referral partners of this shop earned. Ask its owner.")
    if (!(await elsewhere(req.payload))) refuse("Here this dashboard keeps the referral partners itself, and works out no earnings.", 409)
    let at: Shop
    try { at = await shopOf(req.payload, req.user, shop, "referrals.approve") } catch (error) { if (error instanceof Say) refuse(error.message, error.status); throw error }
    const of = { ...where(at), code: words(body.code) }
    if (body.do === "decide") return done(await change(req, shop, "decide", { ...of, items: Array.isArray(body.items) ? body.items.map(itemOf) : [] }))
    const reference = words(body.reference)
    if (!/^[A-Za-z0-9][A-Za-z0-9 ./_-]{2,99}$/.test(reference)) refuse("Write the number that ERPNext gave the document, such as ACC-PINV-2027-00012.", 400)
    return done(await change(req, shop, "hand-on", { ...of, currency: body.currency, amount: body.amount, upTo: body.upTo, reference }))
  }
  const act = body.do === "terms" ? "terms" : DO.find((x) => x === body.do) ?? refuse("Nothing we can do came with this", 400)
  if (!Number.isSafeInteger(shop) || !may(req.user, shop, "referrals.manage")) refuse("You may not change the referral partners of this shop. Ask its owner.")
  if (!(await elsewhere(req.payload))) refuse("This dashboard keeps the referral partners itself. Load the page again.", 409)
  if (act === "terms") return done(await change(req, shop, act, { code: words(body.code), ...termsIn(body) }))
  return done(await change(req, shop, act, Object.fromEntries(BOXES.flatMap((k) => (body[k] === undefined || (act === "remove" && k !== "code") ? [] : [[k, body[k]]])))))
} }]
