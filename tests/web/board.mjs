// A pretend operator dashboard: it publishes no shop, and keeps reviews as the real one does (dashboard/src/reviews.ts). It adds up the totals of visits and orders.
import http from "node:http"
export const KEY = "test-only-settings"
export function board(port) {
  const state = { down: false, reviews: /** @type {any[]} */ ([]), asks: /** @type {any[]} */ ([]), /** Keeps a batch or an email and says nothing. */ deaf: false, batches: /** @type {any[]} */ ([]), /** Order emails handed over, by shop and key. */ mails: new Map(), /** Refuses them with this status. */ noMails: 0, /** Pieces of each product, by shop. */ sold: {}, /** What it answers about the sellers in an order: a status, and the answer. Without it no other business sells here. */ sellers: /** @type {null | ((ask: any) => [number, object])} */ (null), /** Businesses' requests for trade prices, by number. Null: the dashboard has no door for them, as without its setting. */ trade: /** @type {Map<string, any> | null} */ (null), tradeAsks: /** @type {any[]} */ ([]), /** What a business may ask for, and where a store of its own can be paid. Null: switched off. */ joining: /** @type {null | { sell: boolean, store: boolean, countries: string[] }} */ (null), joined: /** @type {any[]} */ ([]), /** Refuses a request with this status. */ joinSays: 0, /** What the back end says of each order. */ parts: /** @type {Record<string, any[]>} */ ({}), /** What customers asked to send back. */ back: /** @type {any[]} */ ([]), /** The back end refuses. */ over: false, /** It answers with a fault, after writing it down. */ lost: false }
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const send = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    if (req.headers.authorization !== `Bearer ${KEY}`) return send({}, 401)
    if (state.down) return send({}, 500)
    if (req.url === "/published") return send({ storefronts: [], drafts: [] })
    if (req.url === "/sold") return send({ shops: state.sold })
    if (req.url === "/totals") {
      const batch = JSON.parse(raw)
      if (!state.batches.some((b) => b.batch === batch.batch)) state.batches.push(batch)
      return state.deaf ? req.socket.destroy() : send({})
    }
    if (req.url === "/sellers") { const [code, answer] = state.sellers?.(JSON.parse(raw)) ?? [404, {}]; return send(answer, code) }
    if (req.url === "/mails") {
      const m = JSON.parse(raw), key = `${m.shop}|${m.key}`
      if (state.noMails) return send({ error: "No sender" }, state.noMails)
      if (!state.mails.has(key)) state.mails.set(key, m)
      return state.deaf ? req.socket.destroy() : send({ kept: true })
    }
    if (req.url === "/joining") {
      const ask = JSON.parse(raw)
      if (!state.joining) return send({}, 404)
      if (ask.do === "keep") { if (state.joinSays) return send({ error: "No" }, state.joinSays); state.joined.push({ shop: ask.shop, ...ask.request }); if (state.deaf) return req.socket.destroy() }
      return send(state.joining)
    }
    if (req.url === "/trade") {
      const ask = JSON.parse(raw), id = ask.request_id ?? ask.request.request_id; state.tradeAsks.push(ask)
      if (!state.trade) return send({}, 404)
      if (ask.do === "keep" && !state.trade.has(id)) state.trade.set(id, { request: ask.request, state: "received", reference: null })
      const kept = state.trade.get(id)
      return state.deaf ? req.socket.destroy() : send({ request: kept ? { state: kept.state, reference: kept.reference } : null })
    }
    if (req.url === "/order-parts/look") return send({ parts: state.parts[JSON.parse(raw).order] ?? [] })
    if (req.url === "/order-parts/return") { const x = JSON.parse(raw); if (state.over) return send({ error: "The days are over" }, 409); if (!state.back.some((b) => b.key === x.key)) state.back.push(x); if (state.lost) return send({}, 502); return send({ return: "rtn_1" }) }
    if (req.url !== "/reviews") return send({}, 404)
    if (req.method === "GET") {
      const shops = {}
      for (const r of state.reviews.filter((x) => x.state === "shown")) (shops[r.shop] ??= []).push({ product: r.product, stars: r.stars, words: r.words, name: r.name, lang: r.lang, at: "2026-12-24T10:00:00.000Z", ...(r.answer ? { answer: r.answer } : {}) })
      return send({ shops })
    }
    const ask = JSON.parse(raw); state.asks.push(ask)
    const own = state.reviews.find((r) => r.shop === ask.shop && r.product === ask.product && (r.by === ask.by || r.proof === ask.proof))
    if (ask.do === "remove") state.reviews = state.reviews.filter((r) => r !== own)
    if (ask.do === "save") state.reviews = [...state.reviews.filter((r) => r !== own), { ...own, ...ask, state: "waiting" }]
    const now = state.reviews.find((r) => r.shop === ask.shop && r.product === ask.product && (r.by === ask.by || r.proof === ask.proof))
    send({ own: now ? { stars: now.stars, words: now.words, name: now.name, state: now.state, reason: now.reason ?? null } : null })
  }).listen(port)
  return { state, server }
}
