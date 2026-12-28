// A pretend operator dashboard: it publishes no shop, and keeps reviews as the real one does (dashboard/src/reviews.ts). It adds up the totals of visits and orders.
import http from "node:http"
export const KEY = "test-only-settings"
export function board(port) {
  const state = { down: false, reviews: /** @type {any[]} */ ([]), asks: /** @type {any[]} */ ([]), /** Keeps a batch and says nothing. */ deaf: false, batches: /** @type {any[]} */ ([]), /** Pieces of each product, by shop. */ sold: {}, /** What the back end says of each order. */ parts: /** @type {Record<string, any[]>} */ ({}), /** What customers asked to send back. */ back: /** @type {any[]} */ ([]), /** The back end refuses. */ over: false, /** It answers with a fault, after writing it down. */ lost: false }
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
