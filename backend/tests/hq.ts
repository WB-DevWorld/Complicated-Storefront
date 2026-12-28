// The Delivery Engine's central service, by its contract 0.2: what we use of it, with its own checks. With HQ_TRIAL_URL
// the same tests run against its real code (docs/architecture/DELIVERIES.md says how).
import { createHash, createHmac, randomUUID } from "node:crypto"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"

type Row = Record<string, any>
const KEYS = { shop: "trial-shop-key-0123456789abcdef", bridge: "trial-bridge-key-0123456789abcdef" }, SECRETS = { shop: createHash("sha256").update("signing shop").digest("hex"), bridge: createHash("sha256").update("signing bridge").digest("hex") }
const ENDED = ["delivered", "collected", "returned_to_origin", "cancelled"], only = (x: Row, fields: string[]) => Object.keys(x).every((k) => fields.includes(k))
const sign = (secret: string, at: string, method: string, path: string, body: string) => createHmac("sha256", secret).update(`${at}\n${method}\n${path}\n${body}`).digest("base64")

export async function pretendHq(real = process.env.HQ_TRIAL_URL) {
  const quotes = new Map<string, Row>(), records = new Map<string, Row>(), asked: { path: string; body: Row }[] = [], state = { products: new Map<string, Row>(), /** Does this one, and then cuts the line instead of answering. */ cut: null as RegExp | null }
  const answer = (role: string, method: string, path: string, x: Row): [number, object] => {
    const no = (status: number, code: string): [number, object] => [status, { type: "about:blank", title: code, status, code }], [, what, id, link] = path.split("/").map(decodeURIComponent)
    if (what === "masters") { if (link === undefined && id === "products") state.products = new Map(x.items.map((p: Row) => [p.product_code, p])); return [200, { accepted: x.items.length }] }
    if (what === "quotes" && !id) {
      if (role !== "shop") return no(403, "forbidden_call")
      if (!only(x, ["channel", "market", "currency", "destination", "payment_method", "cart_subtotal", "lines"]) || !only(x.destination, ["country", "region", "town", "postcode", "digital_address", "landmark"]) || !x.lines.every((l: Row) => only(l, ["line_key", "product_code", "quantity", "fulfilment_choice", "offer_id"]))) return no(400, "invalid_request")
      if (x.channel !== "market") return no(403, "forbidden_channel")
      const priced: Row[] = [], unpriced: Row[] = []
      for (const l of x.lines) {
        const p = state.products.get(l.product_code), reason = !p ? "product_unknown" : p.delivery_class === "truck_load" ? "needs_staff_quote" : x.destination.region && x.destination.region !== "Greater Accra" ? "outside_area" : null
        if (reason) unpriced.push({ line_key: l.line_key, reason }); else priced.push({ ...l, origin: p!.origin_id })
      }
      const by = Map.groupBy(priced, (l) => l.origin), pickup = x.lines[0].fulfilment_choice === "store_pickup"
      const groups = [...by.values()].map((lines, i) => ({ group_id: `g${i + 1}`, line_keys: lines.map((l) => l.line_key), offer: { offer_id: pickup ? "pick" : "std", label: "Standard", fulfilment_choice: lines[0]!.fulfilment_choice }, price: { amount: pickup ? "0.00" : "10.00", currency: x.currency } }))
      const q = { quote_id: `hqq_${randomUUID()}`, status: "priced", payable: !unpriced.length, currency: x.currency, mode: "live", expires_at: new Date(Date.now() + 18e5).toISOString(), cart_hash: createHash("sha256").update(JSON.stringify(x)).digest("hex"), groups, total: { amount: pickup ? "0.00" : `${10 * groups.length}.00`, currency: x.currency }, unpriced_lines: unpriced }
      quotes.set(q.quote_id, q)
      return [200, q]
    }
    if (what === "quotes") {
      const q = quotes.get(id!), key = `${x.channel}/${x.store_order_id}`, had = records.get(key)
      if (!q) return no(404, "quote_unknown")
      if (had && had.quote_id !== id) return no(409, "already_confirmed")
      if (!had && [...records.values()].some((r) => r.quote_id === id)) return no(409, "already_confirmed")
      const mismatches = x.charged_total.amount === q.total.amount ? [] : ["amount_differs"], record = had ?? { record_id: `hqr_${randomUUID()}`, channel: x.channel, store_order_id: x.store_order_id, quote_id: id, groups: q.groups, events: [] }
      records.set(key, record)
      return [200, { record_id: record.record_id, match: !mismatches.length, mismatches, record: {} }]
    }
    if (role !== "bridge") return no(403, "forbidden_call")
    if (method === "GET") {
      const r = records.get(`${id}/${link}`)
      if (!r) return no(404, "record_unknown")
      // A later event never moves one that has ended. It asks for a person.
      const of = (g: Row) => r.events.filter((e: Row) => e.group_id === g.group_id).reduce((now: Row | null, e: Row) => (now && ENDED.includes(now.status) ? { ...now, needs_attention: now.needs_attention || e.status !== now.status } : { group_id: g.group_id, status: e.status, at: e.at, needs_attention: false }), null)
      return [200, { record_id: r.record_id, channel: r.channel, store_order_id: r.store_order_id, quote_id: r.quote_id, groups_status: r.groups.map(of).filter(Boolean) }]
    }
    const r = [...records.values()].find((y) => y.record_id === id)
    if (!r) return no(404, "record_unknown")
    if (!r.events.some((e: Row) => e.event_id === x.event_id)) r.events.push(x)
    return [200, { result: "recorded" }]
  }
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", async () => {
      const path = request.url!, at = String(request.headers["x-hq-timestamp"]), role = (["shop", "bridge"] as const).find((r) => request.headers.authorization === `Bearer ${KEYS[r]}`), body = text ? JSON.parse(text) : {}
      asked.push({ path, body })
      let [status, said]: [number, object] = [401, { code: "unauthorised" }]
      if (real) { const a = await fetch(real + path, { method: request.method!, headers: { authorization: request.headers.authorization!, "x-hq-timestamp": at, "x-hq-signature": String(request.headers["x-hq-signature"]), "content-type": "application/json" }, ...(text ? { body: text } : {}) }); [status, said] = [a.status, await a.json() as object] }
      else if (role) [status, said] = Math.abs(Date.now() / 1000 - Number(at)) < 300 && request.headers["x-hq-signature"] === sign(SECRETS[role], at, request.method!, path, text) ? answer(role, request.method!, path, body) : [401, { code: "bad_signature" }]
      if (state.cut?.test(path)) { state.cut = null; return void request.socket.destroy() }
      response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(said))
    })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  /** What the Bridge would send, signed as it signs. */
  const send = async (method: string, path: string, x: object) => {
    const body = JSON.stringify(x), at = String(Math.floor(Date.now() / 1000)), a = await fetch(url + path, { method, body, headers: { authorization: `Bearer ${KEYS.bridge}`, "content-type": "application/json", "x-hq-timestamp": at, "x-hq-signature": sign(SECRETS.bridge, at, method, path, body) } })
    if (!a.ok) throw new Error(`${path}: ${a.status} ${await a.text()}`)
    return a.json()
  }
  const masters = (kind: string, items: object[]) => send("PUT", `/masters/${kind}`, { source: "erpnext", generated_at: new Date().toISOString(), items })
  const event = (record: string, group: string, status: string, at = new Date(), more: object = {}) => send("POST", `/records/${record}/events`, { event_id: randomUUID(), group_id: group, status, at: at.toISOString(), ...more })
  const env = { DELIVERY_HQ_URL: url, DELIVERY_HQ_SHOP_KEY: KEYS.shop, DELIVERY_HQ_SHOP_SECRET: SECRETS.shop, DELIVERY_HQ_BRIDGE_KEY: KEYS.bridge, DELIVERY_HQ_BRIDGE_SECRET: SECRETS.bridge }
  return Object.assign(state, { real: Boolean(real), env, asked, quotes, masters, event, stop: async () => { server.closeAllConnections(); await new Promise((d) => server.close(d)) } })
}
