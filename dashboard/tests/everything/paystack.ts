// One pretend Paystack for everything that asks it: accounts, payments with their division, refunds and the nightly comparison, and the page where a customer pays.
// Written from its documentation on 28 December 2026. Nobody has compared it with the real one.
import { createServer } from "node:http"

type Payment = { id: number; reference: string; status: string; amount: number; currency: string; metadata: unknown; callback: string; split?: { bearer_subaccount?: string; subaccounts: { subaccount: string; share: number }[] } }
/** CETECH Medusa's scripts/fake-paystack.cjs sends its calls to this port, and the shops send customers to https://pay.localhost, which shop.ts leads here. */
export async function pretendPaystack(port = 9922) {
  const payments = new Map<string, Payment>(), refunds: { id: number; transaction: number; amount: number; status: string }[] = [], accounts: Record<string, unknown>[] = [], names = new Map<string, string>()
  const fee = (p: Payment) => Math.round(p.amount * 0.0195)
  const view = (p: Payment) => ({ id: p.id, reference: p.reference, status: p.status, domain: "test", channel: "card", amount: p.amount, currency: p.currency, fees: fee(p), metadata: p.metadata,
    // Whoever bears Paystack's fee gets their share without it.
    split: p.split ? { shares: { subaccounts: p.split.subaccounts.map((s) => ({ amount: s.share - (s.subaccount === p.split!.bearer_subaccount ? fee(p) : 0), subaccount_code: s.subaccount })), integration: p.amount - p.split.subaccounts.reduce((n, s) => n + s.share, 0) } } : {} })
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", () => {
      const url = new URL(request.url!, "http://paystack"), path = url.pathname, posted = request.method === "POST"
      const say = (status: number, data: unknown, message = "ok") => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify({ status: status < 300, message, data, meta: { pageCount: 1 } })) }
      // The page of Paystack itself. Pressing the button is the customer's payment.
      const page = path.match(/^\/page\/(\w[\w-]*)$/)?.[1], shown = page && payments.get(page)
      if (shown) {
        if (!posted) { response.writeHead(200, { "content-type": "text/html" }); return void response.end(`<!doctype html><title>Pay</title><h1>${shown.currency} ${(shown.amount / 100).toFixed(2)}</h1><form method="post"><button>Pay now</button></form>`) }
        shown.status = "success"; response.writeHead(303, { location: `${shown.callback}?trxref=${shown.reference}&reference=${shown.reference}` }); return void response.end()
      }
      if (!/^Bearer sk_test_/.test(request.headers.authorization ?? "")) return say(401, null, "Invalid key")
      if (path === "/bank") return say(200, [{ id: 1, name: "Hill Bank", code: "230100", type: "ghipss", active: true, currency: "GHS" }, { id: 2, name: "Yellow Money", code: "MTN", type: "mobile_money", active: true, currency: "GHS" }])
      if (path === "/bank/resolve") { const number = url.searchParams.get("account_number")!, name = names.get(number); return name ? say(200, { account_number: number, account_name: name, bank_id: 1 }) : say(422, null, "Could not resolve account name") }
      const body = text ? JSON.parse(text) : {}
      if (path === "/subaccount" && posted) { accounts.push(body); return say(201, { ...body, id: 1000 + accounts.length, subaccount_code: `ACCT_made${accounts.length}`, active: true, is_verified: false }) }
      if (path === "/transaction/initialize" && posted) {
        const reference = body.reference ?? `ref${Date.now()}${payments.size}`
        payments.set(reference, { id: Date.now() + payments.size, reference, status: "abandoned", amount: Number(body.amount), currency: body.currency, metadata: typeof body.metadata === "string" ? JSON.parse(body.metadata) : body.metadata, callback: body.callback_url, split: body.split })
        return say(200, { reference, access_code: "a", authorization_url: `https://pay.localhost:${port}/page/${reference}` })
      }
      const one = payments.get(path.match(/^\/transaction\/verify\/([\w-]+)$/)?.[1] ?? "") ?? [...payments.values()].find((p) => path === `/transaction/${p.id}`)
      if (one) return say(200, view(one))
      if (path === "/refund" && posted) {
        const of = [...payments.values()].find((p) => String(p.id) === String(body.transaction) || p.reference === body.transaction)
        if (!of) return say(404, null, "Transaction not found")
        const had = refunds.filter((r) => r.transaction === of.id).reduce((n, r) => n + r.amount, 0), amount = Number(body.amount ?? of.amount - had)
        if (had + amount > of.amount) return say(400, null, "Refund amount cannot be more than transaction amount")
        const made = { id: 9000 + refunds.length, transaction: of.id, amount, status: "processed" }; refunds.push(made); return say(200, made)
      }
      if (path === "/refund") return say(200, refunds.filter((r) => !url.searchParams.has("transaction") || String(r.transaction) === url.searchParams.get("transaction")))
      if (path === "/transaction") return say(200, [...payments.values()].filter((p) => p.status === "success").map(view))
      say(404, null, "Not here")
    })
  })
  await new Promise<void>((done) => server.listen(port, "0.0.0.0", done))
  return { payments, refunds, accounts, names, url: `http://127.0.0.1:${port}`, stop: () => { server.closeAllConnections(); return new Promise((done) => server.close(done)) } }
}
