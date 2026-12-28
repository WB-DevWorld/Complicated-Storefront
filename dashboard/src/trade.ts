import type { Endpoint, Payload, PayloadRequest } from "payload"
import type { TradeAsk, TradeState, TradeTold } from "@/settings/trade"
import { may, owns, refuse } from "./access"
import { Away, askBackend, backendOf } from "./backend"
import { note } from "./history"
import { mustSee, NotTaken } from "./requests"
import { askService, changeThere, keyOf } from "./service"
import { sent } from "./together"

/**
 * Businesses' requests for a trade account, kept by the back end with BACKEND_PARTS=trade, which also passes them on to
 * ERPNext (backend/src/service/trade.ts). This dashboard never kept them itself, so there is nothing to move. It says
 * who may see and do what: whoever answers customers. How it is switched: docs/architecture/SIGN-IN.md.
 */
export const keepsTrade = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("trade") && backendOf() !== null

/** One thing the shop's server says. */
export async function told(payload: Payload, ask: TradeAsk): Promise<TradeTold> {
  if (!(await payload.count({ collection: "shops", overrideAccess: true, where: { and: [{ key: { equals: ask.shop } }, { _status: { equals: "published" } }] } })).totalDocs) throw new NotTaken(404, "This dashboard doesn't know the shop")
  return askBackend<TradeTold>("service/trade/ask", ask).catch((error: unknown) => { throw error instanceof Away && error.words ? new NotTaken(error.status, error.words) : error })
}

type Listed = { id: string; state: TradeState; reference: string | null; tries: number; at: string }
export async function tradesOf(payload: Payload, user: unknown, shop: number, find?: string) {
  mustSee(user, shop)
  return askService<{ list: Listed[]; more: boolean }>("trade/list", { shop: await keyOf(payload, shop), find: find?.slice(0, 500) })
}
type Kept = Listed & { next: string | null; problem: string | null; details: Extract<TradeAsk, { do: "keep" }>["request"] }
const NUMBER = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
/** Everything about one. Called only for somebody who is about to see it, so it writes that down first. */
export async function tradeOf(req: PayloadRequest, shop: number, id: string) {
  mustSee(req.user, shop)
  const r = NUMBER.test(id) ? (await askService<{ request: Kept | null }>("trade/one", { shop: await keyOf(req.payload, shop), id })).request : null
  if (!r) return null
  await note(req, { shop, what: "saw request", words: `Looked at trade request ${r.id.slice(0, 8)}` })
  return { ...r, may: may(req.user, shop, "support.answer"), remove: owns(req.user, shop) }
}
/** For the shop's own copy of its data. */
export const allTrades = async (payload: Payload, shop: number) => askService<object[]>("trade/all", { shop: await keyOf(payload, shop) })

/** What staff press: /api/shops/<number>/trade/<its number>. */
export const tradeEndpoints: Endpoint[] = [{ path: "/:id/trade/:request", method: "post", handler: async (req) => {
  if (!req.user) return new Response(null, { status: 401 })
  const shop = Number(req.routeParams?.id), id = String(req.routeParams?.request), body = await sent(req), act = (["again", "remove"] as const).find((x) => x === body.do) ?? refuse("Nothing we can do came with this", 400)
  if (!Number.isSafeInteger(shop) || !may(req.user, shop, "support.answer")) refuse("You may not answer customers in this shop.")
  if (act === "remove" && !owns(req.user, shop)) refuse("Only the shop's owner deletes what a customer wrote.")
  if (!keepsTrade() || !NUMBER.test(id)) refuse("There is no such request in this shop.", 404)
  return Response.json(await changeThere(req, shop, "trade/act", { id, do: act }), { headers: { "cache-control": "private, no-store" } })
} }]
