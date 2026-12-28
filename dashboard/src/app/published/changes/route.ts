import config from "@payload-config"
import { getPayload } from "payload"
import { changesAsk } from "@/settings/on-demand"
import { changesSince } from "../../../on-demand"
import { fromShop } from "../../../publish"

/** A shop's server that loads one shop at a time asks here every few seconds which ones changed, and says which it has. Not for people: it needs the shared key. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const ask = changesAsk.safeParse(await request.json().catch(() => null))
  if (!ask.success) return new Response(null, { status: 400 })
  return Response.json(await changesSince(await getPayload({ config }), ask.data), { headers: { "cache-control": "no-store" } })
}
