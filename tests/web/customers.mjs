// Medusa's customer side, in front of the pretend Medusa: tokens, customers, their orders and addresses.
// It checks the shop's signed note as the provider in docs/plan/MEDUSA-CUSTOMER-SIGN-IN.md does.
import http from "node:http"
import { compactVerify } from "jose"

export function customers(port, to, publicKey) {
  const state = { customers: new Map(), carts: new Map(), addresses: new Map(), foreign: /** @type {any} */ (null), more: {}, refuse: 0, claims: /** @type {any[]} */ ([]), /** What the shop asked for by number, and how Medusa answers in place of a search. */ lookups: /** @type {any[]} */ ([]), lookup: 0, of: "" }
  const jwt = (o) => `h.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600, ...o })).toString("base64url")}.s`
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const url = new URL(req.url, "http://x"), path = url.pathname, body = raw ? JSON.parse(raw) : {}
    const send = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    const pass = async () => { const r = await fetch(`http://127.0.0.1:${to}${req.url}`, { method: req.method, headers: { "content-type": "application/json" }, body: raw || undefined }); return { status: r.status, body: await r.json() } }
    if (path === "/auth/customer/shop") {
      try {
        const { payload, protectedHeader } = await compactVerify(body.note, publicKey), c = JSON.parse(new TextDecoder().decode(payload))
        if (c.iss !== protectedHeader.kid || c.aud !== "medusa-customer" || c.exp - c.iat > 60) throw new Error()
        return send({ token: jwt({ person: c.sub, actor_id: state.customers.get(c.sub)?.id ?? "" }) })
      } catch { return send({ type: "unauthorized" }, 401) }
    }
    // As CETECH Medusa's CM-058 answers (its issue 89).
    if (path === "/store/order-claims") {
      try {
        const { payload } = await compactVerify(body.note, publicKey), c = JSON.parse(new TextDecoder().decode(payload))
        if (c.aud !== "medusa-order-claim" || c.exp - c.iat > 60) throw new Error()
        const mine = state.customers.get(c.sub)?.id, cart = c.order.replace(/^order_/, ""), r = await fetch(`http://127.0.0.1:${to}/store/orders/${c.order}`), o = r.ok ? (await r.json()).order : null
        if (!mine) return send({ type: "no_customer" }, 409)
        const taken = state.carts.get(cart), fits = o && (c.email ? c.email.toLowerCase() === o.email.toLowerCase() : Date.now() - Date.parse(o.created_at) < 3_600_000)
        if (taken ? taken !== mine : !fits) return send({ type: "not_found", message: "No order to take." }, 404)
        state.claims.push(c); state.carts.set(cart, mine); return send({ order_id: c.order })
      } catch { return send({ type: "unauthorized" }, 401) }
    }
    // As its January release answers (its issue 76). The number is looked for among the orders this pretend has made.
    if (path === "/store/orders/lookup") {
      try {
        const { payload } = await compactVerify(body.note, publicKey), c = JSON.parse(new TextDecoder().decode(payload))
        if (c.aud !== "medusa-order-lookup" || c.sub || c.exp - c.iat > 60) throw new Error()
      } catch { return send({ type: "unauthorized" }, 401) }
      state.lookups.push(body)
      if (state.lookup === 429) return send({ type: "too_many_tries", message: "Too many tries. Try again later." }, 429)
      if (state.lookup) return send({ type: "unavailable" }, state.lookup)
      return state.of && body.display_id === 7 && body.phone.replace(/\D/g, "").endsWith("200000000") ? send({ order_id: state.of }) : send({ type: "not_found", message: "No order found with this number and phone." }, 404)
    }
    const who = req.headers.authorization ? JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")) : null
    if (path === "/store/customers" && req.method === "POST") {
      if (state.refuse) return send({ type: "unauthorized", message: "Unauthorized" }, state.refuse)
      if ([...state.customers.values()].some((c) => c.email === body.email)) return send({ type: "duplicate_error", message: "taken" }, 422)
      state.customers.set(who.person, { id: `cus_${state.customers.size + 1}`, ...body }); return send({ customer: {} })
    }
    const attach = path.match(/^\/store\/carts\/(\w+)\/customer$/)
    if (attach) {
      state.carts.set(attach[1], who.actor_id)
      // As the real one does: the account's email replaces the basket's.
      const { email } = [...state.customers.values()].find((c) => c.id === who.actor_id)
      await fetch(`http://127.0.0.1:${to}/store/carts/${attach[1]}`, { method: "POST", body: JSON.stringify({ email }) })
      return send({ cart: {} })
    }
    if (path === "/store/orders") {
      if (!who?.actor_id) return send({ type: "unauthorized" }, 401)
      const all = []
      for (const [cart, customer] of state.carts) if (customer === who.actor_id) {
        const r = await fetch(`http://127.0.0.1:${to}/store/orders/order_${cart}`)
        if (r.ok) all.push({ ...(await r.json()).order, created_at: "2026-12-24T10:00:00Z", metadata: { storefront: "east" }, payment_status: "captured", fulfillment_status: "not_fulfilled", ...state.more })
      }
      if (state.foreign) all.push(state.foreign)
      const found = all.filter((o) => !url.searchParams.get("id") || o.id === url.searchParams.get("id"))
      return send({ orders: found, count: found.length })
    }
    if (path === "/store/customers/me") {
      const [person, me] = [...state.customers].find(([, c]) => c.id === who?.actor_id) ?? []
      if (!me) return send({ type: "unauthorized" }, 401)
      // As the real one does: the named entries change, the others stay.
      if (req.method === "POST") state.customers.set(person, { ...me, ...body, metadata: { ...me.metadata, ...body.metadata } })
      const now = state.customers.get(person)
      return send({ customer: { id: me.id, first_name: now.first_name ?? null, last_name: now.last_name ?? null, metadata: now.metadata ?? null } })
    }
    const own = state.addresses.get(who?.actor_id) ?? []
    if (path === "/store/customers/me/addresses") {
      if (req.method === "POST") { state.addresses.set(who.actor_id, [...own, { id: `addr_${Date.now()}_${own.length}`, ...body }]); return send({ customer: {} }) }
      // Medusa gives 50 when nobody says how many.
      const offset = Number(url.searchParams.get("offset") ?? 0), limit = Number(url.searchParams.get("limit") ?? 50)
      return send({ addresses: own.slice(offset, offset + limit), count: own.length, offset, limit })
    }
    const drop = path.match(/^\/store\/customers\/me\/addresses\/(\w+)$/)
    if (drop && req.method === "POST") { if (!own.some((a) => a.id === drop[1])) return send({ type: "not_found" }, 404); state.addresses.set(who.actor_id, own.map((a) => (a.id === drop[1] ? { ...a, ...body } : a))); return send({ customer: {} }) }
    if (drop) { if (!own.some((a) => a.id === drop[1])) return send({ type: "not_found" }, 404); state.addresses.set(who.actor_id, own.filter((a) => a.id !== drop[1])); return send({}) }
    const answer = await pass(); send(answer.body, answer.status)
  }).listen(port)
  return { state, server }
}
