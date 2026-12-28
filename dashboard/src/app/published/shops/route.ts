import config from "@payload-config"
import { getPayload } from "payload"
import { shopsAsk } from "@/settings/on-demand"
import { shopsFor } from "../../../on-demand"
import { fromShop } from "../../../publish"

/** The records of a few shops, for a server that loads one at a time. Not for people: it needs the shared key. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const ask = shopsAsk.safeParse(await request.json().catch(() => null))
  if (!ask.success) return new Response(null, { status: 400 })
  return Response.json(await shopsFor(await getPayload({ config }), ask.data), { headers: { "cache-control": "no-store" } })
}
