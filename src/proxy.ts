import { timingSafeEqual } from "node:crypto"
import { type NextRequest, NextResponse } from "next/server"
import { busy } from "./lib/busy"
import { closedPage, stillOpen } from "./lib/closed"
import { live, secret, type Storefront, storefronts } from "./lib/config"
import { doorStep, signInPlaces } from "./lib/door"
import { isCountry, languagesFor, listOfCountries, onlyCountry } from "./lib/countries"
import { allow, atMost, costly, mayRead } from "./lib/limit"
import { askerOf, roomFor } from "./lib/pressure"
import { ENDED, originalId, previewGate, strangerTo } from "./lib/preview"
import { noteCampaign } from "./lib/campaign"
import { noteReferral } from "./lib/referral"
import { resolve } from "./lib/resolve"
import { visitorOf } from "./lib/visitor-address"
import { countVisit, measures } from "./measure/tally"
import { isPerson, opensPage, sourceOf } from "./measure/visitor"

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** No website may show a shop in a frame, so none can trick its customers. The dashboard may show a draft, beside its form. A browser follows this and not X-Frame-Options when both are there. */
const framers = (shop: Storefront) => (shop.preview && live.dashboard) || "'none'"

/** Only the shop's own scripts run. Forms go to the shop, or on to its payment page. */
export function policy(shop: Storefront, nonce: string, worker = false) {
  const assets = process.env.BUILT_ASSET_ORIGIN ?? ""
  const pages = [...new Set(shop.payments.flatMap((p) => p.hosts))].map((h) => `${shop.publicOrigin.startsWith("https:") ? "https" : "http"}://${h}`)
  // Signing out everywhere is a form that ends at AccessLobby.
  pages.push(...signInPlaces(shop))
  // The offline worker's own policy: it fetches the shop's files, and follows a picture to its own site.
  const connect = worker ? `${assets} https:` : ""
  const dev = process.env.NODE_ENV === "development" ? "'unsafe-eval'" : ""
  return Object.entries({
    "default-src": "'self'", "script-src": `'self' ${assets} 'nonce-${nonce}' 'strict-dynamic' ${dev}`, "style-src": `'self' ${assets} 'unsafe-inline'`,
    "img-src": "'self' https: data:", "font-src": `'self' ${assets}`, "connect-src": `'self' ${connect}`, "worker-src": "'self'", "manifest-src": "'self'",
    "object-src": "'none'", "base-uri": "'none'", "frame-ancestors": framers(shop), "form-action": `'self' ${pages.join(" ")}`,
  }).map(([k, v]) => `${k} ${v.replace(/\s+/g, " ").trim()}`).join("; ")
}

/**
 * A private order link, the link of a conversation and the newsletter's confirming link are keys to something, so nobody may note them down.
 * "no-transform" stops Cloudflare from adding its visitor counter, which would report the page's address,
 * and the next page learns only which website somebody came from.
 */
const SECRET_ADDRESS = /^\/s\/[^/]+\/[a-z]{2}\/[a-z]{2}\/(order\/.|help\/talk\/.|newsletter\/?$)/
const KEEP_ADDRESS = { "cache-control": "private, no-store, no-transform", "referrer-policy": "strict-origin" }

/** A visit begins with a page opened from outside the shop. Coming back from paying is not one. */
function visited(shop: Storefront, path: string, request: NextRequest) {
  const [, , , country = "", , part = ""] = path.split("/"), { headers } = request
  if (!measures(shop) || (country !== "choose" && country.length !== 2) || /^(checkout|order|waiting|account)$/.test(part) || !opensPage(headers) || !isPerson(headers)) return
  const source = sourceOf(shop, request.nextUrl.searchParams, headers)
  if (source) countVisit({ shop, country: country === "choose" ? null : country }, source)
}

const listSeen = (shop: Storefront) => `sf_${shop.id}_countries`
/**
 * A shop with one country to buy in opens there. Only for a person who opens the shop's own address. A program
 * reads the list of countries. So does somebody who opened that list before (`sf_<shop>_countries`), and somebody
 * the website in front says is in another country: the list tells them that the shop doesn't deliver there.
 */
function opensIn(shop: Storefront, { headers, cookies }: NextRequest) {
  const country = onlyCountry(shop), from = (headers.get("cf-ipcountry") ?? "").toLowerCase()
  if (!country || (isCountry(from) && from !== country) || cookies.has(listSeen(shop)) || !opensPage(headers) || !isPerson(headers)) return undefined
  return `${shop.publicOrigin}${shop.publicPath}/${country}/${languagesFor(shop, country)[0]}`
}

const PLAIN = { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" }

/** Whom to count. Once an hour the log says that a shop's limits can't work. */
const mayComplain = atMost(3_600_000)
function counted(shop: Storefront, request: NextRequest) {
  const visitor = visitorOf(shop, request.headers)
  if (!visitor && mayComplain(shop.id, 1)) console.error(JSON.stringify({ event: "visitor_unknown", storefront: shop.id }))
  return visitor
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  if (pathname === "/healthz" || pathname === "/healthz/shops" || pathname === "/health/alerts") return NextResponse.next()

  const host = request.headers.get("host") ?? ""
  const step = doorStep(host, pathname)
  if (step) {
    if (request.method !== "GET") return new NextResponse("Method not allowed", { status: 405, headers: { allow: "GET" } })
    const to = request.nextUrl.clone()
    to.pathname = `/door/${step}`
    const answer = NextResponse.rewrite(to)
    answer.headers.set("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'")
    return answer
  }
  // Whoever has no pass learns nothing about a draft, and nobody asks the dashboard for them.
  if (live.each && strangerTo(host, request.nextUrl, (name) => request.cookies.get(name)?.value)) return new NextResponse(ENDED, { status: 403, headers: { ...PLAIN, "content-security-policy": `frame-ancestors ${live.dashboard ?? "'none'"}` } })
  const look = async () => resolve(live.each ? await live.each.at(host, pathname) : storefronts(), host, pathname)
  let found: Awaited<ReturnType<typeof look>>
  try { found = await look() } catch (error) {
    if (!live.each) throw error
    // The dashboard is away, and nobody here has ever had this shop. A search engine must not take that for a shop that is gone.
    return new NextResponse("We can't open this shop at the moment. Please try again in a minute.", { status: 503, headers: { ...PLAIN, "retry-after": "30" } })
  }
  // Without "no-store" the CDN keeps the answer for an address like /new-shop/sw.js, and the shop that opens there a minute later seems broken.
  if (found.kind === "none") return new NextResponse("Page not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" } })
  // No browser may remember the way from an earlier domain: if the shop goes back to it, the two redirects would send people round and round.
  if (found.kind === "redirect") return NextResponse.redirect(found.to + search, { status: found.permanent ? 308 : 307, headers: found.former ? { "cache-control": "no-store" } : {} })

  if (found.storefront.preview) {
    const stop = previewGate(found.storefront, request.nextUrl, (name) => request.cookies.get(name)?.value)
    if (stop) { stop.headers.set("content-security-policy", `frame-ancestors ${framers(found.storefront)}`); return stop }
    if (!/\/media\/|\/icons\//.test(found.path)) {
      await live.refresh?.(originalId(found.storefront.id))
      found = await look()
      if (found.kind !== "page") return new NextResponse("This draft has changed. Open it again from the dashboard.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex", "cache-control": "no-store" } })
    }
  }
  // The hosting address is not a second public copy of the shop: people there go to the public one.
  const { edgeKeyEnv, publicOrigin } = found.storefront
  const fromFront = Boolean(edgeKeyEnv) && same(request.headers.get("x-edge-key") ?? "", secret(edgeKeyEnv!, found.storefront))
  if (edgeKeyEnv && !fromFront) {
    // Permanent for search engines, but no browser may remember it, in case the set-up was wrong.
    return NextResponse.redirect(publicOrigin + pathname + search, { status: 308, headers: { "cache-control": "no-store" } })
  }
  if (found.storefront.closed && !stillOpen(found.storefront, found.path)) return closedPage(found.storefront, found.path)
  if (request.method !== "GET" && request.method !== "HEAD") {
    // A form may only be sent from the shop's own pages. Medusa's notice is no form: it is signed instead.
    if (found.path !== `/s/${found.storefront.id}/order-placed` && request.headers.get("origin") !== publicOrigin) return new NextResponse("This form was not sent from the shop", { status: 403 })
    const visitor = counted(found.storefront, request)
    // Speed reports, page views, open pages and Medusa's notices have their own counts, so they never use up somebody's forms.
    const kind = /\/(vitals|visits|viewing|order-placed)$/.exec(found.path)?.[1] ?? ""
    if (visitor && !allow(`${kind}|${found.storefront.id}|${visitor}`)) return new NextResponse("Too many requests. Please wait a minute.", { status: 429, headers: { "retry-after": "60" } })
  }
  if (request.method === "GET" || request.method === "HEAD") {
    const asker = askerOf(found.storefront.id, found.path, request.nextUrl.searchParams, request.cookies.getAll().map((c) => c.name))
    if (asker && !roomFor(found.storefront.id, asker)) return busy(found.storefront, found.path, "crowd", `frame-ancestors ${framers(found.storefront)}`)
  }
  const read = costly(found.path, request.nextUrl.searchParams)
  if (read) {
    const visitor = counted(found.storefront, request)
    if (visitor && !mayRead(read, `${found.storefront.id}|${visitor}`)) return busy(found.storefront, found.path, read, `frame-ancestors ${framers(found.storefront)}`)
  }
  const at = pathname.replace(/\/+$/, "")
  if (request.method === "GET" && at === found.storefront.publicPath) {
    const to = opensIn(found.storefront, request)
    // Before the visit is counted: the browser asks again there, and says once more where it came from.
    if (to) return NextResponse.redirect(to + search, { status: 307, headers: { "cache-control": "no-store" } })
  }
  if (request.method === "GET") visited(found.storefront, found.path, request)
  const url = request.nextUrl.clone()
  url.pathname = found.path
  const csp = policy(found.storefront, crypto.randomUUID(), found.path === `/s/${found.storefront.id}/worker`)
  const headers = new Headers(request.headers)
  headers.set("content-security-policy", csp)
  // The router's own mark on requests for the brands' domains is nothing a page needs.
  headers.delete("x-platform-key")
  const answer = NextResponse.rewrite(url, { request: { headers } })
  answer.headers.set("content-security-policy", csp)
  if (onlyCountry(found.storefront) && at === listOfCountries(found.storefront)) answer.cookies.set(listSeen(found.storefront), "1", { httpOnly: true, sameSite: "lax", secure: publicOrigin.startsWith("https:"), path: found.storefront.publicPath || "/", maxAge: 30 * 86_400 })
  noteReferral(found.storefront, request, answer)
  noteCampaign(found.storefront, request, answer)
  if (SECRET_ADDRESS.test(found.path)) for (const [name, value] of Object.entries(KEEP_ADDRESS)) answer.headers.set(name, value)
  return answer
}

export const config = { matcher: ["/((?!_next/).*)"] }
