/** What the scale tests share: starting and stopping programs, a Postgres of their own, and what each of them used. Linux only. */
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { chmodSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { request } from "node:http"
import { cpus, loadavg, tmpdir, totalmem } from "node:os"
import { join } from "node:path"

export const pause = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const at = (list: number[], part: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0
export const machine = () => `Node ${process.version}, ${cpus()[0]?.model}, ${cpus().length} cores, ${Math.round(totalmem() / 2 ** 30)} GB`

// ---- What a program used ----
const TICKS = Number(execFileSync("getconf", ["CLK_TCK"]))
/** Processor seconds of a program since it began. */
export function cpuOf(pid: number) { const x = readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1]!.split(" "); return (Number(x[11]) + Number(x[12])) / TICKS }
/** Memory of a program in MB: now, and the most so far. */
export function memoryOf(pid: number) { const s = readFileSync(`/proc/${pid}/status`, "utf8"), of = (name: string) => Math.round(Number(new RegExp(`${name}:\\s+(\\d+)`).exec(s)?.[1] ?? 0) / 1000); return { now: of("VmRSS"), most: of("VmHWM") } }
const worked = () => { const [, ...x] = readFileSync("/proc/stat", "utf8").split("\n")[0]!.split(/\s+/).map(Number); return (x[0]! + x[1]! + x[2]! + x[5]! + x[6]!) / TICKS }
/** Processor seconds that each named program used meanwhile, and how many cores everything else on this computer kept busy: other work makes the times worse. */
export async function watch<T>(programs: Record<string, number>, work: () => Promise<T>) {
  const used = () => Object.fromEntries(Object.entries(programs).map(([k, pid]) => [k, cpuOf(pid)])), before = used(), all = worked(), began = performance.now()
  const result = await work(), seconds = (performance.now() - began) / 1000, cpu = Object.fromEntries(Object.entries(used()).map(([k, s]) => [k, s - before[k]!]))
  return { result, seconds, cpu, others: Math.max(0, (worked() - all - Object.values(cpu).reduce((a, b) => a + b, 0)) / seconds), load: loadavg()[0]! }
}

// ---- Programs ----
const running = new Set<ChildProcess>()
export type Program = { pid: number; /** What it wrote to its error log. */ log: () => string; /** Null while it runs. */ ended: () => string | null; stop: () => Promise<void> }
/** Starts a program, and waits until `ready` answers. */
export async function program(args: string[], env: Record<string, string>, ready?: string): Promise<Program> {
  const child = spawn("node", args, { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, NODE_ENV: "production", ...env } })
  let said = "", over: string | null = null
  running.add(child); child.stderr!.on("data", (x) => { said = (said + x).slice(-20_000) })
  const gone = new Promise<void>((r) => child.once("exit", (code, signal) => { over = String(signal ?? code); running.delete(child); r() }))
  const it: Program = { pid: child.pid!, log: () => said, ended: () => over, stop: async () => { if (!over) child.kill(); const hard = setTimeout(() => child.kill("SIGKILL"), 10_000); await gone; clearTimeout(hard) } }
  for (let i = 0; ready && i < 300; i++) { if (over) break; try { if ((await fetch(ready)).status < 500) return it } catch { /* not up yet */ } await pause(100) }
  if (!ready) return it
  await it.stop(); throw new Error(`${args[0]} did not start: ${said.slice(-2000)}`)
}
process.on("exit", () => { for (const c of running) c.kill("SIGKILL") })
/** Runs a program to its end and reads the one line of JSON it says. */
export const answerOf = <T>(args: string[]) => new Promise<T>((done, failed) => {
  const child = spawn("node", args, { stdio: ["ignore", "pipe", "inherit"] }); let said = ""
  running.add(child); child.stdout.on("data", (x) => (said += x)); child.once("exit", (code) => { running.delete(child); if (code) failed(new Error(`${args[0]} ended with ${code}`)); else done(JSON.parse(said)) })
})

// ---- The built shop ----
export const MEDUSA = 3400, FIRST = 3410
export type Sent = { asked: number; served: number; /** Asked to come back later, by src/lib/pressure.ts. */ turned: number; /** Served in a second or less. */ within: number; wrong: Record<string, number>; /** How far the asking program fell behind its own plan, in ms. */ latest: number; kb: number; seconds: number; p50: number; p95: number; p99: number; kinds: Record<string, { p50: number; p95: number; p99: number }> }
/** Some copies of the built shop, all with the same `shops` made-up shops that sell `each` products, and a pretend Medusa that takes `ms`. `heap`: what the image allows a copy for its own objects, in MB. SHOP_OPTIONS adds words for Node, such as --cpu-prof. */
export async function manyShops({ shops, each, copies = 1, heap = 256, ms = 30, more = {} }: { shops: number; each: number; copies?: number; heap?: number; ms?: number; /** Further settings of the shop's server. */ more?: Record<string, string> }) {
  if (!existsSync(".next/standalone/server.js")) throw new Error("Build the shop first: pnpm build")
  const folder = mkdtempSync(join(tmpdir(), "load-shops-")), file = join(folder, "shops.json"), brand = { primary: "#1246AB", accent: "#C77700", header: "#1246AB" }
  writeFileSync(file, JSON.stringify(Array.from({ length: shops }, (_, i) => ({ id: `load-${i}`, name: `Shop ${i}`, publicOrigin: `http://load-${i}.example`, publicPath: "", hosts: [`load-${i}.example`], medusa: { urlEnv: "MEDUSA_URL", publishableKeyEnv: `LOAD_${i}_MEDUSA_KEY` }, defaultLanguage: "en", languages: ["en"], brand }))))
  const medusa = await program(["tests/scale/pretend.mjs", JSON.stringify({ port: MEDUSA, each, ms })], {}, `http://127.0.0.1:${MEDUSA}/counts`), keys = Object.fromEntries(Array.from({ length: shops }, (_, i) => [`LOAD_${i}_MEDUSA_KEY`, `pk_${i}`]))
  const ports = Array.from({ length: copies }, (_, i) => FIRST + i), running: Program[] = []
  const stop = async () => { await Promise.all([medusa, ...running].map((p) => p.stop())); rmSync(folder, { recursive: true, force: true }) }
  // The settings of the image (Dockerfile), and nothing of the platform's: no dashboard and no back end.
  try { for (const port of ports) running.push(await program([".next/standalone/server.js"], { ...keys, PORT: String(port), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: file, MEDUSA_URL: `http://127.0.0.1:${MEDUSA}`, SESSION_SECRET: "test-only", ADDRESS_FROM: "router", NODE_OPTIONS: `--max-old-space-size=${heap} ${process.env.SHOP_OPTIONS ?? ""}`, MALLOC_ARENA_MAX: "2", ...more }, `http://127.0.0.1:${port}/healthz`)) } catch (error) { await stop(); throw error }
  /** How often Medusa was asked for each kind of thing since the last time. */
  const counts = async () => (await (await fetch(`http://127.0.0.1:${MEDUSA}/counts`)).json()) as Record<string, number>
  const send = (o: { rate: number; seconds: number; visited: number; fresh: number; only?: string }) => answerOf<Sent>(["tests/scale/send.mjs", JSON.stringify({ ports, each, ...o })])
  /** One page of one shop, by a visitor who was here before. */
  const page = async (shop: number, path: string, port = FIRST) => new Promise<{ status: number; body: string; ms: number }>((done) => {
    const began = performance.now(), end = (status: number, body = "") => done({ status, body, ms: performance.now() - began })
    const r = request({ host: "127.0.0.1", port, path: `/gh/en${path}`, headers: { host: `load-${shop}.example`, cookie: `sf_load-${shop}_waited=1`, "user-agent": "Mozilla/5.0" } }, (a) => { let body = ""; a.on("data", (x) => (body += x)); a.on("end", () => end(a.statusCode!, body)); a.on("error", () => end(0)) })
    r.setTimeout(120_000, () => r.destroy()); r.on("error", () => end(0)); r.end()
  })
  return { medusa, copies: running, counts, send, page, stop }
}

// ---- Postgres ----
/** An empty Postgres in a new folder, with its usual settings, gone after `stop`. Never the one that other tests use. Its programs run as `postgres` when we are root, which it refuses. */
export function postgres(port = Number(process.env.PG_PORT ?? 5560)) {
  const versions = "/usr/lib/postgresql", bin = process.env.PG_BIN ?? join(versions, readdirSync(versions).sort((a, b) => Number(b) - Number(a))[0]!, "bin"), folder = mkdtempSync(join(tmpdir(), "load-postgres-")), root = process.getuid?.() === 0
  const run = (name: string, ...args: string[]) => root ? execFileSync("runuser", ["-u", "postgres", "--", join(bin, name), ...args], { cwd: "/", stdio: "pipe" }) : execFileSync(join(bin, name), args, { cwd: "/", stdio: "pipe" })
  if (root) { execFileSync("chown", ["postgres", folder]); chmodSync(folder, 0o700) }
  run("initdb", "-D", join(folder, "data"), "-U", "postgres", "-A", "trust", "-E", "UTF8", "--locale=C.UTF-8")
  run("pg_ctl", "-D", join(folder, "data"), "-w", "-l", join(folder, "log"), "-o", `-p ${port} -k ${folder} -c listen_addresses=127.0.0.1`, "start")
  const pid = Number(readFileSync(join(folder, "data", "postmaster.pid"), "utf8").split("\n")[0])
  /** Processor seconds of all its programs, those that ended included. */
  const cpu = () => { const kids = readdirSync("/proc").filter((p) => /^\d+$/.test(p)).filter((p) => { try { return readFileSync(`/proc/${p}/stat`, "utf8").split(") ")[1]!.split(" ")[1] === String(pid) } catch { return false } })
    const x = readFileSync(`/proc/${pid}/stat`, "utf8").split(") ")[1]!.split(" "); return (Number(x[13]) + Number(x[14])) / TICKS + [pid, ...kids.map(Number)].reduce((n, p) => { try { return n + cpuOf(p) } catch { return n } }, 0) }
  const stop = () => { run("pg_ctl", "-D", join(folder, "data"), "-m", "immediate", "-w", "stop"); rmSync(folder, { recursive: true, force: true }) }
  return { url: `postgres://postgres@127.0.0.1:${port}/postgres`, owner: `postgres://load@127.0.0.1:${port}/load`, cpu, stop }
}
