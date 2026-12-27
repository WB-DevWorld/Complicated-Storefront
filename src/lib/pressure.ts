import { channel } from "node:diagnostics_channel"
import type { IncomingMessage, ServerResponse } from "node:http"
import { performance } from "node:perf_hooks"
import { ENDLESS } from "@/seo/files"
import { atMost } from "./limit"

/**
 * Whom to serve first when more is asked than this copy can make. Limits for each visitor don't stop a flood
 * from thousands of addresses, and a page costs about 40 ms of the one processor core that makes pages: without
 * this, a try with 60 robot pages a second made customers wait 20 seconds, and 150 ended the process for want
 * of memory (tests/scale/flood.test.ts, 26 December 2026).
 *
 * Nothing here is felt while there is time for everybody. Under pressure, whoever has no cookie of this shop
 * gets a page that costs nothing and asks again by itself after a few seconds, with a cookie: then they count
 * as a person. Programs that open one link after the other keep no cookies.
 */
type State = { open: number; /** How much of the last quarter of a second this process worked, from 0 to 1. */ used: number; follows: boolean }
// Next.js may load this file more than once in a process.
const state = ((globalThis as { __pressure?: State }).__pressure ??= { open: 0, used: 0, follows: false })

/** Pictures and files wait for others more than they work, so they don't count. */
const LIGHT = /\/(media|icons|_next|assets)\/|^\/healthz/
/** Counts the requests that are being answered. Called once, when the server starts. */
export function followRequests() {
  if (state.follows) return
  state.follows = true
  let since = performance.eventLoopUtilization()
  setInterval(() => { const now = performance.eventLoopUtilization(); state.used = performance.eventLoopUtilization(now, since).utilization; since = now }, 250).unref()
  channel("http.server.request.start").subscribe((message) => {
    const { request, response } = message as { request: IncomingMessage; response: ServerResponse }
    if (LIGHT.test(request.url ?? "")) return
    state.open++
    response.once("close", () => { state.open-- })
  })
}

export type Asker = "person" | "somebody" | "robot-like"
/** How many may be waiting for a page, this one included, before each is asked to come back. The second number holds even when the process has time, as when Medusa is slow: each waiting page takes memory. */
const ROOM: Record<Asker, [busy: number, most: number]> = { "robot-like": [4, 30], somebody: [8, 60], person: [24, 150] }
export const hasRoom = (asker: Asker, open: number, use: number) => open <= ROOM[asker][use > 0.9 ? 0 : 1]

/** Pages with goods and words. A basket, a checkout, an order, an account and a form are never turned away here. */
const PAGE = /^\/s\/[^/]+\/([a-z]{2}\/[a-z]{2}(\/(?!(basket(?!\/shared)|checkout|order|waiting|account|viewing)(\/|$)).*)?|choose)?$/
/** Filters and sorting, which robots.txt closes, and links of the kind that robots try in every shop. */
const ODD = /^(add[-_]to[-_]|remove_|orderby$|filter_|per_page$|share$)/
const oddly = (asked: URLSearchParams) => [...asked.keys()].some((k) => ODD.test(k) || ENDLESS.some((x) => `${k}=`.startsWith(x)))

/** Who asks for this page, or null for what is always answered. */
export function askerOf(shop: string, path: string, asked: URLSearchParams, cookies: string[]): Asker | null {
  if (!PAGE.test(path)) return null
  if (cookies.some((name) => name.replace(/^__Secure-/, "").startsWith(`sf_${shop}_`))) return "person"
  return oddly(asked) && !path.endsWith("/search/suggest") ? "robot-like" : "somebody"
}

const mayTell = atMost(60_000)
/** Whether to make this page now. Once a minute the log says that somebody was asked to come back. */
export function roomFor(shop: string, asker: Asker): boolean {
  if (hasRoom(asker, state.open, state.used)) return true
  if (mayTell("busy", 1)) console.error(JSON.stringify({ event: "shop_busy", storefront: shop, asker, open: state.open }))
  return false
}
