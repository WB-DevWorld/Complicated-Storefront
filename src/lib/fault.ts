import { storefronts } from "./config"
import { resolve } from "./resolve"

type Request = { path: string; method: string; headers: NodeJS.Dict<string | string[]> }
type Told = Error & { digest?: string; status?: number; type?: string }

/** An error's message without what could be about a person: quoted text, emails, phone numbers and what follows a "?". */
const clean = (text: string) => text
  .replace(/"[^"]*"?/g, '"…"').replace(/\S+@\S+/g, "…").replace(/\?\S*/g, "").replace(/\+?\d[\d ()-]{6,}\d/g, "…").slice(0, 200)

/** The log line for a page or a form that failed on the server. Next.js prints the error itself beside it; this one can be counted. */
export function fault(error: unknown, request: Request, context: { routePath: string; routeType: string }) {
  const e = (error instanceof Error ? error : { name: "unknown", message: "" }) as Told
  // Medusa's refusal carries Medusa's own words, which can name a customer. Its number and kind are enough.
  const reason = typeof e.status === "number" ? `refused with ${e.status} ${clean(e.type ?? "")}`.trim() : clean(e.message)
  let storefront: string | undefined
  // The shops' records can be the very thing that failed.
  try { const found = resolve(storefronts(), String(request.headers.host ?? ""), request.path.replace(/\?.*/, "")); if (found.kind === "page") storefront = found.storefront.id } catch { /* the line goes out without it */ }
  return {
    event: "server_error", storefront, page: context.routePath.replace(/^\/s\/\[storefront\]/, "") || "/",
    method: request.method, during: context.routeType, error: e.name, reason, digest: e.digest,
  }
}

const told = new WeakMap<object, unknown>()
/** Next.js reports one failure twice when a page and its title both need what failed. */
export function sayFault(error: unknown, request: Request, context: { routePath: string; routeType: string }) {
  if (told.get(request.headers) === error) return
  told.set(request.headers, error)
  console.error(JSON.stringify(fault(error, request, context)))
}
