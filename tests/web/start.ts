import { type ChildProcess, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { type IncomingHttpHeaders, request } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { expect } from "vitest"
import { edge } from "./edge.mjs"
import { lists } from "./lists.mjs"
import { medusa } from "./medusa.mjs"

export const APP = 3100, FRONT = 4000, BACK = 4900, MAIL = 4960
export const site = "http://company.localhost:4000"

/** The shops to test with: the two usual ones, and one for each design they don't show. The first has a newsletter. DESIGN=volt gives the first one that design, and a home page that opens with two banners and says a few things about the shop. */
export function shopsFile({ design = process.env.DESIGN, list = 7, content, record, support }: { design?: string; list?: number; content?: object; record?: object; support?: string } = {}) {
  const read = (name: string) => JSON.parse(readFileSync(`config/${name}.json`, "utf8"))
  const shops = [...read("test"), ...read("test-designs")], banner = (en: string) => ({ title: { en }, text: { en: "For home and work" }, button: { label: { en: `See ${en.toLowerCase()}` }, to: "/products" } })
  shops[0].newsletter = { urlEnv: "NEWSLETTER_URL", keyEnv: "NEWSLETTER_KEY", list, from: "news@north.test", dailyLimit: 20 }
  Object.assign(shops[0], record)
  if (support) shops[0].brand.email = support
  if (design) {
    Object.assign(shops[0].brand, { design, phone: "+233 20 000 0000", tagline: { en: "Delivered to your door." } })
    shops[0].content = { home: [{ kind: "banners", banners: [banner("Paint"), banner("Tools")] }, { kind: "promises", promises: [{ icon: "delivery", title: { en: "Test delivery" }, text: { en: "How this shop sends goods" }, to: "/products" }, { icon: "payment", title: { en: "Test payment" }, text: { en: "How customers pay here" } }, { icon: "brands", title: { en: "Test brands" } }] }, { kind: "newest" }, { kind: "shelves" }, { kind: "banners", banners: [banner("Pumps"), banner("Lamps")] }, { kind: "categories" }, ...(content ? [{ kind: "articles", title: { en: "Good to know" } }] : [])] }
    // This one draws rows behind the newest products as tabs, and two banners beside the products of a category.
    if (design === "market") shops[0].content.home.splice(3, 0, { kind: "collection", handle: "best" }, { kind: "banners", banners: [{ ...banner("Walls"), button: { label: { en: "See walls" }, to: "/categories/paint" } }, banner("Advice")] })
  }
  Object.assign((shops[0].content ??= {}), content)
  const file = join(mkdtempSync(join(tmpdir(), "shops-")), "shops.json")
  writeFileSync(file, JSON.stringify(shops))
  return file
}
/** Four articles: with a picture and an author, plain, only in English, and one whose day has not come. */
export async function someArticles() {
  const bytes = await sharp({ create: { width: 1200, height: 750, channels: 3, background: "#9db4c0" } }).webp().toBuffer(), hash = createHash("sha256").update(bytes).digest("hex")
  mkdirSync(join(tmpdir(), "shop-pictures"), { recursive: true }); writeFileSync(join(tmpdir(), "shop-pictures", hash), bytes)
  const text = (words: string) => [{ kind: "heading", level: 2, text: [{ text: "First things first" }] }, { kind: "paragraph", text: [{ text: words }, { text: " See what we sell", to: "/products" }, { text: "." }] }]
  return { articles: [
    { name: "choose-a-brush", title: { en: "How to choose a paint brush", fr: "Bien choisir son pinceau" }, description: { en: "Which brush suits which paint and which wall, and how to keep it clean for the next room.", fr: "Quel pinceau pour quelle peinture et quel mur, et comment le garder propre pour la suite." }, picture: { src: `own:///${hash}/1200x750/brush.webp`, alt: { en: "A brush" } }, author: "A. Writer", date: "2026-03-02T09:00:00.000Z", updated: "2026-04-05T09:00:00.000Z", body: { en: text("A wide brush covers a wall quickly."), fr: text("Un pinceau large couvre vite un mur.") } },
    { name: "store-paint", title: { en: "Keeping leftover paint for later" }, date: "2026-02-01T09:00:00.000Z", body: { en: text("Close the tin well, turn it over for a moment and write the room on the lid.") } },
    { name: "wash-a-wall", title: { en: "Washing a wall before painting it" }, date: "2026-01-01T09:00:00.000Z", body: { en: text("Paint holds on a clean wall. Water and a little soap are enough for most of them.") } },
    { name: "not-yet", title: { en: "News that has to wait" }, date: "2099-01-01T09:00:00.000Z", body: { en: text("Later.") } },
  ] }
}
/** The built app, a website in front of it and a pretend Medusa, or the real one given. Other test folders may use this too. */
export async function startShop({ real, news, design, content, record, support, env }: { real?: { url: string; key: string }; news?: { url: string; key: string; list: number }; design?: string; content?: object; /** Goes into the first shop's record. */ record?: object; /** The first shop's own email address. */ support?: string; env?: Record<string, string> } = {}) {
  const back = medusa(BACK, "http://pay.localhost:9922"), mail = lists(MAIL)
  const front = edge({ port: FRONT, to: APP, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  const app: ChildProcess = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "inherit", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: shopsFile({ design, list: news?.list, content, record, support }),
    MEDUSA_URL: real?.url ?? `http://127.0.0.1:${BACK}`, NORTH_KEY: real?.key ?? "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", CATALOGUE_SECONDS: "0", NEWSLETTER_KEY: news?.key ?? "test-only-mail-key", NEWSLETTER_URL: news?.url ?? `http://127.0.0.1:${MAIL}`, ...env } })
  let errors = ""
  app.stderr!.on("data", (part: Buffer) => { process.stderr.write(part); errors += part })
  // The next shop needs the same ports, so whoever starts one waits for this.
  const stop = async () => { const gone = [new Promise<unknown>((r) => (app.exitCode === null ? app.once("exit", r) : r(0))), ...[front, back.server, mail.server].map((x) => new Promise((r) => { x.close(r); x.closeAllConnections() }))]; app.kill(); await Promise.all(gone) }
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return { back, mail, stop, log: () => errors } } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  await stop()
  throw new Error("The app did not start")
}

/** A browser's cookies, and nothing else of a browser. */
export function visitor() {
  const jar = new Map<string, string>()
  const go = async (path: string, form?: Record<string, string> | string[][], more: { origin?: string; port?: number; host?: string; ip?: string; accept?: string; /** As a router or a visitor would add them. */ headers?: Record<string, string> } = {}) => {
    const url = new URL(path, site)
    // Next.js puts the title and the other metadata in the head only for a visitor that says what it is, as every browser and crawler does.
    const headers: Record<string, string> = { "user-agent": "storefront-test", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    if (more.host) headers.host = more.host
    if (more.ip) headers["x-client-ip"] = more.ip
    if (more.accept) headers.accept = more.accept
    Object.assign(headers, more.headers)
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
  return Object.assign(go, { jar })
}
