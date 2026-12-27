import type { Endpoint, Payload } from "payload"
import { may, refuse } from "./access"
import { PRIVATE, type Referred, referredOf, type Shop, since } from "./orders"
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

const BOXES = ["code", "name", "email", "until", "note"] as const, DO = ["make", "change", "remove"]
/** What staff press under Referral partners while the back end keeps them. This dashboard's own list has its own form. */
export const partnerEndpoints: Endpoint[] = [{ path: "/:id/partners", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  const shop = Number(req.routeParams?.id), body = await sent(req), act = DO.find((x) => x === body.do) ?? refuse("Nothing we can do came with this", 400)
  if (!Number.isSafeInteger(shop) || !may(req.user, shop, "referrals.manage")) refuse("You may not change the referral partners of this shop. Ask its owner.")
  if (!(await elsewhere(req.payload))) refuse("This dashboard keeps the referral partners itself. Load the page again.", 409)
  return Response.json(await change(req, shop, act, Object.fromEntries(BOXES.flatMap((k) => (body[k] === undefined || (act === "remove" && k !== "code") ? [] : [[k, body[k]]])))), { headers: PRIVATE })
} }]
