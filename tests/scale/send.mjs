// Opens pages at a fixed rate, whether or not the earlier ones were answered, as visitors do: they don't wait for each
// other. A page's time counts from when it should have been asked for, so a slow server can't hide behind a slow asker.
// A process of its own, so that its work isn't counted as the shop's.
//   node tests/scale/send.mjs '{"ports":[3410],"rate":20,"seconds":15,"visited":50,"each":500,"fresh":0.3}'
// `visited`: so many shops are opened, the first ones most. `fresh`: the share of visitors without the shop's cookie.
import { Agent, request } from "node:http"
import { gunzipSync } from "node:zlib"
import { markOf, NOUNS } from "./goods.mjs"

const { ports, rate, seconds, visited, each, fresh, only } = JSON.parse(process.argv[2] ?? "{}")
const any = (/** @type {number} */ n) => Math.floor(Math.random() * n), agent = new Agent({ keepAlive: true, maxSockets: 5000 })
/** Of 100 pages: 15 home pages, 35 lists, 40 products, 10 searches. @type {[string, number, () => string][]} */
const KINDS = [["home", 15, () => ""], ["list", 50, () => (any(5) ? `/categories/c${any(200)}` : `/products?page=${1 + any(Math.min(5, Math.ceil(each / 24)))}`)], ["product", 90, () => `/products/p${any(each)}`], ["search", 100, () => `/search?q=${NOUNS[any(10)]}`]]
// The second shop has half as many visitors as the first, the third a third, and so on.
const weights = Array.from({ length: visited }, (_, i) => 1 / (i + 1)), all = weights.reduce((a, b) => a + b, 0)
const someShop = () => { let left = Math.random() * all; const i = weights.findIndex((w) => (left -= w) < 0); return i < 0 ? 0 : i }
const address = () => [11 + any(80), any(255), any(255), 1 + any(250)].join(".")

/** @type {Record<string, number[]>} */
const took = {}
/** @type {Record<string, number>} */
const wrong = {}
let asked = 0, turned = 0, within = 0, latest = 0, bytes = 0
const fault = (/** @type {string} */ what) => { wrong[what] = (wrong[what] ?? 0) + 1 }
/** @returns {Promise<void>} */
const open = (/** @type {number} */ due) => new Promise((done) => {
  const shop = someShop(), at = any(100), [kind, , path] = KINDS.find((k) => only ? k[0] === only : at < k[1]) ?? KINDS[0], id = `load-${shop}`
  latest = Math.max(latest, performance.now() - due)
  const r = request({ host: "127.0.0.1", port: ports[asked++ % ports.length], agent, path: `/gh/en${path()}`, headers: { host: `${id}.example`, "x-forwarded-for": address(), "accept-encoding": "gzip", "user-agent": "Mozilla/5.0", ...(Math.random() < fresh ? {} : { cookie: `sf_${id}_waited=1` }) } }, (a) => {
    /** @type {Buffer[]} */
    const parts = []
    a.on("data", (x) => parts.push(x)); a.on("error", () => { fault(`${kind}: broke off`); done() })
    a.on("end", () => {
      const ms = performance.now() - due, raw = Buffer.concat(parts); bytes += raw.length
      if (a.statusCode === 503 && a.headers["x-shop-closed"] === "busy") turned++
      else if (a.statusCode !== 200) fault(`${kind}: ${a.statusCode}`)
      else {
        const page = (a.headers["content-encoding"] === "gzip" ? gunzipSync(raw) : raw).toString(), marks = new Set(page.match(/Q\d+Z/g))
        if ([...marks].some((m) => m !== markOf(shop))) fault("another shop's goods on the page")
        // A category or a search may truly be empty in a small shop.
        else if ((kind === "home" || kind === "product") && !marks.size) fault(`${kind}: no goods on the page`)
        ;(took[kind] ??= []).push(ms); if (ms <= 1000) within++
      }
      done()
    })
  })
  r.setTimeout(20_000, () => r.destroy()); r.on("error", () => { fault(`${kind}: no answer`); done() }); r.end()
})
/** @type {Promise<void>[]} */
const waiting = [], start = performance.now() + 100, most = Math.round(rate * seconds)
for (let sent = 0; sent < most; await new Promise((r) => setTimeout(r, 2))) for (; sent < most && start + sent * 1000 / rate <= performance.now(); sent++) waiting.push(open(start + sent * 1000 / rate))
await Promise.all(waiting)
const at = (/** @type {number[]} */ list, /** @type {number} */ part) => Math.round([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0)
const times = (/** @type {number[]} */ list) => ({ p50: at(list, .5), p95: at(list, .95), p99: at(list, .99) })
console.log(JSON.stringify({ asked, served: Object.values(took).flat().length, turned, within, wrong, latest: Math.round(latest), kb: Math.round(bytes / 1000 / Math.max(1, asked)), seconds: (performance.now() - start) / 1000, ...times(Object.values(took).flat()), kinds: Object.fromEntries(Object.entries(took).map(([k, l]) => [k, times(l)])) }))
agent.destroy()
