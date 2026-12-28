// The answers of a dashboard with many shops, in a thread of its own, so that its work isn't counted as the shop's. Every shop is a copy of one test shop.
import { readFileSync } from "node:fs"
import { createServer } from "node:http"
import { parentPort, workerData } from "node:worker_threads"

const { earlierShop: _, edgeKeyEnv: __, ...pottery } = JSON.parse(readFileSync("config/cetech-staging.json", "utf8")).find((s) => s.id === "cetech-clay")
const changed = new Map(), names = new Map(), when = Date.now()
const record = (i) => ({ ...pottery, id: `brand-${i}`, name: names.get(i) ?? `Brand ${i}`, hosts: [`brand-${i}.example`], publicOrigin: `https://brand-${i}.example`, publicPath: "", medusa: { ...pottery.medusa, publishableKeyEnv: `BRAND_${i}_MEDUSA_KEY` } })
const card = (i) => ({ id: `brand-${i}`, shop: i + 1, v: changed.get(i) ?? 1, publicOrigin: `https://brand-${i}.example`, publicPath: "", hosts: [`brand-${i}.example`], formerHosts: [] })
let at = 100, asked = 0
const answers = {
  "/published/changes": ({ since }) => ({ mark: `m/${at}`, line: "m", whole: !since, shops: since ? [...changed].filter(([, v]) => v >= Number(since.slice(2))).map(([i]) => card(i)) : Array.from({ length: workerData }, (_, i) => card(i)), gone: [], look: [], tell: false }),
  "/published/shops": ({ shops, drafts }) => { asked++; return { line: "m", shops: [[shops], [drafts, true]].flatMap(([some, draft]) => Object.keys(some).map((id) => { const i = Number(id.slice(6)), r = record(i); return { id, ...(draft ? { draft } : {}), at, tag: `${i}/${r.name}`, print: `${i}/${r.name}`, record: r, others: [], names: [] } })) } },
}
const server = createServer((request, answer) => {
  let body = ""
  request.on("data", (x) => (body += x)).on("end", () => answer.end(JSON.stringify(answers[request.url](JSON.parse(body)))))
}).listen(0, "127.0.0.1", () => parentPort.postMessage({ port: server.address().port, size: JSON.stringify(record(0)).length, when }))
parentPort.on("message", (m) => { if (m.publish !== undefined) { names.set(m.publish, m.name); changed.set(m.publish, at++) } parentPort.postMessage({ asked }) })
