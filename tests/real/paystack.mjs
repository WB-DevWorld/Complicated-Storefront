// A pretend Paystack. CETECH Medusa's own scripts/fake-paystack.cjs sends its calls here, so nothing leaves this machine.
import { createHmac } from "node:crypto"
import http from "node:http"

export function paystack(port, medusaUrl, secretKey) {
  const all = new Map()
  let silent = false
  const view = (t) => ({ ...t, id: 7, amount: Number(t.amount), metadata: JSON.parse(t.metadata), channel: "card", domain: "test" })
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    if (silent) return // Takes the question and never answers.
    const send = (o) => { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    if (req.url === "/transaction/initialize") {
      const reference = `ref${Date.now()}${all.size}`
      all.set(reference, { ...JSON.parse(raw), reference, status: "abandoned" })
      return send({ status: true, data: { reference, access_code: "a", authorization_url: `http://pay.localhost:${port}/page/${reference}` } })
    }
    // Paying back. Medusa first asks which refunds there are, and here none was ever made without it.
    if (req.url.startsWith("/refund")) return send({ status: true, data: req.method === "GET" ? [] : { ...JSON.parse(raw), id: Date.now(), status: "pending" } })
    const found = all.get(req.url.match(/^\/transaction\/verify\/(\w+)/)?.[1])
    send(found ? { status: true, data: view(found) } : { status: false, message: "Not found" })
  }).listen(port)
  return {
    server,
    /** Where the customer is sent afterwards, and the label the payment carries. */
    started(reference) { const t = all.get(reference); return { back: t.callback_url, label: JSON.parse(t.metadata).source } },
    /** The customer pays. `amount` is for a payment that is not what was asked for. */
    pay(reference, amount) { const t = all.get(reference); t.status = "success"; t.paid_at = new Date().toISOString(); if (amount) t.amount = amount },
    /** Whether it has stopped answering. */
    silence(on) { silent = on },
    /** The card is refused. Paystack's page stays open, and the customer may pay there after all. */
    fail(reference) { all.get(reference).status = "failed" },
    /** Paystack tells Medusa by itself, signed, as it does when the customer never comes back. */
    async tell(reference) {
      const body = JSON.stringify({ event: "charge.success", data: view(all.get(reference)) })
      const r = await fetch(`${medusaUrl}/hooks/payment/matlao-paystack_paystack`, { method: "POST", body, headers: { "content-type": "application/json", "x-paystack-signature": createHmac("sha512", secretKey).update(body).digest("hex") } })
      return r.status
    },
  }
}
