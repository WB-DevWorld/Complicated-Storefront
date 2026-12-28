// The built shop beside the dashboard, at the addresses that the platform gives to stores, with a certificate of its own.
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer } from "node:https"
import { request } from "node:http"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { KEY, PORT } from "../start"

const SHOP = 3390, FRONT = 3391, PAY = 9922
/** For Chromium: every store's address and the payment page lead here, and the styles come from the copy running here, because the shop was built for port 3100. */
export const HOSTS = `--host-resolver-rules=MAP *.shops.test:443 127.0.0.1:${FRONT}, MAP pay.localhost:${PAY} 127.0.0.1:${FRONT}, MAP north-host.localhost:3100 127.0.0.1:${SHOP}`

/** `records`: what stands in this server's own file, beside what the dashboard publishes. */
export async function startShop(records: object[], more: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "everything-")), key = join(dir, "key.pem"), cert = join(dir, "cert.pem"), file = join(dir, "shops.json")
  execFileSync("openssl", ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=shops.test", "-addext", "subjectAltName=DNS:*.shops.test,DNS:pay.localhost"], { stdio: "ignore" })
  const front = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (req, res) => {
    const out = request({ port: req.headers.host?.startsWith("pay.") ? PAY : SHOP, host: "127.0.0.1", method: req.method, path: req.url, headers: { ...req.headers, "x-forwarded-proto": "https" } }, (r) => { res.writeHead(r.statusCode!, r.headers); r.pipe(res) })
    out.on("error", () => { res.writeHead(502); res.end() }); req.pipe(out)
  }).listen(FRONT)
  writeFileSync(file, JSON.stringify([...JSON.parse(readFileSync("../config/test.json", "utf8")), ...records]))
  let app: ChildProcess
  const halt = () => new Promise<void>((done) => { app.once("exit", () => done()); app.kill() })
  const start = async () => {
    app = spawn("node", [resolve("../.next/standalone/server.js")], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(SHOP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file,
      NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: `http://127.0.0.1:${PORT}`, SETTINGS_KEY: KEY, SETTINGS_MAY_SELL: "*", ...more } })
    for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${SHOP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
    throw new Error("The shop did not start")
  }
  await start()
  /** The shop keeps its lists of goods for five minutes. One that starts again knows new goods at once. */
  const again = async () => { await halt(); await start() }
  return { again, stop: async () => { await halt(); front.closeAllConnections(); front.close(); rmSync(dir, { recursive: true }) } }
}
