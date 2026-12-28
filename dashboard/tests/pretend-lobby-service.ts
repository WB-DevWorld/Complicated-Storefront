// AccessLobby's calls for a platform with many shops, as its contract describes them. It checks the service's signature and says what the test tells it.
import { createServer } from "node:http"
import type { AddressInfo } from "node:net"
import { exportPKCS8, generateKeyPair, jwtVerify } from "jose"

type App = Record<string, unknown> & { clientId: string; status: string }
export async function pretendLobbyService() {
  const { publicKey, privateKey } = await generateKeyPair("ES256", { extractable: true }), apps = new Map<string, App>(), calls: string[] = [], used = new Set<string>(), state = { down: false, dns: false, denied: false }
  const server = createServer(async (req, res) => {
    const parts: Buffer[] = []
    for await (const p of req) parts.push(p as Buffer)
    const text = Buffer.concat(parts).toString(), url = new URL(req.url!, "http://x"), say = (status: number, body: object) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)) }
    const no = (status: number, error: string) => say(status, { error, requestId: "r-1" })
    if (state.down) return no(503, "identity_unavailable")
    if (url.pathname === "/realms/one/protocol/openid-connect/token") {
      const form = new URLSearchParams(text)
      try {
        const { payload, protectedHeader } = await jwtVerify(form.get("client_assertion")!, publicKey, { issuer: "machine-1", subject: "machine-1", audience: issuer, algorithms: ["ES256"], maxTokenAge: 60 })
        if (protectedHeader.kid !== "key-1" || form.get("grant_type") !== "client_credentials" || form.get("client_id") !== "machine-1" || used.has(payload.jti!) || payload.exp! - payload.iat! > 60) throw new Error("refused")
        used.add(payload.jti!)
      } catch { return no(401, "invalid_client") }
      return say(200, { access_token: "pass-1", expires_in: 300 })
    }
    calls.push(`${req.method} ${url.pathname}`)
    if (req.headers.authorization !== "Bearer pass-1") return no(401, "unauthorized")
    if (state.denied) return no(403, "machine_access_denied")
    const [, id, check] = /^\/v1\/platform-applications(?:\/([a-z0-9_-]+)(\/check-address)?)?$/.exec(url.pathname) ?? [], show = (a: App, more = {}) => say(200, { contract: "accesslobby.platform-application.v0.1", ...more, application: a })
    if (!id) {
      const wish = JSON.parse(text) as App, had = apps.get(wish.clientId)
      if (had) return Object.entries(wish).every(([k, v]) => had[k] === v) ? show(had, { created: false }) : no(409, "client_id_taken")
      const made = { id: "a-1", ...wish, status: "address_proof_needed", backchannelLogoutUri: null, addressProof: { type: "TXT", host: `_accesslobby-verify.${new URL(String(wish.redirectUri)).hostname}`, value: "accesslobby=abc", verifiedAt: null } }
      apps.set(wish.clientId, made); return show(made, { created: true })
    }
    const app = apps.get(id)
    if (!app) return no(404, "platform_application_not_found")
    if (check) { if (app.status !== "address_proof_needed") return no(409, "application_verification_unavailable"); if (!state.dns) return no(409, "origin_proof_missing"); app.status = "in_review" }
    return show(app)
  })
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done))
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`, issuer = `${base}/realms/one`
  return { apps, calls, state, stop: () => server.close(),
    settings: { SHOP_ACCOUNTS: JSON.stringify({ issuer, api: base, website: "https://www.example.com", clientId: "machine-1", kid: "key-1" }), SHOP_ACCOUNTS_KEY: await exportPKCS8(privateKey) } }
}
