// A pretend AccessLobby: the sign-in service and its API, with just what AccessLobby's kit asks for.
// It answers for whoever `state.person` is. The shapes follow their integration contract v0.1.
import { generateKeyPairSync, randomUUID } from "node:crypto"
import http from "node:http"
import { exportJWK, SignJWT } from "jose"

export async function accessLobby(port, clientId) {
  const base = `http://127.0.0.1:${port}`, issuer = `${base}/realms/one`, keys = generateKeyPairSync("rsa", { modulusLength: 2048 })
  const jwks = { keys: [{ ...(await exportJWK(keys.publicKey)), kid: "k", alg: "RS256", use: "sig" }] }
  const person = (name, more = {}) => ({ id: randomUUID(), name, email: `${name.split(" ")[0].toLowerCase()}@example.test`, verified: true, ...more })
  // `ago`: how many seconds before now somebody who isn't asked typed their password. Typing it now takes a second.
  // `proves`: whether the person types a password. Left out, only when the app asks for it, as with a sign-in shared by several shops.
  /** @type {{ down: boolean, person: ReturnType<typeof person>, refuse: string | null, organization: object | null, ended: Set<string>, codes: Map<string, any>, receipts: Map<string, string>, life: number, grace: number, ago: number, people?: Record<string, any>, proves?: boolean }} */
  const state = { down: false, person: person("Ama Test"), refuse: null, organization: null, ended: new Set(), codes: new Map(), receipts: new Map(), life: 900, grace: 90, ago: 3600 }
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const url = new URL(req.url, base), form = new URLSearchParams(raw)
    const send = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    if (state.down) return req.socket.destroy()
    if (url.pathname.endsWith("/.well-known/openid-configuration")) return send({ issuer, authorization_endpoint: `${issuer}/auth`, token_endpoint: `${issuer}/token`, jwks_uri: `${issuer}/certs`, end_session_endpoint: `${issuer}/logout` })
    if (url.pathname.endsWith("/certs")) return send(jwks)
    if (url.pathname.endsWith("/token")) {
      const flow = state.codes.get(form.get("code")); state.codes.delete(form.get("code"))
      if (!flow || flow.redirect !== form.get("redirect_uri")) return send({ error: "invalid_grant" }, 400)
      const p = flow.person, at = Math.floor(Date.now() / 1000)
      const token = (o) => new SignJWT({ sub: `s-${p.id}`, sid: "sid", azp: flow.client, auth_time: flow.proved ? at + 1 : at - state.ago, ...o }).setProtectedHeader({ alg: "RS256", kid: "k" }).setIssuer(issuer).setIssuedAt(at).setExpirationTime(at + state.life).sign(keys.privateKey)
      return send({ id_token: await token({ aud: flow.client, nonce: flow.nonce, email: p.email, email_verified: p.verified, name: p.name }), access_token: await token({ aud: "accesslobby-api", p: p.id }) })
    }
    // Its own pages, for the live tests to be rehearsed on. `state.people` names who has which email.
    const html = (o) => { res.writeHead(200, { "content-type": "text/html" }); res.end(`<!doctype html><form method="post">${o}<button type="submit">Go on</button></form>`) }
    if (url.pathname.endsWith("/auth")) {
      const who = form.get("username") ?? /who=([^;]+)/.exec(req.headers.cookie ?? "")?.[1], person = state.people?.[who]
      if (person) { state.person = person; res.writeHead(303, { location: approve(url.href), "set-cookie": `who=${who}; Path=/` }); return res.end() }
      return html('<input name="username"><input name="password" type="password">')
    }
    if (url.pathname.endsWith("/logout")) {
      if (req.method === "POST") { const back = new URL(url.searchParams.get("post_logout_redirect_uri")); if (url.searchParams.has("state")) back.searchParams.set("state", url.searchParams.get("state")); res.writeHead(303, { location: back.href, "set-cookie": "who=; Path=/; Max-Age=0" }); return res.end() }
      return html("Sign out?")
    }
    const bearer = req.headers.authorization?.startsWith("Bearer ") ? JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")) : null
    if (url.pathname === "/v1/application-entry") return state.refuse ? send({ error: state.refuse, requestId: "r1" }, 403) : send({ contract: "accesslobby.app-entry.v0.1", clientId: bearer.azp, admitted: true, applicationId: randomUUID() })
    if (url.pathname === "/v1/me") {
      const receipt = randomUUID().replaceAll("-", "").padEnd(43, "x"); state.receipts.set(receipt, bearer.p)
      return send({ contract: "accesslobby.identity.v0.1", person: { id: bearer.p, status: "active" }, peerSession: { contract: "accesslobby.peer-session.v0.1", receipt, expiresAt: bearer.exp, checkAfterSeconds: 1, offlineGraceSeconds: state.grace } })
    }
    if (url.pathname === "/v1/my-organizations") return send({ contract: "accesslobby.memberships.v0.3", person: { id: bearer.p }, choice: { state: state.organization ? "chosen" : "not_chosen", path: `/apps/connected/${clientId}/organization` }, organizations: state.organization ? [state.organization] : [] })
    const receipt = req.headers.authorization?.replace("PeerSession ", "")
    if (url.pathname === "/v1/peer-sessions/status") return state.receipts.has(receipt) ? send({ contract: "accesslobby.peer-session.v0.1", active: !state.ended.has(receipt), expiresAt: 0, checkAfterSeconds: 1 }) : send({ error: "invalid_peer_session" }, 401)
    if (url.pathname === "/v1/peer-sessions/end") { state.ended.add(receipt); return send({ contract: "accesslobby.peer-session.v0.1", active: false, ended: true }) }
    send({ error: "not_found" }, 404)
  }).listen(port)
  /** What the person's browser does at the sign-in page: it comes back with a code. */
  const approve = (to) => {
    const asked = new URL(to).searchParams, code = randomUUID()
    state.codes.set(code, { person: state.person, nonce: asked.get("nonce"), redirect: asked.get("redirect_uri"), client: asked.get("client_id") ?? clientId, proved: state.proves ?? ["login", "create"].includes(asked.get("prompt") ?? "") })
    return `${asked.get("redirect_uri")}?${new URLSearchParams({ code, state: asked.get("state") })}`
  }
  return { state, server, person, approve, asked: (to) => new URL(to).searchParams }
}
