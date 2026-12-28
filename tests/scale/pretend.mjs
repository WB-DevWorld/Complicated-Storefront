// A pretend Medusa for very many shops, as a process of its own, so that its work isn't counted as the shop's. It knows
// the shop by its key, pk_<number>, and makes each answer when it is asked: 500,000 products need no memory.
//   node tests/scale/pretend.mjs '{"port":3400,"each":500,"ms":30}'
// GET /counts says how often each kind of question came since the last time.
import { createServer } from "node:http"
import { categories, shopProduct } from "./goods.mjs"

const { port, each, ms } = JSON.parse(process.argv[2] ?? "{}")
const region = { id: "reg_gh", currency_code: "ghs", metadata: null, countries: [{ iso_2: "gh" }] }
/** @type {Record<string, number>} */
let counts = {}
createServer((q, r) => {
  const url = new URL(q.url ?? "", "http://x"), asked = url.searchParams, shop = Number(String(q.headers["x-publishable-api-key"]).slice(3)), from = Number(asked.get("offset") ?? 0), limit = Number(asked.get("limit") ?? 50)
  const say = (/** @type {string} */ kind, /** @type {object} */ body, status = 200) => { counts[kind] = (counts[kind] ?? 0) + 1; setTimeout(() => { r.writeHead(status, { "content-type": "application/json" }); r.end(JSON.stringify(body)) }, ms) }
  if (url.pathname === "/counts") { r.end(JSON.stringify(counts)); counts = {}; return }
  if (!Number.isInteger(shop)) return say("no key", { message: "No such key" }, 400)
  if (url.pathname === "/store/regions") return say("regions", { regions: [region] })
  if (url.pathname === "/store/collections") return say("collections", { collections: [] })
  if (url.pathname === "/store/product-categories") return say("categories", { product_categories: categories.slice(from), count: categories.length })
  if (url.pathname !== "/store/products") return say(`unknown ${url.pathname}`, { type: "not_found", message: "Not here" }, 404)
  const make = (/** @type {number} */ n) => shopProduct(shop, n, each)
  if (asked.has("handle")) { const n = Number(asked.get("handle")?.slice(1)); return say("one product", { products: n < each ? [make(n)] : [], count: n < each ? 1 : 0 }) }
  // Another shop's product isn't answered, as with the real one.
  if (asked.has("id[]")) { const own = asked.getAll("id[]").map((id) => Number(id.slice(5)) - shop * each).filter((n) => n >= 0 && n < each); return say("products of a list", { products: own.map(make), count: own.length }) }
  // What Medusa finds in the descriptions is left out: the shop searches its own list as well.
  if (asked.has("q")) return say("search", { products: [], count: 0 })
  say("all products, a page of them", { products: Array.from({ length: Math.max(0, Math.min(limit, each - from)) }, (_, i) => make(from + i)), count: each })
}).listen(port, "127.0.0.1")
