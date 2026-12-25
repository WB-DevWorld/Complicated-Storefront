import { createHash } from "node:crypto"
import config from "@payload-config"
import { getPayload } from "payload"
import { fromShop, heard, noteTold, published } from "../../publish"

/** The shop's servers ask here every few seconds. Not for people: it needs the shared key. */
export async function GET(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  heard.at = Date.now()
  try { heard.refused = JSON.parse(decodeURIComponent(request.headers.get("x-refused") ?? "")) as Record<string, string> } catch { heard.refused = {} }
  const answer = await published(await getPayload({ config }))
  const body = JSON.stringify({ ...answer, dashboard: process.env.DASHBOARD_ORIGIN })
  const etag = `"${createHash("sha256").update(body).digest("base64url")}"`
  noteTold(etag, answer.storefronts, request.headers.get("if-none-match"))
  const headers = { etag, "cache-control": "no-store" }
  return request.headers.get("if-none-match") === etag ? new Response(null, { status: 304, headers }) : new Response(body, { headers: { ...headers, "content-type": "application/json" } })
}
