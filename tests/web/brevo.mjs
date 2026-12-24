// A pretend Brevo: it keeps the emails it was asked to send, and its contacts.
import http from "node:http"

export function brevo(port) {
  const state = { mails: [], contacts: new Map(), senders: [{ id: 1, name: "North", email: "news@north.test", active: true, ips: [] }], folders: [], lists: [], attributes: [], down: false }
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const body = raw ? JSON.parse(raw) : {}, path = new URL(req.url, "http://x").pathname
    const send = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(o ? JSON.stringify(o) : undefined) }
    if (state.down) return send(500, { code: "down", message: "down" })
    if (req.headers["api-key"] !== "test-only-mail-key") return send(401, { code: "unauthorized", message: "Key not found" })
    if (path === "/smtp/email") { state.mails.push(body); return send(201, { messageId: "<1@mail.test>" }) }
    if (path === "/senders") return send(200, { senders: state.senders })
    for (const kind of ["folders", "lists"]) if (path === `/contacts/${kind}`) {
      if (req.method === "GET") return send(200, { count: state[kind].length, [kind]: state[kind] })
      const made = { id: 7 + state[kind].length, ...body }; state[kind].push(made); return send(201, { id: made.id })
    }
    if (path === "/contacts/attributes") return send(200, { attributes: state.attributes })
    const attribute = path.match(/^\/contacts\/attributes\/normal\/(\w+)$/)
    if (attribute) { state.attributes.push({ name: attribute[1], category: "normal", type: body.type }); return send(201) }
    if (path === "/contacts") {
      const had = state.contacts.get(body.email)
      if (had && !body.updateEnabled) return send(400, { code: "duplicate_parameter", message: "Contact already exist" })
      state.contacts.set(body.email, { emailBlacklisted: false, ...had, listIds: [...new Set([...(had?.listIds ?? []), ...body.listIds])], attributes: body.attributes })
      return had ? send(204) : send(201, { id: 1 })
    }
    const email = decodeURIComponent(path.replace("/contacts/", "")), had = state.contacts.get(email)
    if (!had) return send(404, { code: "document_not_found", message: "Contact does not exist" })
    if (req.method === "GET") return send(200, { id: 1, email, ...had })
    state.contacts.set(email, { ...had, emailBlacklisted: body.emailBlacklisted, attributes: body.attributes, listIds: [...new Set([...had.listIds, ...body.listIds])].filter((id) => !body.unlinkListIds?.includes(id)) })
    send(204)
  }).listen(port)
  return { server, state }
}
