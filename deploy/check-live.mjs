// Reads a running shop from outside, the way a customer does. It only reads: no basket, no order.
//   node deploy/check-live.mjs <staging|production> [commit]
// With EDGE_KEY it asks the shop's own server directly, before the website sends anybody there.
// With a commit it first waits, up to WAIT_SECONDS, until the shop reports it.
import { shopsOf } from "./render.mjs"

/** Reads one address of a shop and never throws. With `key` it asks the shop's own server directly; with `tester` it is one of the testers edge/worker.mjs lets in. */
export function reader(shop, { get = fetch, asked = 30_000, key, tester } = {}) {
  const host = `https://${shop.hosts[0]}`, base = shop.publicOrigin + shop.publicPath
  return async (url) => {
    try {
      const direct = key && url.startsWith(base)
      const r = await get(direct ? url.replace(shop.publicOrigin, host) : url, { redirect: "manual", signal: AbortSignal.timeout(asked), headers: { "user-agent": "storefront-release-check", ...(direct ? { "x-edge-key": key } : url.startsWith(base) && tester ? { cookie: `shop-tester=${encodeURIComponent(tester)}` } : {}) } })
      // A refusal may be Cloudflare's and not the shop's. The ray finds it under Security, Events.
      const why = r.status >= 400 && r.headers.get("cf-ray") ? `ray ${r.headers.get("cf-ray")}${r.headers.get("cf-mitigated") ? `, Cloudflare's ${r.headers.get("cf-mitigated")}` : ""}` : undefined
      return { status: r.status, headers: r.headers, body: await r.text(), why }
    } catch (error) { return { status: 0, headers: new Headers(), body: "", why: error?.cause?.code ?? error?.message } }
  }
}

/** `get` is fetch, or a stand-in with the same shape. `brief` reads only the home and one product, for a shop beside one that was checked in full on the same server. Returns the failures, in words. */
export async function check(shop, { get = fetch, brief = false, commit, wait = 600, asked = 30_000, website = true, key, tester, log = console.log } = {}) {
  const failed = []
  const say = (ok, what, more = "") => { log(`${ok ? "pass" : "FAIL"}  ${what}${ok || !more ? "" : `: ${more}`}`); if (!ok) failed.push(what); return ok }
  const answer = (r) => `${r.status} ${r.why ?? ""}`.trim()
  const read = reader(shop, { get, asked, key, tester })
  const host = `https://${shop.hosts[0]}`, base = shop.publicOrigin + shop.publicPath, country = shop.checkoutCountries[0] ?? shop.seo?.indexedCountries?.[0] ?? "gh"
  const home = `${base}/${country}/${shop.defaultLanguage}`

  const productOn = (body) => body.match(new RegExp(`href="(${shop.publicPath}/${country}/${shop.defaultLanguage}/products/[^"?#]+)"`))?.[1]
  if (brief) {
    const r = await read(home), product = productOn(r.body)
    say(r.status === 200, `${shop.publicPath}: the home opens`, answer(r))
    if (product) { const p = await read(shop.publicOrigin + product); say(p.status === 200, `${shop.publicPath}: a product page opens`, answer(p)) }
    else log(`note  ${shop.publicPath}: the home shows no product`)
    return failed
  }

  // Several answers in a row, so a shop that keeps restarting does not pass.
  let last = "", row = 0
  for (const until = Date.now() + wait * 1000; row < 6; ) {
    const r = await read(`${host}/healthz`)
    let release; try { release = JSON.parse(r.body).release } catch { /* not the shop */ }
    last = r.status === 200 && release ? `release ${release}` : answer(r)
    row = r.status === 200 && release && (!commit || release === commit) ? row + 1 : 0
    if (Date.now() > until) break
    if (!row) await new Promise((done) => setTimeout(done, Math.min(5000, wait * 100)))
  }
  if (!say(row >= 6, commit ? `the shop runs ${commit.slice(0, 7)}` : "the shop is healthy", last)) return failed

  const front = await read(base)
  say(front.status === 200, "the country page opens", answer(front))
  const style = front.body.match(/href="([^"]+\/_next\/static\/[^"]+\.css[^"]*)"/)?.[1]
  if (say(Boolean(style), "the page names its styles")) {
    const file = await read(new URL(style, base).href)
    say(file.status === 200 && file.headers.get("access-control-allow-origin") === "*", "its styles load from the hosting address", `${file.status}`)
  }
  for (const [path, what] of [["", "the shop's home"], ["/products", "the product list"], ["/basket", "the basket"]]) {
    const r = await read(home + path)
    say(r.status === 200, `${what} opens`, answer(r))
    say(/no-store|private/.test(r.headers.get("cache-control") ?? "") && !["HIT", "REVALIDATED", "STALE"].includes(r.headers.get("cf-cache-status") ?? ""), `${what} is not cached`, r.headers.get("cache-control") ?? "no cache-control")
    if (path !== "/products") continue
    const product = productOn(r.body)
    if (product) say((await read(shop.publicOrigin + product)).status === 200, "a product page opens")
    else log("note  the product list is empty")
  }
  // A shop that wants no country in search, such as staging, has no sitemap.
  const searched = Boolean(shop.seo?.indexedCountries?.length)
  for (const path of ["/sw.js", "/robots.txt", "/sitemap.xml", "/manifest.webmanifest"]) {
    const none = path === "/sitemap.xml" && !searched, r = await read(base + path)
    say(r.status === (none ? 404 : 200), none ? "it offers search engines no sitemap" : `${path} opens`, answer(r))
  }
  if (host !== shop.publicOrigin) {
    const r = await read(host + shop.publicPath)
    say(r.status === 308 && r.headers.get("location") === base, "the hosting address sends people to the public one", `${r.status}`)
    // The rest of that website must be as it was.
    if (website && !key) for (const path of ["/", "/gh/"]) say((await read(shop.publicOrigin + path)).status === 200, `the website's own ${path} still opens`)
    // Crawlers read only the website's file, so the shop's lines must be in it once everybody can come.
    if (website && !key && !tester) {
      const [ours, theirs] = [await read(`${base}/robots.txt`), await read(`${shop.publicOrigin}/robots.txt`)]
      say(theirs.status === 200 && theirs.body.includes(ours.body.trim()), "the website's robots.txt has the shop's lines", `${theirs.status}`)
    }
  }
  return failed
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [environment, commit] = process.argv.slice(2)
  let failed = 0
  // Staging's test shops share the first one's server, and many quick requests were once refused.
  for (const [i, shop] of shopsOf(environment).entries()) failed += (await check(shop, { brief: i > 0, commit, wait: Number(process.env.WAIT_SECONDS ?? 600), key: process.env.EDGE_KEY || undefined, tester: process.env.TESTER_KEY || undefined })).length
  process.exitCode = failed ? 1 : 0
}
