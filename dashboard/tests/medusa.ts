// A pretend Medusa admin. It answers the way 2.24 does, and it can be told to answer badly.
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"

export type FakeOrder = { id: string; display_id: number; created_at: string; sales_channel_id: string; metadata: Record<string, unknown> | null; [more: string]: unknown }
export const SECRET = "sk_test-only-dashboard"
export async function medusaAdmin() {
  /** "careless": it forgets every filter. "off": it answers with an error. "slow": not at all. */
  const state = { mode: "good" as "good" | "careless" | "off" | "slow", orders: [] as FakeOrder[], products: [] as Record<string, any>[], places: [] as Record<string, any>[], asked: [] as { method: string; url: URL }[] }
  const server = createServer((req, res) => {
    const url = new URL(req.url!, "http://medusa"), { searchParams: q } = url, careless = state.mode === "careless"
    const say = (status: number, body: unknown) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)) }
    state.asked.push({ method: req.method!, url })
    if (state.mode === "slow") return
    if (state.mode === "off") return say(500, { message: "ama@example.test broke it" })
    if (req.headers.authorization !== `Basic ${Buffer.from(`${SECRET}:`).toString("base64")}`) return say(401, { message: "Unauthorized" })
    if (q.has("sales_channel_id")) return say(400, { message: "Expected type: 'array' for field 'sales_channel_id'" })
    const channels = q.getAll("sales_channel_id[]"), limit = Number(q.get("limit")), offset = Number(q.get("offset")), [, , about, id] = url.pathname.split("/")
    const page = (name: string, all: unknown[]) => say(200, { [name]: all.slice(offset, offset + limit), count: all.length, offset, limit })
    const inChannel = (x: Record<string, any>) => careless || x.sales_channels.some((c: { id: string }) => channels.includes(c.id))
    if (about === "orders" && id) { const order = state.orders.find((o) => o.id === id); return order ? say(200, { order }) : say(404, { type: "not_found", message: `Order id not found: ${id}` }) }
    if (about === "orders" && q.has("id[]")) return page("orders", state.orders.filter((o) => q.getAll("id[]").includes(o.id) && (careless || !channels.length || channels.includes(o.sales_channel_id))))
    if (about === "orders") return page("orders", [...state.orders].sort((a, b) => b.created_at.localeCompare(a.created_at)).filter((o) => careless || (channels.includes(o.sales_channel_id) && !o.is_draft_order
      // Medusa's search also looks through emails, phone numbers and addresses.
      && (!q.get("q") || JSON.stringify(o).includes(q.get("q")!)) && (!q.get("status") || o.status === q.get("status"))
      && (!q.get("created_at[$gte]") || o.created_at >= q.get("created_at[$gte]")!) && (!q.get("created_at[$lt]") || o.created_at < q.get("created_at[$lt]")!))))
    if (about === "products" && id) { const product = state.products.find((p) => p.id === id); return product ? say(200, { product }) : say(404, { type: "not_found", message: `Product with id: ${id} was not found` }) }
    if (about === "products") return page("products", state.products.filter(inChannel).filter((p) => (!q.get("q") || p.title.includes(q.get("q"))) && (careless || !q.has("status[]") || q.getAll("status[]").includes(p.status))))
    if (about === "stock-locations") return page("stock_locations", state.places.filter(inChannel))
    say(404, { message: "Not here" })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return { state, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: () => { server.closeAllConnections(); server.close() } }
}
