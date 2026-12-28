import { channel } from "node:diagnostics_channel"
import type { IncomingMessage, Server, ServerResponse } from "node:http"
import { secret, storefronts } from "./config"
import { LARGEST } from "./momo"
import { resolve } from "./resolve"
import { same } from "./same"
import { visitorOf } from "./visitor-address"

/**
 * How much a visitor may send. Next.js reads the whole of a form into memory, up to 10 MB, before proxy.ts can
 * say no to it. So whoever sends more than any form here holds is refused before anything is read.
 */
/** The longest form is a customer's words in a few boxes, or a long list of goods. */
export const FORM = 100_000
/** The two forms with a picture: "I have sent the money" (order/[link]/pay/sent), and what is wrong with goods of a seller (account/orders/[id]/seller/[part]/pictures). With room for their other boxes. */
const PICTURE = LARGEST + 100_000, PAID = /^[^?]*\/order\/[^/?]+\/pay\/sent\/?(\?|$)/, WRONG = /^[^?]*\/account\/orders\/[^/?]+\/seller\/[^/?]+\/pictures\/?(\?|$)/
const withPicture = (url: string) => PAID.test(url) || WRONG.test(url)
/** What all visitors together may be sending or waiting for at one time. */
export const ALL = 48_000_000
/** Pictures together get only this much of it, so that a form without one always finds room beside them. */
export const PICTURES = 32_000_000
/** What one visitor gets: three pictures at once. A phone company shows many customers under one address. */
export const EACH = 12_000_000
/** A form has arrived by then, also on a slow phone. Node.js itself ends a picture that takes five minutes. */
const PATIENCE = 30_000

type Asked = Pick<IncomingMessage, "method" | "url" | "headers">
/** What is being sent now: by all, as pictures, and by the visitor who asks. */
type Held = { all: number; pictures: number; theirs: number }
/** How many bytes a request says it brings, or the answer it gets instead. */
export function room({ method, url = "", headers }: Asked, held: Held): { bytes: number } | { status: 411 | 413 | 503 } {
  // Every browser says how long a form is, and so do the Worker in front and Medusa. Without that, nobody knows when it ends.
  if (headers["transfer-encoding"]) return { status: 411 }
  const said = headers["content-length"], bytes = Number(said ?? 0)
  if (!bytes) return { bytes: 0 }
  // Nothing here reads what comes with a question for a page.
  if (method === "GET" || method === "HEAD") return { status: 413 }
  if (bytes > (withPicture(url) ? PICTURE : FORM)) return { status: 413 }
  const full = held.all + bytes > ALL || held.theirs + bytes > EACH || (bytes > FORM && held.pictures + bytes > PICTURES)
  return full ? { status: 503 } : { bytes }
}

/**
 * Whose share a request counts in, or null when nobody trustworthy says who sends it. Then only the limits for all hold.
 * This runs before proxy.ts has checked the key of the website in front. Whoever comes without it is only sent on to the
 * shop's public address, so all of those share one share.
 */
export function senderOf({ url = "", headers }: Pick<IncomingMessage, "url" | "headers">): string | null {
  const found = resolve(storefronts(), headers.host ?? "", url.split("?")[0]!)
  if (found.kind !== "page") return "nowhere"
  const shop = found.storefront, get = (name: string) => { const said = headers[name]; return Array.isArray(said) ? said.join(", ") : said ?? null }
  if (shop.edgeKeyEnv && !same(get("x-edge-key") ?? "", secret(shop.edgeKeyEnv, shop))) return "nowhere"
  return visitorOf(shop, { get })
}

const WORDS = { 411: "Say how long it is", 413: "This is more than the shop takes", 503: "Too many people are sending something. Please try again in a moment." }
/** So much of what is refused is still taken from the line and thrown away: a browser reads the answer only after it has sent everything. */
const DROPPED = 15_000_000
/** Whoever sends too large a picture goes back to the page of the form, which says so. One slash in front, or it would name another website. */
export const backTo = (url: string) => (withPicture(url) ? `${url.replace(/^[/\\]+/, "/").replace(/\/(sent|pictures)\/?(\?.*)?$/, "")}?error=${PAID.test(url) ? "momo_large" : "to_seller_picture"}` : undefined)

type Heard = { request: IncomingMessage; response: ServerResponse; server: Server }
// Next.js may load this file more than once in a process.
const state = ((globalThis as { __bodies?: { all: number; pictures: number; each: Map<string, number>; follows: boolean } }).__bodies ??= { all: 0, pictures: 0, each: new Map(), follows: false })
function count(bytes: number, sender: string | null) {
  state.all += bytes
  if (Math.abs(bytes) > FORM) state.pictures += bytes
  if (sender === null) return
  const theirs = (state.each.get(sender) ?? 0) + bytes
  if (theirs > 0) state.each.set(sender, theirs)
  else state.each.delete(sender)
}
const refused = new WeakSet<IncomingMessage>(), known = new WeakSet<Server>()
/** Next.js never hears of a refused request, so it can't keep any of it. */
function guard(server: Server) {
  if (known.has(server)) return
  known.add(server)
  const emit = server.emit
  server.emit = function (this: Server, name: string, ...rest: unknown[]) { return refused.has(rest[0] as IncomingMessage) || Reflect.apply(emit, this, [name, ...rest]) } as Server["emit"]
}

function refuse(request: IncomingMessage, response: ServerResponse, status: 411 | 413 | 503, patience: number) {
  refused.add(request)
  let dropped = 0
  const answer = () => {
    clearTimeout(late)
    if (response.headersSent) return
    const to = status === 503 ? undefined : backTo(request.url ?? "")
    response.writeHead(to ? 303 : status, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", connection: "close", ...(to ? { location: to } : {}), ...(status === 503 ? { "retry-after": "10" } : {}) })
    response.end(WORDS[status], () => request.destroy())
  }
  const late = setTimeout(answer, patience).unref()
  request.on("data", (part: Buffer) => { if ((dropped += part.length) > DROPPED) answer() })
  request.on("end", answer); request.on("error", () => {}); response.on("close", () => clearTimeout(late))
}

/** An error in here would end the whole process, and proxy.ts meets the same one and answers for it. */
function sender(request: IncomingMessage, who: typeof senderOf) {
  try { return who(request) } catch { return null }
}

/** Called once, when the server starts. It hears of each request before Next.js does. */
export function followBodies(patience = PATIENCE, who: typeof senderOf = senderOf) {
  if (state.follows) return
  state.follows = true
  channel("http.server.request.start").subscribe((message) => {
    const { request, response, server } = message as Heard
    // Most requests are questions for a page and bring nothing, so nobody looks up who asks.
    const from = request.headers["content-length"] ? sender(request, who) : null
    const found = room(request, { ...state, theirs: from === null ? 0 : state.each.get(from) ?? 0 })
    if ("status" in found) { guard(server); return refuse(request, response, found.status, patience) }
    if (!found.bytes) return
    count(found.bytes, from)
    const late = found.bytes > FORM ? undefined : setTimeout(() => { if (!request.complete) request.destroy() }, patience).unref()
    response.once("close", () => { count(-found.bytes, from); clearTimeout(late) })
  })
}
