import { createHash, timingSafeEqual } from "node:crypto"
import config from "@payload-config"
import { getPayload } from "payload"
import { heard, published } from "../../publish"

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y) }

/** The shop's servers ask here every few seconds. Not for people: it needs the shared key. */
export async function GET(request: Request) {
  const key = process.env.SETTINGS_KEY
  if (!key || !same(request.headers.get("authorization") ?? "", `Bearer ${key}`)) return new Response(null, { status: 401 })
  heard.at = Date.now()
  try { heard.refused = JSON.parse(decodeURIComponent(request.headers.get("x-refused") ?? "")) as Record<string, string> } catch { heard.refused = {} }
  const body = JSON.stringify(await published(await getPayload({ config })))
  const etag = `"${createHash("sha256").update(body).digest("base64url")}"`
  const headers = { etag, "cache-control": "no-store" }
  return request.headers.get("if-none-match") === etag ? new Response(null, { status: 304, headers }) : new Response(body, { headers: { ...headers, "content-type": "application/json" } })
}
