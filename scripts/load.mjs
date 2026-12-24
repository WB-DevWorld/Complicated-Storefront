// Many people browsing one shop at once. It only reads pages: no basket, no order.
//   node scripts/load.mjs https://staging.example.com/shop/gh/en [people=50] [seconds=40]
// Ask the people who run the server first, and never aim it at a live shop during opening hours.
const [base, people = "50", seconds = "40"] = process.argv.slice(2)
if (!base) { console.error("Give the address of one country's version"); process.exit(2) }
const PASS = 1000, end = Date.now() + Number(seconds) * 1000
const get = async (path) => {
  const start = performance.now()
  try {
    const r = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000) })
    const body = await r.text()
    return { ok: r.status === 200, status: r.status, ms: performance.now() - start, body }
  } catch (error) { return { ok: false, status: error.name, ms: performance.now() - start, body: "" } }
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const found = async (path, kind) => [...new Set([...(await get(path)).body.matchAll(new RegExp(`/${kind}/([^"?#/\\\\]+)`, "g"))].map((m) => m[1]))]
const [products, categories] = await Promise.all([found("/products", "products"), found("/categories", "categories")])
if (!products.length) { console.error("No products found at that address"); process.exit(2) }

const seen = new Map()
async function person() {
  // Nobody arrives at the same instant, and everybody reads for a while.
  await new Promise((r) => setTimeout(r, Math.random() * 3000))
  while (Date.now() < end) {
    const [kind, path] = pick([["home", ""], ["list", `/products?page=${1 + Math.floor(Math.random() * 3)}`], ["category", categories.length ? `/categories/${pick(categories)}` : "/categories"], ["search", `/search?q=${pick(["paint", "pump", "drill"])}`], ["product", `/products/${pick(products)}`], ["product", `/products/${pick(products)}`]])
    const { ok, status, ms } = await get(path)
    const s = seen.get(kind) ?? { times: [], bad: {} }
    s.times.push(ms); if (!ok) s.bad[status] = (s.bad[status] ?? 0) + 1
    seen.set(kind, s)
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 3000))
  }
}
await Promise.all(Array.from({ length: Number(people) }, person))
const at = (times, q) => Math.round(times.toSorted((a, b) => a - b)[Math.min(times.length - 1, Math.floor(times.length * q))])
const row = (kind, { times, bad }) => ({ kind, pages: times.length, "half under (ms)": at(times, 0.5), "95% under (ms)": at(times, 0.95), "slowest (ms)": at(times, 1), errors: Object.entries(bad).map(([k, n]) => `${n}× ${k}`).join(", ") || 0 })
const all = [...seen.values()].reduce((a, s) => ({ times: [...a.times, ...s.times], bad: { ...a.bad, ...s.bad } }), { times: [], bad: {} })
console.table([...[...seen].map(([k, s]) => row(k, s)), row("all", all)])
const good = !Object.keys(all.bad).length && at(all.times, 0.95) < PASS
console.log(good ? "Pass" : `Not passed: 95% must be under ${PASS} ms, without errors`)
process.exit(good ? 0 : 1)
