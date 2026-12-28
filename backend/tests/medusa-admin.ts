// The part of Medusa's admin that the engine writes to. It answers as 2.24.3 did when we tried it on 28 December 2026.
import { createServer, request as ask } from "node:http"
import type { AddressInfo } from "node:net"
import { products } from "./medusa-products.js"

type Row = Record<string, any>
export type Admin = { url: string; key: string; /** Answers 503 to everything. */ away: boolean; /** Does this one, and then cuts the line instead of answering. */ cutAfter: string | null; /** Medusa thinks until this is over. */ before: (() => Promise<void>) | null; sell: (sku: string, pieces: number) => void; lose: (product: string) => void; rows: Record<string, Row[]>; stop: () => Promise<void> }
const KEY = "test-only-admin"
const LISTS: Record<string, { one: string; begin: string }> = { sales_channels: { one: "sales_channel", begin: "sc" }, api_keys: { one: "api_key", begin: "apk" }, stock_locations: { one: "stock_location", begin: "sloc" }, shipping_options: { one: "shipping_option", begin: "so" }, shipping_option_types: { one: "shipping_option_type", begin: "sotype" } }

/** `real`: everything goes to that one, and only `away`, `cutAfter` and `before` are ours. */
export async function pretendAdmin(real: { url: string; key: string } | null = null): Promise<Admin> {
  let n = 0
  const rows: Record<string, Row[]> = { sales_channels: [], api_keys: [], stock_locations: [], shipping_options: [], shipping_option_types: [] }
  const goods = products((begin) => `${begin}_${++n}`)
  const admin = { sell: goods.sell, lose: goods.lose, url: "", key: real?.key ?? KEY, away: false, cutAfter: null as string | null, before: null as (() => Promise<void>) | null, rows, stop: async () => { server.closeAllConnections(); await new Promise((d) => server.close(d)) } }
  const answer = (method: string, url: URL, body: Row): [number, object] => {
    const found = goods.answer(method, url.pathname.split("/"), url.searchParams, body)
    if (found) return found
    const [, , path, id, link] = url.pathname.split("/"), name = path!.replaceAll("-", "_"), list = rows[name], q = url.searchParams
    // The names of sets and of zones are each there only once in the whole of Medusa.
    const sets: Row[] = rows.stock_locations!.flatMap((l) => l.fulfillment_sets ?? []), taken = (all: Row[], what: string): [number, object] | null => (all.some((x) => x.name === body.name) ? [400, { type: "invalid_data", message: `${what} with name: ${body.name}, already exists.` }] : null)
    if (name === "fulfillment_sets") {
      const set = sets.find((s) => s.id === id), zone = set?.service_zones.find((z: Row) => z.id === url.pathname.split("/")[5]), no = zone ? null : taken(sets.flatMap((s) => s.service_zones), "Service zone")
      if (!set) return [404, { message: "Not here" }]
      if (no) return no
      if (zone) Object.assign(zone, body); else set.service_zones.push({ id: `serzo_${++n}`, ...body })
      return [200, { fulfillment_set: set }]
    }
    if (!list) return [404, { message: "Not here" }]
    const { one, begin } = LISTS[name]!
    if (method === "GET" && id) { const row = list.find((r) => r.id === id); return row ? [200, { [one]: row }] : [404, { type: "not_found", message: `${one} with id: ${id} was not found` }] }
    if (method === "GET") {
      const fits = list.filter((r) => (!q.get("q") || [r.name, r.description, r.title].some((x) => x?.toLowerCase().includes(q.get("q")!.toLowerCase()))) && (!q.get("title") || r.title === q.get("title")) && (!q.get("type") || r.type === q.get("type")) && (!q.get("service_zone_id") || r.service_zone_id === q.get("service_zone_id")))
      const fields = q.get("fields")?.split(",").map((f) => f.split(".")[0]!)
      return [200, { [name]: fits.slice(0, Number(q.get("limit") ?? 20)).map((r) => (fields ? Object.fromEntries(Object.entries(r).filter(([k]) => fields.includes(k))) : r)), count: fits.length }]
    }
    const had = list.find((r) => r.id === id)
    if (id && !had) return [404, { type: "not_found", message: `${one} with id: ${id} was not found` }]
    if (link === "fulfillment-providers") return [200, { [one]: had }]
    if (link === "fulfillment-sets") { const no = taken(sets, "Fulfillment set"); if (no) return no; (had!.fulfillment_sets ??= []).push({ id: `fuset_${++n}`, ...body, service_zones: [] }); return [200, { [one]: had }] }
    if (link) { for (const add of body.add as string[]) if (!had!.sales_channels.some((c: Row) => c.id === add)) had!.sales_channels.push({ id: add }); return [200, { [one]: had }] }
    if (name === "api_keys" && !(body.title && body.type)) return [400, { type: "invalid_data", message: "Invalid request" }]
    const row = had ?? { id: `${begin}_${++n}`, ...(name === "sales_channels" ? {} : { sales_channels: [] }), ...(name === "api_keys" ? { token: `pk_${String(n).padStart(64, "0")}`, revoked_at: null } : {}) }
    // A new type is made with the option. Later the option takes other words for it and does nothing with them.
    if (name === "shipping_options") { if (had) delete body.type; else rows.shipping_option_types!.push((body.type = { id: `sotype_${++n}`, ...body.type })) }
    Object.assign(row, body, { metadata: { ...row.metadata, ...body.metadata } })
    if (!had) list.push(row)
    return [200, { [one]: row }]
  }
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", async () => {
      await admin.before?.()
      const say = (status: number, body: string) => {
        if (admin.cutAfter === `${request.method} ${request.url?.split("?")[0]}`) return void request.socket.destroy()
        response.writeHead(status, { "content-type": "application/json" }); response.end(body)
      }
      if (admin.away) return say(503, "{}")
      if (request.headers.authorization !== `Basic ${Buffer.from(`${admin.key}:`).toString("base64")}`) return say(401, JSON.stringify({ message: "Unauthorized" }))
      if (!real) return say(...((([status, body]) => [status, JSON.stringify(body)]) (answer(request.method!, new URL(request.url!, "http://medusa"), text ? JSON.parse(text) : {})) as [number, string]))
      const to = ask(new URL(request.url!, real.url), { method: request.method!, headers: { authorization: request.headers.authorization, "content-type": "application/json", "content-length": Buffer.byteLength(text) } }, (back) => { let said = ""; back.on("data", (d) => { said += d }).on("end", () => say(back.statusCode!, said)) })
      to.end(text)
    })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  admin.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  return admin
}
