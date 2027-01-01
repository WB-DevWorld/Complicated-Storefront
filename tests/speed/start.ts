// The built app behind a pretend website, with a pretend Medusa and large pretend photographs.
// Run `ASSET_ORIGIN=http://north-host.localhost:3100 pnpm build` first.
import { spawn } from "node:child_process"
import { cpSync } from "node:fs"
import http from "node:http"
import sharp from "sharp"
import { edge } from "../web/edge.mjs"
import { medusa } from "../web/medusa.mjs"
import { shopsFile } from "../web/start"

/**
 * How long the real Medusa works on each question about a basket, in ms (its production build on one computer, 31 December 2026,
 * docs/quality/LOAD-TESTS.md). It does so one after another, so this one does too.
 */
const WORK: [method: string, path: RegExp, ms: number][] = [
  ["POST", /^\/store\/carts(\?|$)/, 145], ["POST", /^\/store\/carts\/\w+\/line-items/, 170], ["POST", /^\/store\/carts\/\w+\/shipping-methods/, 185],
  ["POST", /^\/store\/carts\/\w+(\?|$)/, 195], ["GET", /^\/store\/carts\//, 25], ["GET", /^\/store\/shipping-options/, 65],
]

/** Starts it all, and gives back what stops it. */
export async function startShop() {
  const photo = await sharp({ create: { width: 2000, height: 2000, channels: 3, background: "#777", noise: { type: "gaussian", mean: 128, sigma: 30 } } }).blur(3).jpeg({ quality: 90 }).toBuffer()
  const photos = http.createServer((req, res) => { if (req.url?.includes("gone")) { res.writeHead(404); return res.end() } res.writeHead(200, { "content-type": "image/jpeg" }); res.end(req.url?.includes("not-a-picture") ? "text" : photo) }).listen(4950)
  const back = medusa(4901, "http://pay.localhost:9922")
  back.state.picture = "http://127.0.0.1:4950/photo-0.jpg"
  back.state.categories = [{ id: "pcat_1", name: "Paints", handle: "paints", description: "Paint for walls, wood and metal.", parent_category_id: null, rank: 0 }]
  let queue = Promise.resolve()
  const work = (ms: number) => (queue = queue.then(() => new Promise((r) => setTimeout(r, ms))))
  // The same pretend Medusa, with a full page of products that have photographs.
  const patched = http.createServer(async (req, res) => {
    const chunks: Buffer[] = []; for await (const c of req) chunks.push(c as Buffer)
    const ms = WORK.find(([method, path]) => method === req.method && path.test(req.url ?? ""))?.[2]
    if (ms) await work(ms)
    const answer = await fetch(`http://127.0.0.1:4901${req.url?.replace("handle=paint-bare", "handle=paint")}`, { method: req.method, headers: { "x-publishable-api-key": String(req.headers["x-publishable-api-key"]) }, body: chunks.length ? Buffer.concat(chunks) : undefined })
    let text = await answer.text()
    if (answer.ok && req.url?.startsWith("/store/products?")) {
      const body = JSON.parse(text), one = body.products[0]
      if (one) {
        const with_ = (n: number) => ({ ...one, categories: [{ id: "pcat_1", name: "Paints", handle: "paints" }], id: `prod_${n}`, handle: n ? `paint-${n}` : "paint", title: n ? `Paint ${n}` : one.title, thumbnail: `http://127.0.0.1:4950/photo-${n}.jpg`, images: [{ url: `http://127.0.0.1:4950/photo-${n}.jpg` }] })
        // "paint-bare" is the one without a photograph.
        body.products = req.url.includes("handle=paint-bare") ? [{ ...with_(0), id: "prod_bare", handle: "paint-bare", thumbnail: null, images: [] }] : req.url.includes("handle=") ? [with_(0)] : Array.from({ length: 24 }, (_, n) => with_(n)); body.count = body.products.length
      }
      text = JSON.stringify(body)
    }
    res.writeHead(answer.status, { "content-type": "application/json" }); res.end(text)
  }).listen(4900)
  const front = edge({ port: 4000, to: 3100, host: "north-host.localhost:3100", path: "/shop", key: "test-only-edge-key" })
  // As the Dockerfile does.
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true })
  const app = spawn("node", [".next/standalone/server.js"], { stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, NODE_ENV: "production", PORT: "3100", HOSTNAME: "0.0.0.0", STOREFRONTS_FILE: shopsFile(),
    MEDUSA_URL: "http://127.0.0.1:4900", NORTH_KEY: "pk_north", SOUTH_KEY: "pk_south", NORTH_EDGE_KEY: "test-only-edge-key", SESSION_SECRET: "test-only", NEWSLETTER_URL: "http://127.0.0.1:4960", NEWSLETTER_KEY: "test-only-mail-key" } })
  for (let i = 0; ; i++) { try { if ((await fetch("http://127.0.0.1:3100/healthz")).ok) break } catch { /* not up yet */ } if (i > 100) throw new Error("The app did not start"); await new Promise((r) => setTimeout(r, 200)) }
  return () => { app.kill(); for (const s of [front, patched, photos, back.server]) s?.close() }
}
