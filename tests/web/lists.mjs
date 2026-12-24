// A pretend listmonk: it keeps the emails it was asked to send, and its subscribers. It answers as 6.2.0 does,
// which tests/newsletter checks with the real one.
import http from "node:http"

export function lists(port) {
  const state = { mails: [], people: [], down: false }
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const body = raw ? JSON.parse(raw) : {}, url = new URL(req.url, "http://x"), to = `${req.method} ${url.pathname}`
    const send = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    if (state.down) return send(500, { message: "down" })
    if (req.headers.authorization !== "token shop:test-only-mail-key") return send(403, { message: "invalid session" })
    if (to === "POST /api/tx") { state.mails.push(body); return send(200, { data: true }) }
    if (to === "POST /api/subscribers") {
      if (state.people.some((p) => p.email === body.email)) return send(409, { message: "E-mail already exists." })
      const made = { id: state.people.length + 1, email: body.email, status: body.status, attribs: body.attribs, lists: Object.fromEntries(body.lists.map((l) => [l, "confirmed"])) }
      state.people.push(made); return send(200, { data: made })
    }
    if (to === "GET /api/subscribers") { const like = new RegExp(url.searchParams.get("search"), "i"); return send(200, { data: { results: state.people.filter((p) => like.test(p.email)) } }) }
    if (to === "PUT /api/subscribers/lists") { for (const p of state.people) if (body.ids.includes(p.id)) for (const l of body.target_list_ids) p.lists[l] = body.status; return send(200, { data: true }) }
    const one = state.people.find((p) => to === `PATCH /api/subscribers/${p.id}`)
    if (!one) return send(404, { message: "not found" })
    Object.assign(one, { ...body, attribs: { ...one.attribs, ...body.attribs } }); send(200, { data: one })
  }).listen(port)
  return { server, state }
}
