// The built app beside a pretend dashboard: what staff publish shows without a restart, and the shop outlives the dashboard.
import { type ChildProcess, spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { createServer, request, type Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import sharp from "sharp"
import { afterAll, beforeAll, expect, it } from "vitest"
import { previewPass } from "@/lib/preview"
import { medusa } from "./medusa.mjs"

const APP = 3390, BOARD = 4390, BACK = 4990, KEY = "test-only-settings"
process.env.SETTINGS_KEY = KEY
const [north, south] = JSON.parse(readFileSync("config/test.json", "utf8"))
const dir = mkdtempSync(join(tmpdir(), "settings-"))
const board = { answer: { storefronts: [] as unknown[], drafts: [] as unknown[] }, asked: 0, refused: "" }
let app: ChildProcess, back: ReturnType<typeof medusa>, server: Server | undefined

const picture = { bytes: Buffer.alloc(0), hash: "", src: "" }

function open() {
  server = createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${KEY}`) { res.writeHead(401).end(); return }
    // The shop asks for reviews and pictures here too. Only this one says that the settings before it are in use.
    if (req.url === "/published") { board.asked++; board.refused = decodeURIComponent(String(req.headers["x-refused"])) }
    if (req.url?.startsWith("/pictures/")) { const sent = req.url === `/pictures/${picture.hash}` ? picture.bytes : null; res.writeHead(sent ? 200 : 404).end(sent); return }
    const body = JSON.stringify(board.answer), tag = `"${body.length}-${Buffer.from(body).reduce((a, b) => (a * 31 + b) | 0, 7)}"`
    if (req.headers["if-none-match"] === tag) { res.writeHead(304).end(); return }
    res.writeHead(200, { "content-type": "application/json", etag: tag }).end(body)
  }).listen(BOARD)
}
const shut = () => new Promise<void>((done) => { server?.closeAllConnections(); server?.close(() => done()) })
async function start() {
  app = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...process.env, NODE_ENV: "production", PORT: String(APP), HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: `${process.cwd()}/config/test.json`,
    MEDUSA_URL: `http://127.0.0.1:${BACK}`, NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "edge", SESSION_SECRET: "test-only", SETTINGS_URL: `http://127.0.0.1:${BOARD}`, SETTINGS_KEY: KEY, SETTINGS_COPY: join(dir, "copy.json"), PREVIEW_ORIGIN: "http://preview.localhost:3390" } })
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`http://127.0.0.1:${APP}/healthz`)).ok) return } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 200)) }
  throw new Error("The app did not start")
}
const stop = () => new Promise<void>((done) => { app.once("exit", () => done()); app.kill() })
const get = (host: string, path: string, headers: Record<string, string> = {}) => new Promise<{ status: number; body: string; to?: string; cookie?: string }>((done, fail) => {
  request({ host: "127.0.0.1", port: APP, path, headers: { host, "x-edge-key": "edge", ...headers } }, (res) => { let body = ""; res.on("data", (x) => (body += x)); res.on("end", () => done({ status: res.statusCode!, body, to: res.headers.location, cookie: res.headers["set-cookie"]?.[0]?.split(";")[0] })) }).on("error", fail).end()
})
const home = () => get("south.localhost:3100", "/gh/en")
/** The shop asks every 15 seconds. */
const nextRound = async () => { const n = board.asked; while (board.asked < n + 2) await new Promise((r) => setTimeout(r, 200)) }

beforeAll(async () => {
  picture.bytes = await sharp({ create: { width: 1000, height: 500, channels: 3, background: "#1d6b3a" } }).webp().toBuffer()
  picture.hash = createHash("sha256").update(picture.bytes).digest("hex"); picture.src = `own:///${picture.hash}/1000x500/seedlings.webp`
  back = medusa(BACK, "http://pay.localhost:9922"); board.answer = { storefronts: [{ ...south, name: "Published Garden" }], drafts: [] }; open(); await start() })
afterAll(async () => { await stop(); await shut(); back.server.close(); rmSync(dir, { recursive: true }) })

it("starts with what is published, and leaves the other shop alone", async () => {
  expect((await home()).body).toContain("Published Garden")
  expect((await get("north-host.localhost:3100", "/shop/gh/en")).body).toContain("North Tools")
})

it("shows new settings, pages and previews without a restart", async () => {
  const content = { notice: { text: { en: "Closed on Friday" } }, footer: [{ label: { en: "Returns" }, to: "/pages/returns" }], pages: [{ name: "returns", title: { en: "Returns" }, body: { en: [{ kind: "paragraph", text: [{ text: "Bring it back." }] }] } }] }
  board.answer = { storefronts: [{ ...south, name: "Second Garden", seo: { indexedCountries: ["gh"] }, content }, { ...north, publicPath: "broken" }], drafts: [{ ...south, name: "Draft Garden", content: {} }] }
  await nextRound()
  const page = (await home()).body
  expect(page).toContain("Second Garden"); expect(page).toContain("Closed on Friday"); expect(page).toContain('href="/gh/en/pages/returns"')
  expect((await get("south.localhost:3100", "/gh/en/pages/returns")).body).toContain("Bring it back.")
  expect((await get("south.localhost:3100", "/gh/en/pages/nothing")).status).toBe(404)
  expect((await get("south.localhost:3100", "/sitemaps/gh-en-1.xml")).body).toContain("/gh/en/pages/returns")
  expect((await get("south.localhost:3100", "/gh/en/products/paint")).body).toMatch(/<ul class="pagelinks"><li><a href="\/gh\/en\/pages\/returns">Returns<\/a><\/li><\/ul>/)
  // The other brand has neither the page nor the notice, and its broken record changed nothing.
  expect((await get("north-host.localhost:3100", "/shop/gh/en/pages/returns")).status).toBe(404)
  expect((await get("north-host.localhost:3100", "/shop/gh/en/products/paint")).body).not.toContain("pagelinks")
  expect((await get("north-host.localhost:3100", "/shop/gh/en")).body).toContain("North Tools")
  await nextRound()
  expect(JSON.parse(board.refused).north).toContain("publicPath")

  const host = "preview.localhost:3390"
  expect((await get(host, "/south/gh/en")).status).toBe(403)
  const first = await get(host, `/south/gh/en?preview=${previewPass("south--draft", Date.now() + 60_000)}`)
  expect(first.to).toBe(`http://${host}/south/gh/en`)
  const draft = await get(host, "/south/gh/en", { cookie: first.cookie! })
  expect(draft.body).toContain("Draft Garden"); expect(draft.body).toContain("noindex"); expect(draft.body).not.toContain("Closed on Friday")
}, 90_000)

it("shows staff's own pictures and home page from its own address", async () => {
  const banner = { kind: "banner", title: { en: "Planting season" }, picture: { src: picture.src, alt: { en: "Seedlings" } }, button: { label: { en: "Look" }, to: "/products" } }
  const lost = `own:///${"0".repeat(64)}/10x10/lost.webp`
  board.answer = { storefronts: [{ ...south, name: "Second Garden", brand: { ...south.brand, logoUrl: picture.src, icon: picture.src }, content: { home: [banner, { kind: "category", handle: "none-such" }, { kind: "newest" }, { kind: "words", body: { en: [{ kind: "picture", src: lost }] } }] } }], drafts: [] }
  await nextRound()
  const page = (await home()).body
  expect(page).toContain("Planting season"); expect(page).toContain('href="/gh/en/products"'); expect(page.indexOf("Planting season")).toBeLessThan(page.indexOf('id="newest"')); expect(page).not.toContain('id="kinds"')
  expect(page).not.toMatch(/(src|href|content|srcSet|srcset)="own:/); expect(page).toMatch(/og:image" content="http:\/\/south\.localhost:3100\/media\/960\//)
  const sources = [...page.matchAll(/ src="(\/media\/[^"]+)"/g)].map((m) => m[1]!)
  expect((await get("south.localhost:3100", sources.find((x) => x.endsWith("/seedlings.webp"))!)).status).toBe(200)
  expect((await get("south.localhost:3100", sources.find((x) => x.endsWith("/lost.webp"))!)).status).toBe(503)
  for (const icon of ["192.png", "maskable-512.png"]) expect((await get("south.localhost:3100", `/icons/${icon}`)).status).toBe(200)
}, 90_000)

it("goes on without the dashboard, also after a restart", async () => {
  await shut()
  await stop(); await start()
  const page = (await home()).body
  expect(page).toContain("Second Garden")
  expect((await get("south.localhost:3100", / src="(\/media\/[^"]+\/seedlings\.webp)"/.exec(page)![1]!)).status).toBe(200)
  expect(await (await fetch(`http://127.0.0.1:${APP}/healthz`)).json()).toMatchObject({ ok: true, settings: "copy" })
}, 60_000)
