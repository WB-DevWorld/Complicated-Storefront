// The built dashboard with a real database and a pretend AccessLobby.
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { resolve } from "node:path"
import { accessLobby } from "../../tests/web/accesslobby.mjs"

const place = Number(process.env.VITEST_POOL_ID ?? 1) // test files run side by side
const base = Number(process.env.TEST_PORT ?? 3290)
export const PORT = base + place, LOBBY = base + 1000 + place, ORIGIN = `http://localhost:${PORT}`, KEY = "test-only-settings"
const server = process.env.TEST_DATABASE_URL ?? "postgres://postgres@127.0.0.1:5544/postgres"

const until = async (address: string, what: string) => {
  for (let i = 0; i < 200; i++) { try { if ((await fetch(address)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error(`${what} did not start`)
}
/**
 * With TEST_BACKEND=1 the built back end stands beside the dashboard and keeps what customers ask and reads the orders, so that the same
 * tests hold for both ways. `sql` then asks its database, in the tables of that area.
 */
async function backEnd(database: string, extra: Record<string, string>) {
  const url = new URL(server), port = PORT + 4000, key = "test-only-service-test-only-service"; url.pathname = `/${database}`
  const root = (line: string) => execFileSync("psql", [server, "-qc", line], { stdio: ["ignore", "ignore", "inherit"] })
  root(`create database ${database}`)
  const env = { ...process.env, ...extra, DATABASE_URL: url.href, PORT: String(port), HOSTNAME: "127.0.0.1", BACKEND_KEY: key, WORKER: "inside" }
  // Roles belong to the whole server, and test files side by side make the same ones.
  for (let i = 0; ; i++) { try { execFileSync("node", ["dist/migrate.js"], { cwd: "../backend", env, stdio: i < 9 ? "ignore" : "inherit" }); break } catch (error) { if (i === 9) throw error; await new Promise((r) => setTimeout(r, 300)) } }
  let app: ChildProcess
  const starts = async () => { app = spawn("node", ["dist/main.js"], { cwd: "../backend", env, stdio: "inherit" }); await until(`http://127.0.0.1:${port}/healthz`, "The back end") }
  const away = () => new Promise<void>((done) => { app.once("exit", () => done()); app.kill() })
  await starts()
  const stop = async () => { await away(); root(`drop database ${database} with (force)`) }
  return { settings: { BACKEND_URL: `http://127.0.0.1:${port}`, BACKEND_KEY: key, BACKEND_PARTS: "service orders" }, starts, away, stop, sql: (line: string) => execFileSync("psql", [url.href, "-qAtc", `set search_path = service; ${line}`], { encoding: "utf8" }).trim().split("\n") }
}

/** `extra`: more settings. Change them and call `nextDay` to start again with the new ones. `beside`: with the back end. */
export async function startDashboard(extra: Record<string, string> = {}, beside = Boolean(process.env.TEST_BACKEND)) {
  const lobby = await accessLobby(LOBBY, "dashboard-test")
  const owner = lobby.person("Efua Owner")
  const database = `dashboard_test_${process.pid}_${place}`
  const sql = (line: string) => execFileSync("psql", [server, "-qc", line], { stdio: ["ignore", "ignore", "inherit"] })
  sql(`create database ${database}`)
  const url = new URL(server); url.pathname = `/${database}`
  const back = beside ? await backEnd(`${database}_back`, { OWNER_PERSON_ID: owner.id, ...extra }) : null
  let app: ChildProcess, log = ""
  const start = async () => {
    app = spawn("node", [".next/standalone/dashboard/server.js"], { stdio: ["inherit", "pipe", "pipe"], env: { ...process.env, NODE_ENV: "production", DOMAIN_SECONDS: "0", PORT: String(PORT), HOSTNAME: "0.0.0.0", DATABASE_URL: url.href,
      DASHBOARD_ORIGIN: ORIGIN, DASHBOARD_SECRET: "test-only-test-only-test-only-test-only", OWNER_PERSON_ID: owner.id, SETTINGS_KEY: KEY, PREVIEW_ORIGIN: "http://localhost:3390", IMPORT_FILE: resolve("../config/test.json"),
      ACCESSLOBBY_ISSUER: `http://127.0.0.1:${LOBBY}/realms/one`, ACCESSLOBBY_API: `http://127.0.0.1:${LOBBY}`, ACCESSLOBBY_CLIENT_ID: "dashboard-test", ...back?.settings, ...extra } })
    for (const [from, to] of [[app.stdout!, process.stdout], [app.stderr!, process.stderr]] as const) from.on("data", (words) => { log += words; to.write(words) })
    await until(`${ORIGIN}/healthz`, "The dashboard")
  }
  await start()
  // Next waits for every open connection before it ends, also for one that an open browser keeps ready and never uses.
  // As on a server, it is ended after a while.
  const halt = () => new Promise<void>((done) => { const end = setTimeout(() => app.kill("SIGKILL"), 5000); app.once("exit", () => { clearTimeout(end); done() }); app.kill() })

  /** Signs a person in the way a browser does, and returns how they call the dashboard. */
  async function signIn(person: typeof owner) {
    const jar = new Map<string, string>()
    const go = async (path: string, init: RequestInit = {}) => {
      const answer = await fetch(new URL(path, ORIGIN), { redirect: "manual", ...init, headers: { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; "), origin: ORIGIN, ...(typeof init.body === "string" ? { "content-type": "application/json" } : {}), ...init.headers } })
      for (const c of answer.headers.getSetCookie()) { const [pair = ""] = c.split(";"), cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)) }
      return answer
    }
    lobby.state.person = person
    const asked = await go("/auth/sign-in?returnTo=/admin")
    await go(lobby.approve(asked.headers.get("location")!))
    const call = async (method: string, path: string, body?: object, headers?: Record<string, string>) => {
      const answer = await go(`/api${path}`, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) })
      const text = await answer.text()
      return { status: answer.status, body: text ? JSON.parse(text) : null }
    }
    const upload = async (shop: number, title: string, file: Buffer, name = "Our Banner.PNG", type = "image/png") => {
      const form = new FormData()
      form.set("file", new File([new Uint8Array(file)], name, { type })); form.set("_payload", JSON.stringify({ shop, title }))
      const answer = await go("/api/pictures", { method: "POST", body: form })
      return { status: answer.status, body: await answer.json().catch(() => null) }
    }
    return { go, call, jar, upload }
  }
  const stop = async () => { await halt(); await back?.stop(); lobby.server.close(); sql(`drop database ${database}`) }
  /** What the database itself says, a line for each row. */
  const ask = (query: string) => execFileSync("psql", [url.href, "-Atc", query], { encoding: "utf8" }).trim().split("\n")
  /** The daily cleaning runs with the first batch after a start. */
  const nextDay = async () => { await halt(); await start() }
  /** The same about what customers ask, wherever it is kept. */
  const kept = back?.sql ?? ask
  return { lobby, owner, signIn, stop, sql: ask, kept, back, nextDay, /** What the dashboard has written into its log. */ log: () => log }
}
export const published = async (headers: Record<string, string> = {}) => {
  const answer = await fetch(`${ORIGIN}/published`, { headers: { authorization: `Bearer ${KEY}`, ...headers } })
  return { status: answer.status, tag: answer.headers.get("etag"), body: answer.status === 200 ? await answer.json() : null }
}
