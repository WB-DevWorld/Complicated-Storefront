import config from "@payload-config"
import { getPayload } from "payload"
import { joinAskSchema } from "@/settings/joining"
import { told as said } from "../../backend"
import { fromJoiner, joiningOn } from "../../joining"
import { fromShop } from "../../publish"
import { NotTaken } from "../../requests"

/** For the shop's servers, never for people: it needs the shared key. A business asks to sell in a shop or to open one of its own: whether the shop takes that now, or keep the request. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  if (!joiningOn()) return new Response(null, { status: 404 })
  const ask = joinAskSchema.safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not a request this dashboard can read" }, { status: 400 })
  try { return Response.json(await fromJoiner(await getPayload({ config }), ask.data), { headers: { "cache-control": "no-store" } }) } catch (error) {
    if (error instanceof NotTaken) return Response.json({ error: error.message }, { status: error.status })
    // Never who asked, or what.
    console.error(JSON.stringify({ event: "joining_failed", do: ask.data.do, reason: said(error) }))
    return Response.json({ error: "Not saved" }, { status: 503 })
  }
}
