import { channel } from "node:diagnostics_channel"
import type { IncomingMessage, Server, ServerResponse } from "node:http"
import { LARGEST } from "./momo"

/**
 * How much a visitor may send. Next.js reads the whole of a form into memory, up to 10 MB, before proxy.ts can
 * say no to it. So whoever sends more than any form here holds is refused before anything is read.
 */
/** The longest form is a customer's words in a few boxes, or a long list of goods. */
export const FORM = 100_000
/** The one form with a picture: "I have sent the money" (order/[link]/pay/sent). With room for its other boxes. */
const PICTURE = LARGEST + 100_000, WITH_PICTURE = /^[^?]*\/order\/[^/?]+\/pay\/sent\/?(\?|$)/
/** What all visitors together may be sending or waiting for at one time. */
export const ALL = 48_000_000
/** A form has arrived by then, also on a slow phone. Node.js itself ends a picture that takes five minutes. */
const PATIENCE = 30_000

type Asked = Pick<IncomingMessage, "method" | "url" | "headers">
/** How many bytes a request says it brings, or the answer it gets instead. `held`: what others are sending now. */
export function room({ method, url = "", headers }: Asked, held: number): { bytes: number } | { status: 411 | 413 | 503 } {
  // Every browser says how long a form is, and so do the Worker in front and Medusa. Without that, nobody knows when it ends.
  if (headers["transfer-encoding"]) return { status: 411 }
  const said = headers["content-length"], bytes = Number(said ?? 0)
  if (!bytes) return { bytes: 0 }
  // Nothing here reads what comes with a question for a page.
  if (method === "GET" || method === "HEAD") return { status: 413 }
  if (bytes > (WITH_PICTURE.test(url) ? PICTURE : FORM)) return { status: 413 }
  return held + bytes > ALL ? { status: 503 } : { bytes }
}

const WORDS = { 411: "Say how long it is", 413: "This is more than the shop takes", 503: "Too many people are sending something. Please try again in a moment." }
/** So much of what is refused is still taken from the line and thrown away: a browser reads the answer only after it has sent everything. */
const DROPPED = 15_000_000
/** Whoever sends too large a picture goes back to the page of the form, which says so. One slash in front, or it would name another website. */
export const backTo = (url: string) => (WITH_PICTURE.test(url) ? `${url.replace(/^[/\\]+/, "/").replace(/\/sent\/?(\?.*)?$/, "")}?error=momo_large` : undefined)

type Heard = { request: IncomingMessage; response: ServerResponse; server: Server }
// Next.js may load this file more than once in a process.
const state = ((globalThis as { __bodies?: { held: number; follows: boolean } }).__bodies ??= { held: 0, follows: false })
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

/** Called once, when the server starts. It hears of each request before Next.js does. */
export function followBodies(patience = PATIENCE) {
  if (state.follows) return
  state.follows = true
  channel("http.server.request.start").subscribe((message) => {
    const { request, response, server } = message as Heard, found = room(request, state.held)
    if ("status" in found) { guard(server); return refuse(request, response, found.status, patience) }
    if (!found.bytes) return
    state.held += found.bytes
    const late = found.bytes > FORM ? undefined : setTimeout(() => { if (!request.complete) request.destroy() }, patience).unref()
    response.once("close", () => { state.held -= found.bytes; clearTimeout(late) })
  })
}
