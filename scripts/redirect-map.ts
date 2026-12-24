// Matches the old shop's product addresses to this shop's, and writes the list of redirects for
// whoever runs the website in front. It changes nothing anywhere, and it never guesses: whatever has
// no single match goes to a second file for a person.
//   MEDUSA_URL=… MEDUSA_KEY=… node scripts/redirect-map.ts old.csv https://example.com/shop/gh/en out/
// old.csv needs a column with "address" in its name and one named SKU. Keep it, and out/, outside
// this public repository.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

export function readCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[""]]
  let quoted = false
  const s = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!, row = rows.at(-1)!
    if (quoted) { if (c !== '"') row[row.length - 1] += c; else if (s[i + 1] === '"') { row[row.length - 1] += c; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === ",") row.push("")
    else if (c === "\n") rows.push([""])
    else if (c !== "\r") row[row.length - 1] += c
  }
  const [head = [], ...rest] = rows.filter((r) => r.length > 1 || r[0])
  return rest.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])))
}
const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
export const writeCsv = (rows: string[][]) => rows.map((r) => r.map(cell).join(",")).join("\n") + "\n"

export type Old = { address: string; sku: string }
export type New = { handle: string; skus: string[] }
/** The web path as the PIM writes it: small letters and digits joined by hyphens. */
export const slug = (s: string) => decodeURIComponent(s).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")

export function match(old: Old[], products: New[], base: string) {
  const bySku = new Map<string, Set<string>>(), handles = new Set(products.map((p) => p.handle)), uses = new Map<string, number>(), paths = new Map<string, number>()
  for (const p of products) for (const sku of p.skus) bySku.set(sku, (bySku.get(sku) ?? new Set()).add(p.handle))
  const last = (address: string) => slug(new URL(address).pathname.split("/").filter(Boolean).at(-1) ?? "")
  for (const o of old) if (o.sku) uses.set(o.sku, (uses.get(o.sku) ?? 0) + 1)
  for (const address of new Set(old.flatMap((o) => o.address || []))) paths.set(last(address), (paths.get(last(address)) ?? 0) + 1)
  const moves: { from: string; to: string; by: string }[] = [], left: { from: string; sku: string; why: string }[] = []
  const seen = new Set<string>()
  for (const o of old) {
    if (!o.address) { left.push({ from: "", sku: o.sku, why: "its old address is not known" }); continue }
    if (seen.has(o.address)) continue
    seen.add(o.address)
    const path = new URL(o.address).pathname, same = last(o.address), found = o.sku ? bySku.get(o.sku) : undefined
    const go = (handle: string, by: string) => moves.push({ from: path, to: `${base}/products/${encodeURIComponent(handle)}`, by })
    if (found?.size === 1 && uses.get(o.sku) === 1) go([...found][0]!, "SKU")
    else if (handles.has(same) && paths.get(same) === 1) go(same, "address")
    else left.push({ from: path, sku: o.sku, why: found ? "its SKU belongs to more than one product" : handles.has(same) ? "another old address is written almost the same" : "not in the new shop yet" })
  }
  return { moves, left }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [, , file, base, out] = process.argv, { MEDUSA_URL, MEDUSA_KEY } = process.env
  if (!file || !base || !out || !MEDUSA_URL || !MEDUSA_KEY) { console.error("See the first lines of this file for how to run it"); process.exit(2) }
  const products: New[] = []
  for (let count = 1; products.length < count; ) {
    const r = await fetch(`${MEDUSA_URL}/store/products?limit=100&offset=${products.length}&order=id&fields=handle,*variants`, { headers: { "x-publishable-api-key": MEDUSA_KEY } })
    if (!r.ok) throw new Error(`Medusa answered ${r.status}`)
    const body = (await r.json()) as { count: number; products: { handle: string; variants: { sku: string | null }[] }[] }
    if (!body.products.length) break
    count = body.count
    products.push(...body.products.map((p) => ({ handle: p.handle, skus: p.variants.flatMap((v) => (v.sku ? [v.sku] : [])) })))
  }
  const rows = readCsv(readFileSync(file, "utf8")), column = Object.keys(rows[0] ?? {}).find((k) => /address/i.test(k))
  if (!column) throw new Error("No column with \"address\" in its name")
  const { moves, left } = match(rows.map((r) => ({ address: r[column]!, sku: r.SKU ?? "" })), products, base.replace(/\/+$/, ""))
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, "redirects.csv"), writeCsv([["source", "target", "code", "matched by"], ...moves.map((m) => [m.from, m.to, "301", m.by])]))
  writeFileSync(join(out, "for-a-person.csv"), writeCsv([["source", "SKU", "why"], ...left.map((l) => [l.from, l.sku, l.why])]))
  console.log(`${moves.length} matched, ${left.length} for a person, ${products.length} products in the new shop.`)
}
