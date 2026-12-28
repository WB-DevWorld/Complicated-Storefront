// The part of Medusa's admin that the engine writes to. It answers as 2.24.3 did when we tried it on 28 December 2026.
import { createServer, request as ask } from "node:http"
import type { AddressInfo } from "node:net"
import { products } from "./medusa-products.js"

type Row = Record<string, any>
export type Admin = { url: string; key: string; /** Answers 503 to everything. */ away: boolean; /** Does this one, and then cuts the line instead of answering. */ cutAfter: string | null; sell: (sku: string, pieces: number) => void; lose: (product: string) => void; rows: Record<string, Row[]>; stop: () => Promise<void> }
const KEY = "test-only-admin"
const LISTS: Record<string, { one: string; begin: string }> = { sales_channels: { one: "sales_channel", begin: "sc" }, api_keys: { one: "api_key", begin: "apk" }, stock_locations: { one: "stock_location", begin: "sloc" } }

/** `real`: everything goes to that one, and only `away` and `cutAfter` are ours. */
export async function pretendAdmin(real: { url: string; key: string } | null = null): Promise<Admin> {
  let n = 0
  const rows: Record<string, Row[]> = { sales_channels: [], api_keys: [], stock_locations: [] }
  const goods = products((begin) => `${begin}_${++n}`)
  const admin = { sell: goods.sell, lose: goods.lose, url: "", key: real?.key ?? KEY, away: false, cutAfter: null as string | null, rows, stop: async () => { server.closeAllConnections(); await new Promise((d) => server.close(d)) } }
  const answer = (method: string, url: URL, body: Row): [number, object] => {
    const found = goods.answer(method, url.pathname.split("/"), url.searchParams, body)
    if (found) return found
    const [, , path, id, link] = url.pathname.split("/"), name = path!.replaceAll("-", "_"), list = rows[name], q = url.searchParams
    if (!list) return [404, { message: "Not here" }]
    const { one, begin } = LISTS[name]!
    if (method === "GET") {
      const fits = list.filter((r) => (!q.get("q") || [r.name, r.description, r.title].some((x) => x?.toLowerCase().includes(q.get("q")!.toLowerCase()))) && (!q.get("title") || r.title === q.get("title")) && (!q.get("type") || r.type === q.get("type")))
      const fields = q.get("fields")?.split(",").map((f) => f.split(".")[0]!)
      return [200, { [name]: fits.slice(0, Number(q.get("limit") ?? 20)).map((r) => (fields ? Object.fromEntries(Object.entries(r).filter(([k]) => fields.includes(k))) : r)), count: fits.length }]
    }
    const had = list.find((r) => r.id === id)
    if (id && !had) return [404, { type: "not_found", message: `${one} with id: ${id} was not found` }]
    if (link) { for (const add of body.add as string[]) if (!had!.sales_channels.some((c: Row) => c.id === add)) had!.sales_channels.push({ id: add }); return [200, { [one]: had }] }
    if (name === "api_keys" && !(body.title && body.type)) return [400, { type: "invalid_data", message: "Invalid request" }]
    const row = had ?? { id: `${begin}_${++n}`, ...(name === "sales_channels" ? {} : { sales_channels: [] }), ...(name === "api_keys" ? { token: `pk_${String(n).padStart(64, "0")}`, revoked_at: null } : {}) }
    Object.assign(row, body, { metadata: { ...row.metadata, ...body.metadata } })
    if (!had) list.push(row)
    return [200, { [one]: row }]
  }
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", () => {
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
