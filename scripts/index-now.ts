// Tells Bing and the other engines of indexnow.org which pages of a running shop changed. Google doesn't take part.
//   node scripts/index-now.ts https://example.com/shop [hours to look back, 2 when left out] [--dry]
// It reads the shop from outside, as anybody can: its key at /indexnow.txt and the change dates in its sitemaps.
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>
const ENGINE = "https://api.indexnow.org/indexnow"
/** The most one message takes. */
const MOST = 10_000
const plain = (s: string) => s.replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")

/** The addresses in a sitemap that changed at or after a time. One without a date is left out: it would be news every time. */
export const changed = (xml: string, since: number) => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].flatMap(([, row = ""]) => {
  const loc = /<loc>([^<]*)<\/loc>/.exec(row)?.[1], at = Date.parse(/<lastmod>([^<]*)<\/lastmod>/.exec(row)?.[1] ?? "")
  return loc && at >= since ? [plain(loc)] : []
})

export async function tell(base: string, since: number, dry = false, get: Fetch = fetch): Promise<{ urls: string[]; answers: number[] }> {
  const read = async (url: string) => {
    const r = await get(url, { redirect: "manual", signal: AbortSignal.timeout(20_000) })
    if (r.status !== 200) throw new Error(`${url} answered ${r.status}`)
    return r.text()
  }
  const key = (await read(`${base}/indexnow.txt`)).trim()
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw new Error(`${base}/indexnow.txt holds no key`)
  const files = [...(await read(`${base}/sitemap.xml`)).matchAll(/<sitemap>\s*<loc>([^<]*)<\/loc>/g)].map((m) => plain(m[1]!)), urls = new Set<string>()
  for (const file of files) for (const url of changed(await read(file), since)) if (url === base || url.startsWith(`${base}/`)) urls.add(url)
  const all = [...urls], answers: number[] = []
  for (let i = 0; !dry && i < all.length; i += MOST) {
    const r = await get(ENGINE, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/indexnow.txt`, urlList: all.slice(i, i + MOST) }), signal: AbortSignal.timeout(20_000) })
    answers.push(r.status)
    // 202 means that the key will be checked later.
    if (r.status !== 200 && r.status !== 202) throw new Error(`IndexNow answered ${r.status}`)
  }
  return { urls: all, answers }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { positionals: [address, hours], values } = parseArgs({ allowPositionals: true, options: { dry: { type: "boolean" } } })
  if (!address) { console.error("Give the shop's address, such as https://example.com/shop"); process.exit(2) }
  const { urls, answers } = await tell(address.replace(/\/+$/, ""), Date.now() - (Number(hours) || 2) * 3_600_000, values.dry)
  console.log(values.dry ? `${urls.length} pages changed. Nothing was sent.` : `${urls.length} pages changed. Answers: ${answers.join(", ") || "none needed"}.`)
}
