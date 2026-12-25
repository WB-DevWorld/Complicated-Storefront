// A DNS server and a Cloudflare that say what the test tells them.
import { createSocket } from "node:dgram"
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"

/** Answers TXT and CNAME. A name with "silent" gets no answer, "broken" gets a server's error, an unknown one "no such name". */
export async function pretendDns() {
  const txt = new Map<string, string[]>(), cname = new Map<string, string>(), special = new Map<string, "silent" | "broken">()
  const socket = createSocket("udp4")
  socket.on("message", (q, from) => {
    const labels: string[] = []
    let at = 12
    while (q[at]) { labels.push(q.subarray(at + 1, at + 1 + q[at]!).toString()); at += q[at]! + 1 }
    const name = labels.join(".").toLowerCase(), type = q.readUInt16BE(at + 1), question = q.subarray(12, at + 5), how = special.get(name)
    if (how === "silent") return
    const names = (x: string) => Buffer.concat([...x.split(".").map((l) => Buffer.concat([Buffer.from([l.length]), Buffer.from(l)])), Buffer.from([0])])
    const data = type === 16 ? (txt.get(name) ?? []).map((t) => Buffer.concat((t.match(/.{1,20}/g) ?? []).map((p) => Buffer.concat([Buffer.from([p.length]), Buffer.from(p)])))) : type === 5 && cname.has(name) ? [names(cname.get(name)!)] : []
    const head = Buffer.alloc(12)
    q.copy(head, 0, 0, 2)
    head.writeUInt16BE(0x8180 | (how === "broken" ? 2 : data.length || txt.has(name) || cname.has(name) ? 0 : 3), 2); head.writeUInt16BE(1, 4); head.writeUInt16BE(how ? 0 : data.length, 6)
    const answers = how ? [] : data.map((d) => { const r = Buffer.alloc(12); r.writeUInt16BE(0xc00c, 0); r.writeUInt16BE(type, 2); r.writeUInt16BE(1, 4); r.writeUInt32BE(1, 6); r.writeUInt16BE(d.length, 10); return Buffer.concat([r, d]) })
    socket.send(Buffer.concat([head, question, ...answers]), from.port, from.address)
  })
  await new Promise<void>((done) => socket.bind(0, "127.0.0.1", done))
  return { txt, cname, special, address: `127.0.0.1:${socket.address().port}`, stop: () => socket.close() }
}

type Made = { id: string; hostname: string; status: string; ssl: { status: string; method: string }; verification_errors?: string[] }
export async function pretendCloudflare(zone: string, token: string) {
  const made = new Map<string, Made>(), calls: string[] = [], state = { broken: false }
  let n = 0
  const server = createServer(async (req, res) => {
    const parts: Buffer[] = []
    for await (const p of req) parts.push(p as Buffer)
    const url = new URL(req.url!, "http://x"), body = parts.length ? JSON.parse(Buffer.concat(parts).toString()) : null, base = `/zones/${zone}/custom_hostnames`
    const say = (status: number, result: unknown, error?: [number, string]) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify({ success: !error, errors: error ? [{ code: error[0], message: error[1] }] : [], messages: [], result })) }
    calls.push(`${req.method} ${url.pathname.replace(base, "")}${url.search}`)
    if (req.headers.authorization !== `Bearer ${token}` || !url.pathname.startsWith(base)) return say(403, null, [10000, "Authentication error"])
    if (state.broken) return say(500, null, [1000, "Internal"])
    const id = url.pathname.slice(base.length + 1), one = made.get(id)
    if (req.method === "POST") {
      if ([...made.values()].some((h) => h.hostname === body.hostname)) return say(409, null, [1406, "Duplicate custom hostname found."])
      const h: Made = { id: `cf-${++n}`, hostname: body.hostname, status: "pending", ssl: { status: "initializing", method: body.ssl.method } }
      made.set(h.id, h); return say(201, h)
    }
    if (!id) return say(200, [...made.values()].filter((h) => h.hostname.includes(url.searchParams.get("hostname") ?? "")))
    if (!one) return say(404, null, [1436, "The custom hostname was not found."])
    if (req.method === "DELETE") { made.delete(id); res.writeHead(200, { "content-type": "application/json" }); return res.end(JSON.stringify({ id })) }
    return say(200, one)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  const of = (host: string) => [...made.values()].find((h) => h.hostname === host)
  const work = (host: string) => { const h = of(host)!; h.status = "active"; h.ssl.status = "active" }
  return { made, calls, state, of, work, address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: () => { server.close(); server.closeAllConnections() } }
}
