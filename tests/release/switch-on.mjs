// Walks the order in docs/runbooks/SWITCHING-ON.md with the dashboard's real image, databases and compose file:
//   node tests/release/switch-on.mjs <image>
// From nothing, one sitting after the other until everything is on, and back again. Medusa is a small pretend one, there is
// no Paystack and no Delivery Engine, and nothing is asked in a signed-in person's name. Needs Docker only.
import { execFileSync } from "node:child_process"
import { randomBytes, randomUUID } from "node:crypto"
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { publish } from "../../deploy/release.mjs"
import { render } from "../../deploy/render.mjs"

const image = process.argv[2]
if (!image) throw new Error("which image?")
const folder = mkdtempSync(join(tmpdir(), "switch-on-")), file = join(folder, "compose.yml"), project = "switch-on", shared = "dokploy-network", medusa = `${project}-medusa`
const secret = () => randomBytes(32).toString("hex"), key = secret(), owner = randomUUID()
const run = (command, args, env = {}) => execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env } }).trim()
// As after the dashboard's own set-up in HOSTING.md. Compose sees only these, whatever this computer has set.
const settings = { DATABASE_PASSWORD: secret(), DASHBOARD_SECRET: secret(), SETTINGS_KEY: secret(), VAULT_KEY: secret(), OWNER_PERSON_ID: owner, MEDUSA_URL: `http://${medusa}:9000`, MEDUSA_ADMIN_KEY: key }
const compose = (...args) => execFileSync("docker", ["compose", "-p", project, "-f", file, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { PATH: process.env.PATH, HOME: process.env.HOME, ...settings } }).trim()
const say = (text) => console.log(`${new Date().toISOString().slice(11, 19)} ${text}`)
const must = (ok, text) => { if (!ok) throw new Error(`FAILED: ${text}`); say(`ok: ${text}`) }
async function until(what, text) { let last; for (let i = 0; i < 120; i++) { try { if (await what()) return say(`ok: ${text}`) } catch (error) { last = error } await new Promise((r) => setTimeout(r, 1000)) } throw new Error(`FAILED: ${text}`, { cause: last }) }

const sql = (database, text) => compose("exec", "-T", "database", "psql", "-U", "dashboard", "-d", database, "-Atc", text), there = (text) => sql("backend", text)
/** Asks one of the containers from inside it. Answers with the status and the text. */
function web(path, { body, service = "storefront-dashboard", port = 3000, headers = {} } = {}) {
  const said = JSON.stringify([`http://127.0.0.1:${port}${path}`, { method: body ? "POST" : "GET", redirect: "manual", headers: { "content-type": "application/json", origin: "https://staging-shops.cetechbpa.com", authorization: `Bearer ${settings.SETTINGS_KEY}`, ...headers }, ...(body ? { body: JSON.stringify(body) } : {}) }])
  return JSON.parse(compose("exec", "-T", service, "node", "-e", `fetch(...${said}).then(async(r)=>console.log(JSON.stringify({status:r.status,text:await r.text()})))`))
}
const logs = (service) => compose("logs", "--no-log-prefix", service)
const health = () => JSON.parse(web("/healthz").text), jobs = () => JSON.parse(web("/healthz", { service: "storefront-backend", port: 3300 }).text).jobs
const parts = new Set(), named = () => { settings.BACKEND_PARTS = [...parts].join(" ") }
/** One line or more of the Environment tab, then Deploy. Dokploy doesn't wait for health, so neither does this. `backend`: what the dashboard must say of the back end afterwards. */
async function deploy(text, more, backend) {
  Object.assign(settings, more); named(); compose("up", "-d")
  await until(() => { const h = health(); return h.ok && h.backend === backend }, text)
}
const on = (...words) => { for (const w of words) parts.add(w) }, off = (...words) => { for (const w of words) parts.delete(w) }
/** What each word opens. A page that is off is "not found". One that is on asks who is there. */
const doors = { registry: ["/business"], ledger: ["/business/compared"], sellers: ["/selling"], opening: ["/api/opening/start", {}], search: ["/all-stores/markets", { stores: [] }], parts: ["/order-parts/look", { shop: "cetech", order: "order_walk_1" }] }
function look(text) {
  const wrong = Object.entries(doors).flatMap(([word, [path, body]]) => { const { status, text } = web(path, body && { body }), open = status !== 404 && !text.includes("switched on here"); return open === (parts.has(word) && Boolean(settings.BACKEND_URL)) ? [] : [`${path} ${status}`] })
  must(!wrong.length, `${text}: only what is switched on can be opened${wrong.length ? `, but ${wrong.join(", ")}` : ""}`)
}

const channel = JSON.parse(readFileSync(new URL("../../config/cetech-staging.json", import.meta.url)))[0].medusa.salesChannelId
/** Reads only what the core reads. It counts what it is asked, and says which writes came: there must be none. */
const pretend = `
const at = new Date(Date.now() - 864e5).toISOString(), seen = {}, writes = []
const orders = ["cetech", "cetech-clay"].map((shop, n) => ({ id: "order_walk_" + (n + 1), display_id: n + 1, email: "somebody@example.test", status: "pending", payment_status: "captured", currency_code: "ghs", sales_channel_id: ${JSON.stringify(channel)}, created_at: at, updated_at: at, metadata: { storefront: shop },
  item_total: 100, item_tax_total: 0, shipping_total: 20, shipping_tax_total: 0, discount_total: 0, total: 120, fulfillments: [], cart: { id: "cart_" + n },
  items: [{ id: "item_" + n, product_id: "prod_walk", variant_id: "variant_walk", variant_sku: "WALK", product_title: "Walk", variant_title: "One", quantity: 1, total: 100, tax_total: 0, detail: { fulfilled_quantity: 0 }, variant: { inventory_items: [{ inventory_item_id: "iitem_walk", required_quantity: 1 }] } }],
  shipping_methods: [{ id: "way_" + n, name: "Delivery", shipping_option_id: "so_walk", total: 20, tax_total: 0, shipping_option: { shipping_profile_id: "sp_walk" } }], shipping_address: { first_name: "Walk", city: "Accra", country_code: "gh" },
  payment_collections: [{ captured_amount: 120, refunded_amount: 0, payments: [{ id: "pay_" + n, captured_at: at, captures: [{ amount: 120 }], refunds: [], data: {} }] }] }))
const product = { id: "prod_walk", title: "Walk", handle: "walk", status: "published", created_at: at, categories: [], sales_channels: [{ id: ${JSON.stringify(channel)} }], variants: [{ id: "variant_walk", title: "One", sku: "WALK", manage_inventory: true, allow_backorder: false, inventory_items: [{ required_quantity: 1, inventory: { location_levels: [{ location_id: "sloc_walk", stocked_quantity: 5, reserved_quantity: 1 }] } }] }] }
require("http").createServer((q, s) => {
  const url = new URL(q.url, "http://m"), [, , what, id] = url.pathname.split("/"), say = (status, body) => { s.writeHead(status, { "content-type": "application/json" }); s.end(JSON.stringify(body)) }
  if (url.pathname === "/seen") return say(200, { seen, writes })
  if (q.headers.authorization !== "Basic " + Buffer.from(process.env.KEY + ":").toString("base64")) return say(401, {})
  seen[what] = (seen[what] || 0) + 1; if (q.method !== "GET") { writes.push(q.method + " " + url.pathname); return say(400, { message: "Only reading" }) }
  const page = (rows) => { const from = Number(url.searchParams.get("offset") || 0), since = url.searchParams.get("updated_at[$gte]"), ids = url.searchParams.getAll("id[]"), all = rows.filter((r) => (!since || r.updated_at >= since) && (!ids.length || ids.includes(r.id))); say(200, { [what.replace("-", "_")]: all.slice(from), count: all.length }) }
  if (what === "orders" && id) { const order = orders.find((o) => o.id === id); return order ? say(200, { order }) : say(404, {}) }
  if (what === "orders") return page(orders)
  if (what === "payments") return page(orders.map((o) => ({ id: o.payment_collections[0].payments[0].id, updated_at: at, payment_collection: { order: { id: o.id } } })))
  if (what === "products") return page([product])
  if (what === "stock-locations") return page([{ id: "sloc_walk" }])
  page([])
}).listen(9000)`
const asked = () => JSON.parse(run("docker", ["exec", medusa, "node", "-e", "fetch('http://127.0.0.1:9000/seen').then(async r=>console.log(await r.text()))"]))
const memory = () => run("docker", ["stats", "--no-stream", "--format", "{{.MemUsage}}", compose("ps", "-q", "storefront-backend")])
const started = (service) => run("docker", ["inspect", "--format", "{{.RestartCount}}", compose("ps", "-aq", service)])

let made = false
try {
  try { run("docker", ["network", "inspect", shared]) } catch { run("docker", ["network", "create", shared]); made = true }
  run("docker", ["run", "-d", "--name", medusa, "--network", shared, "-e", `KEY=${key}`, "--entrypoint", "node", image, "-e", pretend])
  const commit = "1".repeat(40)
  writeFileSync(file, render("dashboard-staging", publish({}, commit, image)))

  await deploy("0. The newest dashboard runs, and there is no back end", {}, "off")
  // The back end isn't on the network that the server's teams share, so it finds Medusa only by a public address. Here it is brought to it.
  run("docker", ["network", "connect", `${project}_default`, medusa])
  look("0"); must(!compose("ps", "--services").includes("storefront-backend"), "0. nothing of it runs")

  await deploy("1. The back end runs, and the dashboard uses it", { COMPOSE_PROFILES: "backend", BACKEND_DATABASE_PASSWORD: secret(), BACKEND_KEY: secret(), BACKEND_URL: "http://storefront-backend:3300" }, "on")
  await until(() => /totals_handed_over/.test(logs("storefront-dashboard")), "1. it has the day totals")
  const visits = (n) => web("/totals", { body: { batch: randomUUID(), totals: [{ shop: "cetech", day: new Date().toISOString().slice(0, 10), country: null, steps: { visit: n }, sources: {}, emptyFor: {} }] } }).status
  must(visits(3) === 204 && there("select sum(count) from measuring.totals") === "3", "1. and counts from now on"); look("1")

  on("registry"); await deploy("2. It learns the brands and shops", {}, "on")
  await until(() => /registry_listed/.test(logs("storefront-dashboard")), "2. the log says how many")
  must(!/registry_left_out/.test(logs("storefront-dashboard")), "2. and no shop was left out")
  const stores = there("select count(*) from registry.stores"); must(stores === sql("dashboard", "select count(*) from shops"), `2. every shop has its lasting id (${stores})`); look("2")

  on("profit", "orders", "goods"); await deploy("3. It reads Medusa, and staff's pages about orders and goods ask it", { MEDUSA_SECONDS: "5", STOCK_SECONDS: "60" }, "on")
  await until(() => there("select count(*) from sales.orders") === "2", "3. it has the orders"); look("3")

  on("search"); await deploy("4. The search over all stores", {}, "on"); look("4")
  const turn = JSON.parse(web("/all-stores/turn", { body: { stores: ["cetech"] } }).text).turns[0], good = { item: "prod_walk", handle: "walk", title: "Walking drill", codes: ["WALK"], more: [], price: 100, from: false, inStock: true }
  web("/all-stores/goods", { body: { store: "cetech", turn: turn.turn, currency: "ghs", goods: [good] } }); web("/all-stores/done", { body: { store: "cetech", turn: turn.turn, sold: [{ country: "gh", currency: "ghs" }] } })
  const find = () => JSON.parse(web("/all-stores/search", { body: { stores: ["cetech"], country: "gh", currency: "ghs", q: "drill", limit: 10, offset: 0 } }).text).count
  must(find() === 1, "4. finds what a shop handed over")

  on("parts"); await deploy("5. It keeps each seller's part of an order", { PARTS_SECONDS: "5" }, "on")
  await until(() => there("select count(*) from parts.parts") === "2", "5. the earlier orders have their parts"); look("5")

  on("sellers", "catalogue"); await deploy("6. Sellers and their offers", {}, "on"); look("6")

  on("ledger"); await deploy("7. The pages about sellers' money", {}, "on"); look("7")

  on("opening", "delivery"); await deploy("8. Companies open their own shops, and plans are only tried", { RECEIVING_KEY: `sk_test_${secret()}`, PLANS_CHARGING: "test", PLATFORM_DOMAIN: "shops.example.test", OPENING_LIKE: "cetech" }, "on"); look("8")

  // Everything at once, for a little while.
  for (let i = 0; i < 20; i++) { find(); visits(1) }
  await new Promise((r) => setTimeout(r, 20_000))
  const waits = jobs(); must(waits.late === 0 && waits.gaveUp === 0, "everything on: no job is late or gave up")
  must(started("storefront-backend") === "0" && started("storefront-dashboard") === "0", "neither has fallen over")
  must(!/"round_failed"|"medusa_failed"|"database_lost"|not_understood/.test(logs("storefront-backend")), "and the back end's log has no fault")
  const { seen, writes } = asked(); must(!writes.length, `Medusa was only read (${JSON.stringify(seen)})`)
  say(`the back end uses ${memory()}`)
  const held = () => there("select (select count(*) from registry.stores), (select count(*) from sales.orders), (select count(*) from parts.parts), (select count(*) from search.goods), (select sum(count) from measuring.totals)"), full = held()

  // And back, the last first.
  off("opening", "delivery"); await deploy("Back from 8", { PLANS_CHARGING: "", RECEIVING_KEY: "", PLATFORM_DOMAIN: "", OPENING_LIKE: "" }, "on"); look("Back from 8")
  off("ledger"); await deploy("Back from 7", {}, "on"); look("Back from 7")
  off("sellers", "catalogue"); await deploy("Back from 6", {}, "on"); look("Back from 6")
  off("parts"); await deploy("Back from 5", { PARTS_SECONDS: "" }, "on"); look("Back from 5")
  off("search"); await deploy("Back from 4", {}, "on"); look("Back from 4")
  off("profit", "orders", "goods"); await deploy("Back from 3", { MEDUSA_SECONDS: "", STOCK_SECONDS: "" }, "on")
  await new Promise((r) => setTimeout(r, 2000)); const quiet = JSON.stringify(asked().seen); await new Promise((r) => setTimeout(r, 12_000))
  must(JSON.stringify(asked().seen) === quiet, "Back from 3. Medusa is no longer asked")
  off("registry"); await deploy("Back from 2", {}, "on"); look("Back from 2")
  const all = settings.BACKEND_KEY; await deploy("Back from 1. The dashboard works alone", { BACKEND_URL: "", BACKEND_KEY: "" }, "off")
  must(visits(2) === 204 && sql("dashboard", "select sum(count) from total_rows") === "2", "Back from 1. and counts by itself"); look("Back from 1")
  settings.COMPOSE_PROFILES = ""; compose("up", "-d"); must(run("docker", ["ps", "--filter", `label=com.docker.compose.project=${project}`, "--format", "{{.Names}}"]).includes("storefront-backend"), "Back from 1. Emptying the profile alone leaves the back end running")
  settings.COMPOSE_PROFILES = "backend"; compose("stop", "storefront-backend", "backend-backup")
  must(health().ok && held() === full, `Back from 1. Stopped, nothing that it holds is lost (${full})`)

  on("registry", "profit", "orders", "goods", "search", "parts", "sellers", "catalogue", "ledger", "opening", "delivery")
  await deploy("All of it on again, in one go", { BACKEND_URL: "http://storefront-backend:3300", BACKEND_KEY: all, MEDUSA_SECONDS: "5", STOCK_SECONDS: "60", PARTS_SECONDS: "5", PLATFORM_DOMAIN: "shops.example.test", OPENING_LIKE: "cetech" }, "on"); look("again")
  await until(() => held().split("|").slice(0, 4).join() === full.split("|").slice(0, 4).join(), "and nothing is there twice")
  await until(() => there("select sum(count) from measuring.totals") === String(Number(full.split("|")[4]) + 2), "with what the dashboard counted meanwhile")
  parts.clear(); await deploy("All of it off at once", { BACKEND_URL: "", BACKEND_KEY: "" }, "off"); look("off at once")
  say("The switching on and off passed.")
} catch (error) {
  console.error(error, error.cause?.stderr ?? error.stderr ?? "")
  try { console.error(compose("ps", "-a"), compose("logs", "--tail", "40")) } catch {}
  process.exitCode = 1
} finally {
  try { compose("down", "-v", "--timeout", "5") } catch {}
  try { run("docker", ["rm", "-f", medusa]) } catch {}
  if (made) try { run("docker", ["network", "rm", shared]) } catch {}
}
