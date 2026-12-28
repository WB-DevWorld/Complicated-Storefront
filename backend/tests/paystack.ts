// A pretend Paystack, for accounts only. Written from its documentation on 28 December 2026: nobody has tried it with a test key.
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"

export const PAYSTACK_KEY = "sk_test_onlyhere"
export async function pretendPaystack() {
  const state = { away: false, refuses: false, names: new Map<string, string>(), made: [] as Record<string, any>[], asked: [] as string[] }
  const server = createServer((request, response) => {
    let text = ""
    request.on("data", (d) => { text += d }).on("end", () => {
      const url = new URL(request.url!, "http://paystack"), say = (status: number, body: object) => { response.writeHead(status, { "content-type": "application/json" }); response.end(JSON.stringify(body)) }
      state.asked.push(`${request.method} ${url.pathname}`)
      if (state.away) return say(502, { status: false, message: "Bad gateway" })
      if (request.headers.authorization !== `Bearer ${PAYSTACK_KEY}`) return say(401, { status: false, message: "Invalid key" })
      if (url.pathname === "/bank") return say(200, { status: true, message: "Banks retrieved", data: [{ id: 1, name: "Hill Bank", code: "230100", type: "ghipss", active: true, currency: "GHS" }, { id: 2, name: "Yellow Money", code: "MTN", type: "mobile_money", active: true, currency: "GHS" }, { id: 3, name: "Gone Bank", code: "9", type: "ghipss", active: false }] })
      if (url.pathname === "/bank/resolve") {
        const name = state.names.get(url.searchParams.get("account_number")!)
        return name ? say(200, { status: true, message: "Account number resolved", data: { account_number: url.searchParams.get("account_number"), account_name: name, bank_id: 1 } }) : say(422, { status: false, message: `Could not resolve account name for ${url.searchParams.get("account_number")}` })
      }
      if (url.pathname === "/subaccount" && request.method === "POST") {
        if (state.refuses) return say(400, { status: false, message: "Account details are invalid" })
        state.made.push(JSON.parse(text)); const n = state.made.length
        return say(201, { status: true, message: "Subaccount created", data: { ...JSON.parse(text), id: 1000 + n, subaccount_code: `ACCT_made${n}`, active: true, is_verified: false } })
      }
      say(404, { status: false, message: "Not here" })
    })
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  return { state, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, stop: () => new Promise((done) => server.close(done)) }
}
