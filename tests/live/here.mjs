// The built app with one or more shops, a pretend Medusa and the website in front, for the tests that sign in on a real AccessLobby.
import { execFileSync, spawn } from "node:child_process"
import { createHash, generateKeyPairSync, X509Certificate } from "node:crypto"
import { cpSync, readFileSync, writeFileSync } from "node:fs"
import https from "node:https"
import http from "node:http"
import { join } from "node:path"
import { customers } from "../web/customers.mjs"
import { medusa } from "../web/medusa.mjs"

const APP = 3120, FRONT = 4020, BACK = 4921, CUSTOMERS = 4922

/** All on this computer. Gives the browser what it needs to find the shops. They are at the first one's address, or with a `door` (src/lib/door.ts) each at its own. `running` gets what must be stopped. */
export async function shopsHere({ shops, door, real, keyFile, running, dir }) {
  const hosts = [...new Set([...(door ? [door.address] : []), ...shops.map((s) => s.publicOrigin)].map((a) => new URL(a).hostname))], [host] = hosts, file = (name) => join(dir, name)
  // A certificate for this run. The browser trusts this one key only, and checks AccessLobby's as usual.
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes", "-days", "1", "-subj", `/CN=${host}`, "-addext", `subjectAltName=${hosts.map((h) => `DNS:${h}`)}`, "-keyout", file("key.pem"), "-out", file("cert.pem")], { stdio: "ignore" })
  const cert = readFileSync(file("cert.pem"))
  const spki = createHash("sha256").update(new X509Certificate(cert).publicKey.export({ type: "spki", format: "der" })).digest("base64")

  const shop = JSON.parse(readFileSync("config/test-accounts.json", "utf8"))[0]
  writeFileSync(file("shops.json"), JSON.stringify(shops.map((s) => ({ ...shop, ...s, hosts: [door ? new URL(s.publicOrigin).host : `shop.localhost:${APP}`], ...(real ? { payments: [{ provider: "pp_momo_momo", label: { en: "Test", fr: "Test" } }] } : {}) }))))
  const key = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const back = medusa(BACK, "http://pay.localhost:9922"), buyers = customers(CUSTOMERS, BACK, key.publicKey)
  running.push(() => back.server.close(), () => buyers.server.close())

  const front = https.createServer({ key: readFileSync(file("key.pem")), cert }, (req, res) => {
    const out = http.request({ port: APP, host: "127.0.0.1", method: req.method, path: req.url, headers: { ...req.headers, host: door ? req.headers.host : `shop.localhost:${APP}`, "x-edge-key": "test-only-edge-key" } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() })
    req.pipe(out)
  }).listen(FRONT)
  running.push(() => front.close())

  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true })
  const app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", ...(process.env.HTTPS_PROXY ? { NODE_USE_ENV_PROXY: "1" } : {}), PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file("shops.json"),
    MEDUSA_URL: real?.url ?? `http://127.0.0.1:${CUSTOMERS}`, EAST_KEY: real?.publishableKey ?? "pk_east", EAST_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", ...(door ? { SIGN_IN_DOOR: JSON.stringify(door), SIGN_IN_DOOR_SECRET: "test-only-door-secret-test-only-door-secret" } : {}), EAST_CUSTOMER_KEY: real ? readFileSync(keyFile, "utf8") : key.privateKey.export({ type: "pkcs8", format: "pem" }).toString() } })
  running.push(() => app.kill())
  for (let i = 0; ; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) break } catch { /* not up yet */ } if (i > 100) throw new Error("The app did not start"); await new Promise((r) => setTimeout(r, 200)) }

  return [`--host-resolver-rules=${hosts.map((h) => `MAP ${h}:443 127.0.0.1:${FRONT}`)}`, `--ignore-certificate-errors-spki-list=${spki}`]
}
