// The part of Medusa's admin that an order's parts need: reading an order, parcels, refunds and what is held back on the
// shelf. It answers as 2.24.3 did when we tried it on 28 December 2026.
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"

type Row = Record<string, any>
export const KEY = "test-only-admin"
let n = 0

/** An order of these lines. Amounts as people write them, tax inside. */
export function orderWith(id: string, o: { channel: string; lines: { id: string; variant: string; pieces: number; total: number; tax?: number }[]; deliveries: { id: string; profile: string; total: number; tax?: number }[]; payment?: Row | null; metadata?: Row; status?: string; placed?: string }): Row {
  const total = [...o.lines, ...o.deliveries].reduce((all, x) => all + x.total, 0)
  return { id, display_id: ++n, email: "somebody@example.com", status: o.status ?? "pending", currency_code: "ghs", sales_channel_id: o.channel, created_at: o.placed ?? new Date().toISOString(), cart: { id: `cart_${id}` }, metadata: o.metadata ?? null,
    items: o.lines.map((l) => ({ id: l.id, product_id: `prod_${l.variant}`, variant_id: l.variant, variant_sku: `SKU-${l.variant}`, product_title: `Goods ${l.variant}`, variant_title: "Default variant", quantity: l.pieces, total: l.total, tax_total: l.tax ?? 0, detail: { fulfilled_quantity: 0 }, variant: { inventory_items: [{ inventory_item_id: `iitem_${l.variant}`, required_quantity: 1 }] } })),
    shipping_methods: o.deliveries.map((d) => ({ id: d.id, name: `Delivery ${d.profile}`, shipping_option_id: `so_${d.profile}`, total: d.total, tax_total: d.tax ?? 0, shipping_option: { shipping_profile_id: d.profile } })),
    shipping_address: { first_name: "Ama", last_name: "Test", phone: "0200000000", address_1: "1 Road", city: "Accra", country_code: "gh" }, fulfillments: [],
    payment_collections: o.payment === null ? [] : [{ payments: [{ id: `pay_${id}`, payment_session_id: `payses_${id}`, captured_at: new Date().toISOString(), captures: [{ amount: Math.round(total * 100) / 100 }], refunds: [], data: { paystackTxRef: `random_${id}`, paystackTxData: { domain: "test" }, email: "somebody@example.com" }, ...o.payment }] }] }
}

export async function pretendOrders() {
  const orders = new Map<string, Row>(), reservations: Row[] = [], state = { away: false, refuse: null as string | null, /** Every refund that Paystack was asked for. */ refunds: [] as number[], /** Every order that was read by itself. */ read: [] as string[] }
  const answer = (method: string, url: URL, body: Row): [number, object] => {
    const [, , what, id, link, one, act] = url.pathname.split("/")
    if (what === "reservations" && method === "GET") return [200, { reservations: reservations.filter((r) => r.line_item_id === url.searchParams.get("line_item_id")) }]
    if (what === "reservations") { const at = reservations.findIndex((r) => r.id === id); if (at < 0) return [404, { message: "Not found" }]; if (method === "DELETE") reservations.splice(at, 1); else Object.assign(reservations[at]!, body); return [200, {}] }
    if (state.refuse && method === "POST") return [400, { message: state.refuse }]
    if (what === "payments") {
      const pay = [...orders.values()].flatMap((o) => o.payment_collections).flatMap((c) => c.payments).find((p: Row) => p.id === id)
      if (!pay.refunds.some((r: Row) => r.idempotency_key === body.idempotency_key)) { state.refunds.push(body.amount); pay.refunds.push({ id: `ref_${++n}`, amount: body.amount, idempotency_key: body.idempotency_key, status: "succeeded", created_at: new Date().toISOString() }) }
      return [200, { payment: pay }]
    }
    if (!id) return [200, { orders: url.searchParams.getAll("id[]").flatMap((x) => orders.get(x) ?? []) }]
    const order = orders.get(id)
    if (!order) return [404, { message: "Not found" }]
    // The real one works out the amounts of lines and deliveries only when the order's own total is asked for.
    const bare = (rows: Row[]) => rows.map(({ total: _, tax_total: __, ...r }) => r)
    if (!link) state.read.push(id)
    if (link !== "fulfillments") return [200, { order: url.searchParams.get("fields")?.split(",").includes("total") ? order : { ...order, items: bare(order.items), shipping_methods: bare(order.shipping_methods) } }]
    const f = order.fulfillments.find((x: Row) => x.id === one), now = new Date().toISOString()
    if (!one) {
      for (const i of body.items) { const item = order.items.find((x: Row) => x.id === i.id); if (item.detail.fulfilled_quantity + i.quantity > item.quantity) return [400, { message: "More than there is" }]; item.detail.fulfilled_quantity += i.quantity }
      order.fulfillments.push({ id: `ful_${++n}`, metadata: body.metadata, shipped_at: null, delivered_at: null, canceled_at: null, items: body.items.map((i: Row) => ({ line_item_id: i.id, quantity: i.quantity })), option: body.shipping_option_id })
    } else if (act === "shipments") f.shipped_at = now
    else f.delivered_at = now
    return [200, { order }]
  }
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", () => {
      const good = request.headers.authorization === `Basic ${Buffer.from(`${KEY}:`).toString("base64")}`
      const [status, body] = state.away ? [503, {}] : good ? answer(request.method!, new URL(request.url!, "http://medusa"), text ? JSON.parse(text) : {}) : [401, {}]
      response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(body))
    })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return Object.assign(state, { orders, reservations, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: async () => { server.closeAllConnections(); await new Promise((d) => server.close(d)) } })
}
