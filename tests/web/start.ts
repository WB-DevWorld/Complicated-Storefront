import { type ChildProcess, spawn } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"
import { type IncomingHttpHeaders, request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect } from "vitest"
import { edge } from "./edge.mjs"
import { medusa } from "./medusa.mjs"

export const APP = 3100, FRONT = 4000, BACK = 4900
export const site = "http://company.localhost:4000"

/** The two test shops, and one for each design they don't show, in one file for the app. */
export function testShops() {
  const file = join(tmpdir(), `test-shops-${process.pid}.json`), read = (name: string) => JSON.parse(readFileSync(`config/${name}.json`, "utf8"))
  writeFileSync(file, JSON.stringify([...read("test"), ...read("test-designs")]))
  return file
}

/** The built app, a website in front of it and a pretend Medusa, or the real one given. Other test folders may use this too. */
export async function startShop(real?: { url: string; key: string }) {
  const back = medusa(BACK, "http://pay.localhost:9922")
  const front = edge({ port: FRONT, to: APP, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  const app: ChildProcess = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: testShops(),
    MEDUSA_URL: real?.url ?? `http://127.0.0.1:${BACK}`, NORTH_KEY: real?.key ?? "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only" } })
  const stop = () => { app.kill(); front.close(); back.server.close() }
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return { back, stop } } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  stop()
  throw new Error("The app did not start")
}

/** A browser's cookies, and nothing else of a browser. */
export function visitor() {
  const jar = new Map<string, string>()
  return async (path: string, form?: Record<string, string>, more: { origin?: string; port?: number; host?: string; ip?: string } = {}) => {
    const url = new URL(path, site)
    const headers: Record<string, string> = { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    if (more.host) headers.host = more.host
    if (more.ip) headers["x-client-ip"] = more.ip
    if (form) headers.origin = more.origin ?? site
    return new Promise<{ status: number; to?: string; body: string; headers: IncomingHttpHeaders }>((done, fail) => {
      const data = form && new URLSearchParams(form).toString()
      const r = request({ host: "127.0.0.1", port: more.port ?? FRONT, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { ...headers, ...(data ? { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
        for (const c of res.headers["set-cookie"] ?? []) { const [pair = ""] = c.split(";"); const cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)); expect(c).toMatch(/Path=\/shop/) }
        let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location, body, headers: res.headers }))
      })
      r.on("error", fail); r.end(data)
    })
  }
}
