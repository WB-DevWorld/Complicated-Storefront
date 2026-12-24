// Checks a running shop the way a search engine sees it: raw HTML, no browser, no scripts.
//   node scripts/seo-audit.ts https://example.com/shop [pages to read, 60 when left out, or all] [--json report.json]
// It reads robots.txt, the sitemaps and a spread of pages, prints what is wrong and ends with 1 if
// anything is. It also lists what is weak: words worth rewriting and facts worth adding, which never fail the run. tests/seo runs the same checks on every change.
import { writeFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { parseArgs } from "node:util"

export type Answer = { status: number; headers: Record<string, string | string[] | undefined>; body: string }
export type Get = (url: string) => Promise<Answer>
type Tag = Record<string, string>

const decode = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
export function tags(html: string, name: string): Tag[] {
  return [...html.matchAll(new RegExp(`<${name}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, "gi"))].map((m) =>
    Object.fromEntries([...m[1]!.matchAll(/([^\s=/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((a) => [a[1]!.toLowerCase(), decode(a[2] ?? a[3] ?? a[4] ?? "")])))
}
const inside = (html: string, name: string) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "gi"))].map((m) => decode(m[1]!.replace(/<[^>]+>/g, "")).trim())

export function read(html: string) {
  const data: unknown[] = [], broken: string[] = []
  for (const m of html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { data.push(JSON.parse(m[1]!)) } catch { broken.push(m[1]!.slice(0, 80)) }
  }
  const page = html.replace(/<script\b[\s\S]*?<\/script>/gi, ""), head = page.split(/<\/head>/i)[0]!
  const metas = tags(head, "meta"), links = tags(head, "link")
  const meta = (name: string) => metas.find((m) => m.name === name || m.property === name)?.content
  return {
    titles: inside(head, "title"), description: meta("description"), robots: meta("robots") ?? "", image: meta("og:image"), ogUrl: meta("og:url"),
    canonicals: links.filter((l) => l.rel === "canonical").map((l) => l.href!),
    versions: new Map(links.filter((l) => l.rel === "alternate" && l.hreflang).map((l) => [l.hreflang!, l.href!])),
    lang: tags(page, "html")[0]?.lang, text: (inside(page, "main")[0] ?? "").replace(/\s+/g, " "), h1: inside(page, "h1"), pictures: tags(page, "img"), anchors: tags(page, "a"), data, broken, head,
  }
}
/** Every object of one schema.org type, however deep. */
export function ofType(data: unknown, type: string): Record<string, any>[] {
  if (Array.isArray(data)) return data.flatMap((x) => ofType(x, type))
  if (!data || typeof data !== "object") return []
  const o = data as Record<string, unknown>
  return [...([o["@type"]].flat().includes(type) ? [o] : []), ...Object.values(o).flatMap((x) => ofType(x, type))]
}

/** Whether robots.txt lets a crawler read an address, by the rules of RFC 9309: its own groups, or the * groups; the longest rule wins and Allow wins a tie. */
export function mayCrawl(robots: string, agent: string, address: string): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = []
  let open = false
  for (const line of robots.split(/\r?\n/)) {
    const [, key = "", value = ""] = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line) ?? []
    const k = key.toLowerCase(), v = value.trim()
    if (k === "user-agent") { if (!open) groups.push({ agents: [], rules: [] }); groups.at(-1)!.agents.push(v.toLowerCase()); open = true }
    else if (k === "allow" || k === "disallow") { open = false; if (v) groups.at(-1)?.rules.push({ allow: k === "allow", path: v }) }
  }
  const mine = groups.filter((g) => g.agents.includes(agent.toLowerCase()))
  const rules = (mine.length ? mine : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules)
  const url = new URL(address), path = url.pathname + url.search
  const hit = rules.filter((r) => new RegExp(`^${r.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$")}`).test(path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))[0]
  return hit?.allow ?? true
}

/** Search engines, then the AI services that show or fetch pages for people. */
export const CRAWLERS = ["Googlebot", "Googlebot-Image", "Bingbot", "Applebot", "DuckDuckBot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "Perplexity-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended"]
const locs = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}>\\s*<loc>([^<]*)</loc>`, "g"))].map((m) => decode(m[1]!))
/** Addresses a crawler may index apart from the plain ones. */
const KNOWN = new Set(["page"])

export async function audit(base: string, get: Get, most = 60) {
  const wrong: string[] = [], origin = new URL(base).origin
  /** What a person should improve, by kind, with the pages it is true of. */
  const weak = new Map<string, string[]>()
  const better = (fine: unknown, kind: string, at: string) => { if (!fine) weak.set(kind, [...(weak.get(kind) ?? []), at]) }
  const linked = new Map<string, string>(), said = new Map<string, string>(), bodies = new Map<string, string>()
  const need = (ok: unknown, what: string) => { if (!ok) wrong.push(what) }

  const robots = await get(`${origin}/robots.txt`)
  const rules = robots.status === 200 ? robots.body : ""
  need(robots.status === 200 || robots.status === 404, `robots.txt answered ${robots.status}: crawlers stop when it fails`)

  const index = await get(`${base}/sitemap.xml`)
  need(index.status === 200, `sitemap.xml answered ${index.status}`)
  const files = locs(index.body, "sitemap"), listed: string[] = []
  need(files.length, "sitemap.xml lists no sitemaps")
  for (const file of files) {
    const answer = await get(file)
    need(answer.status === 200, `${file} answered ${answer.status}`)
    const found = locs(answer.body, "url")
    need(found.length <= 50_000 && Buffer.byteLength(answer.body) < 50_000_000, `${file} is larger than search engines take`)
    listed.push(...found)
  }
  const all = new Set(listed)
  need(all.size === listed.length, `${listed.length - all.size} addresses are in the sitemaps twice`)
  for (const u of all) if (!(u === base || u.startsWith(`${base}/`))) wrong.push(`${u} is in a sitemap but not in this shop`)
  if (rules) for (const crawler of CRAWLERS) for (const u of [base, ...[...all].slice(0, 5)]) need(mayCrawl(rules, crawler, u), `robots.txt keeps ${crawler} away from ${u}`)

  // The first of every kind of page, then an even spread of the rest.
  const list = [...all], step = Math.max(1, list.length / most)
  const sample = [...new Set([...Array.from({ length: Math.min(most, list.length) }, (_, i) => list[Math.floor(i * step)]!)])]
  const titles = new Map<string, string>(), pages = new Map<string, ReturnType<typeof read>>()
  for (const url of sample) {
    const answer = await get(url), at = url.slice(origin.length)
    need(answer.status === 200, `${at} is in a sitemap and answered ${answer.status}`)
    if (answer.status !== 200) continue
    const p = read(answer.body); pages.set(url, p)
    need(p.titles.length === 1 && p.titles[0], `${at} has ${p.titles.length} titles in its head`)
    const title = p.titles[0] ?? "", country = url.slice(base.length).split("/").slice(1, 3).join("/")
    need(!titles.has(`${country} ${title}`), `${at} has the same title as ${titles.get(`${country} ${title}`)}`)
    titles.set(`${country} ${title}`, at)
    better(title.length <= 65, "Title longer than a result shows (65 letters)", at)
    better(title.length >= 15, "Title shorter than 15 letters", at)
    const words = `${country} ${p.description}`, twin = said.get(words)
    better(!twin, "Same description as another page", `${at} and ${twin}`)
    said.set(words, at)
    // Two addresses of one country with the same main text compete with each other.
    if (p.text.length > 200) { const text = `${country} ${p.text}`, same = bodies.get(text); need(!same, `${at} shows the same as ${same}`); bodies.set(text, at) }
    need((p.description?.length ?? 0) >= 20 && p.description!.length <= 200, `${at} has a description of ${p.description?.length ?? 0} letters`)
    need(p.canonicals.length === 1 && p.canonicals[0] === url, `${at} names ${p.canonicals.join(" and ") || "no address"} as its own`)
    need(!/noindex|none/i.test(`${p.robots} ${answer.headers["x-robots-tag"] ?? ""}`), `${at} is in a sitemap and says noindex`)
    need(p.h1.length === 1 && p.h1[0], `${at} has ${p.h1.length} main headings`)
    need(p.ogUrl === url, `${at} gives link previews the address ${p.ogUrl}`)
    need(p.lang, `${at} doesn't say its language`)
    need(p.pictures.every((i) => "alt" in i), `${at} has a picture without alt`)
    need(!p.broken.length, `${at} has structured data that can't be read: ${p.broken[0]}`)
    // A page that names versions names itself among them, and every version is one a crawler may list.
    if (p.versions.size) need([...p.versions.values()].includes(url), `${at} leaves itself out of its language links`)
    for (const [code, to] of p.versions) if (code !== "x-default") need(all.has(to), `${at} names ${to} for ${code}, which no sitemap lists`)
    if (/\/products\/[^/]+$/.test(url)) {
      const item = [...ofType(p.data, "ProductGroup"), ...ofType(p.data, "Product")][0]
      need(item?.name, `${at} has no product data`)
      const offers = ofType(p.data, "Offer")
      need(offers.length, `${at} has no price in its product data`)
      for (const o of offers) need(Number(o.price) > 0 && /^[A-Z]{3}$/.test(o.priceCurrency) && o.url?.startsWith(url), `${at} has a wrong offer: ${JSON.stringify(o)}`)
      better(item?.image, "Product without a picture", at)
      better((item?.description?.length ?? 0) >= 150, "Product description shorter than 150 letters", at)
      better(item?.brand, "Product without a brand", at)
      better(item?.additionalProperty?.length, "Product without specifications", at)
      better(item?.category, "Product in no category", at)
      better(ofType(p.data, "Product").some((x) => x.gtin), "Product without a maker's barcode (GTIN)", at)
      need(ofType(p.data, "BreadcrumbList").length, `${at} has no trail in its data`)
    }
    // What a crawler would follow from here: nothing endless, and nothing outside the listed countries.
    for (const a of p.anchors) {
      if (!a.href || /nofollow/.test(a.rel ?? "")) continue
      const to = new URL(a.href, url)
      if (to.href !== base && !to.href.startsWith(`${base}/`)) continue
      const extra = [...to.searchParams.keys()].filter((k) => !KNOWN.has(k) && !(k === "v" && /\/products\//.test(to.pathname)))
      need(!extra.length, `${at} links to ${to.pathname}${to.search} without nofollow`)
      to.hash = ""
      if (!extra.length && !linked.has(to.href)) linked.set(to.href, at)
    }
  }
  // Links that lead nowhere, and links that go round by a redirect. Pages read above are known to answer.
  const unread = [...linked].filter(([url]) => !pages.has(url)), few = Math.max(1, unread.length / Math.max(most, 60))
  const tried = unread.filter((_, i) => Math.floor(i / few) !== Math.floor((i - 1) / few))
  for (const [url, from] of tried) {
    const { status } = await get(url)
    need(status < 400, `${from} links to ${url.slice(origin.length)}, which answered ${status}`)
    better(status < 300 || status >= 400, "Link that goes round by a redirect", `${from} to ${url.slice(origin.length)}`)
  }
  // Only a full reading can say that no page links to one.
  if (pages.size === all.size) for (const url of all) better(linked.has(url) || url === base, "Page no other page links to", url.slice(origin.length))
  // If one page names another as its version, the other names it back.
  for (const [url, p] of pages) for (const [code, to] of p.versions) {
    const other = pages.get(to)
    if (other && code !== "x-default") need([...other.versions.values()].includes(url), `${to} doesn't name ${url} back`)
  }
  const first = list.find((u) => !/\/products\//.test(u))
  if (first) {
    for (const nothing of [`${first}/products/no-such-product-${sample.length}`, `${first}/no-such-page`]) need((await get(nothing)).status === 404, `${nothing} should answer 404`)
  }
  return { wrong: [...new Set(wrong)], sitemaps: files.length, listed: all.size, read: pages.size, links: linked.size, weak: Object.fromEntries(weak) }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { json: { type: "string" } } })
  const base = positionals[0]?.replace(/\/+$/, "")
  if (!base) { console.error("Give the shop's address, such as https://example.com/shop"); process.exit(2) }
  const result = await audit(base, async (url) => {
    const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "storefront-seo-audit" }, signal: AbortSignal.timeout(20_000) })
    return { status: r.status, headers: Object.fromEntries(r.headers), body: await r.text() }
  }, positionals[1] === "all" ? Infinity : Number(positionals[1]) || 60)
  if (values.json) writeFileSync(values.json, JSON.stringify({ shop: base, at: new Date().toISOString(), ...result }, null, 2))
  for (const w of result.wrong) console.log(`- ${w}`)
  for (const [kind, pages] of Object.entries(result.weak)) console.log(`Worth improving. ${kind}: ${pages.length}, such as ${pages.slice(0, 3).join(", ")}`)
  console.log(`${result.wrong.length} problems. ${result.sitemaps} sitemaps, ${result.listed} addresses, ${result.read} pages read.`)
  process.exit(result.wrong.length ? 1 : 0)
}
