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
export function shopsFile({ design = process.env.DESIGN, list = 7, content, record, second, support }: { design?: string; list?: number; content?: object; record?: object; second?: object; support?: string } = {}) {
  const read = (name: string) => JSON.parse(readFileSync(`config/${name}.json`, "utf8"))
  const shops = [...read("test"), ...read("test-designs")], banner = (en: string) => ({ title: { en }, text: { en: "For home and work" }, button: { label: { en: `See ${en.toLowerCase()}` }, to: "/products" } })
  shops[0].newsletter = { urlEnv: "NEWSLETTER_URL", keyEnv: "NEWSLETTER_KEY", list, from: "news@north.test", dailyLimit: 20 }
  Object.assign(shops[0], record); Object.assign(shops[1], second)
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
/** The same with everything else staff can make: topics, an article with every kind of block, one whose time has gone, one with an earlier name, and a landing page. */
export async function someTexts() {
  const { articles: [brush, store, wall, later] } = await someArticles() as { articles: { picture?: object }[] }, words = (text: string) => ({ kind: "paragraph", text: [{ text }] })
  return {
    topics: [{ name: "painting", title: { en: "Painting at home", fr: "Peindre chez soi" }, description: { en: "How to paint a room by yourself, from washing the wall to the last coat of paint." } }, { name: "storing", title: { en: "Storing things" } }],
    articles: [
      { ...brush, topics: ["painting"], products: ["paint", "none-such"], share: { title: { en: "Which brush?" }, description: { en: "A short guide to brushes for friends." } } }, { ...store, topics: ["storing"], former: ["leftover-paint"], searchTitle: { en: "How to store leftover paint" } }, { ...wall, topics: ["painting"], related: ["store-paint"] }, later,
      { name: "gone-by", title: { en: "An offer that ended" }, date: "2026-01-01T09:00:00.000Z", until: "2026-02-01T09:00:00.000Z", topics: ["storing"], body: { en: [words("Over.")] } },
      { name: "paint-sizes", title: { en: "Which size of tin do I need?" }, date: "2025-12-01T09:00:00.000Z", description: { en: "How many square metres each size of tin covers, with a table and the questions customers ask most." }, body: { en: [
        words("One litre covers about ten square metres."),
        { kind: "short", points: ["One litre covers ten square metres, once.", "Most walls need two coats."] },
        { kind: "heading", level: 2, text: [{ text: "Measure the wall" }] }, words("Multiply its width by its height, and take the windows and the doors off."), { kind: "note", tone: "tip", text: "Write the size of each wall down. You need it again for the next coat." },
        { kind: "heading", level: 2, text: [{ text: "Choose the tin" }] }, { kind: "paragraph", text: [{ text: "Bigger tins cost less for each litre. See all " }, { text: "tools", to: "/categories/tools" }, { text: "." }] }, { kind: "note", tone: "care", text: "Paint can burn. Keep it away from fire." },
        { kind: "table", title: "What a tin covers", head: ["Tin", "One coat", "Two coats"], rows: [["4 litres", "40 m²", "20 m²"], ["20 litres", "200 m²", ""]] },
        { kind: "questions", title: "Questions about sizes", questions: [{ ask: "Is one coat enough?", answer: [words("Mostly not. Plan for two.")] }, { ask: "What if some is left?", answer: [{ kind: "paragraph", text: [{ text: "Keep it", to: "/articles/leftover-paint" }, { text: "." }] }, { kind: "list", numbered: false, items: [[{ text: "Close the tin" }]] }] }] },
        { kind: "quote", text: "Buy the tin once, not twice.", by: "A painter" }, { kind: "products", title: "Paint we sell", products: ["paint"] }, { kind: "button", label: "See the spring offers", to: "/pages/spring" }, { kind: "sources", sources: [{ name: "The label on the tin" }, { name: "A guide to paint", to: "https://example.com/paint" }] }] } },
    ],
    pages: [
      { name: "spring", title: { en: "Spring at the shop" }, description: { en: "Everything for the first warm weeks: paint for the walls outside, and what goes with it." }, former: ["spring-2025"], parts: [
        { kind: "banner", title: { en: "Paint outside again" }, text: { en: "The dry weeks are here." }, picture: brush!.picture, button: { label: { en: "All products" }, to: "/products" } }, { kind: "promises", promises: [{ icon: "delivery", title: { en: "We bring it" } }] },
        { kind: "words", title: { en: "Why now" }, body: { en: [words("Paint needs dry days.")] } }, { kind: "newest" }, { kind: "articles", title: { en: "Read first" } }] },
      { name: "last-year", title: { en: "Last year's offers" }, until: "2026-01-01T09:00:00.000Z", body: { en: [words("Over.")] } },
    ],
  }
}
/** The built app, a website in front of it and a pretend Medusa, or the real one given. Other test folders may use this too. */
export async function startShop({ real, news, design, content, record, second, support, env }: { real?: { url: string; key: string }; news?: { url: string; key: string; list: number }; design?: string; content?: object; /** Goes into the first shop's record. */ record?: object; /** Goes into the second shop's record, at south.localhost:3100. */ second?: object; /** The first shop's own email address. */ support?: string; env?: Record<string, string> } = {}) {
  const back = medusa(BACK, "http://pay.localhost:9922"), mail = lists(MAIL)
  const front = edge({ port: FRONT, to: APP, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  const app: ChildProcess = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "inherit", "pipe"], env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: shopsFile({ design, list: news?.list, content, record, second, support }),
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
/** The shop's clock starts at this time and goes on from there: pass it as `env`. */
export function clockAt(time: string) {
  const file = join(mkdtempSync(join(tmpdir(), "clock-")), "clock.mjs")
  writeFileSync(file, `const now = Date.now, ahead = Date.parse(${JSON.stringify(time)}) - now()
Date.now = () => now() + ahead
globalThis.Date = new Proxy(Date, { construct: (Real, a, made) => Reflect.construct(Real, a.length ? a : [now() + ahead], made), apply: () => new Date().toString() })`)
  return { NODE_OPTIONS: `--import=${file}` }
}
export function visitor() {
  const jar = new Map<string, string>()
  const go = async (path: string, form?: Record<string, string> | string[][] | FormData, more: { origin?: string; port?: number; host?: string; ip?: string; accept?: string; /** As a router or a visitor would add them. */ headers?: Record<string, string> } = {}) => {
    const url = new URL(path, site)
    // Next.js puts the title and the other metadata in the head only for a visitor that says what it is, as every browser and crawler does.
    const headers: Record<string, string> = { "user-agent": "storefront-test", cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }
    if (more.host) headers.host = more.host
    if (more.ip) headers["x-client-ip"] = more.ip
    if (more.accept) headers.accept = more.accept
    Object.assign(headers, more.headers)
    if (form) headers.origin = more.origin ?? site
    // A form with a file, the way a browser packs it.
    const packed = form instanceof FormData ? new Response(form) : undefined, bytes = packed && Buffer.from(await packed.arrayBuffer())
    return new Promise<{ status: number; to?: string; body: string; headers: IncomingHttpHeaders }>((done, fail) => {
      const data = bytes ?? (form && new URLSearchParams(form as Record<string, string>).toString())
      const r = request({ host: "127.0.0.1", port: more.port ?? FRONT, path: url.pathname + url.search, method: form ? "POST" : "GET", headers: { ...headers, ...(data ? { "content-type": packed?.headers.get("content-type") ?? "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(data) } : {}) } }, (res) => {
        for (const c of res.headers["set-cookie"] ?? []) { const [pair = ""] = c.split(";"); const cut = pair.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(pair.slice(0, cut)); else jar.set(pair.slice(0, cut), pair.slice(cut + 1)); expect(c).toMatch(/Path=\/shop/) }
        let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, to: res.headers.location, body, headers: res.headers }))
      })
      r.on("error", fail); r.end(data)
    })
  }
  return Object.assign(go, { jar })
}
