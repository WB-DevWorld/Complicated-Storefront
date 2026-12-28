import config from "@payload-config"
import { getPayload } from "payload"
import { tradeAskSchema } from "@/settings/trade"
import { told as said } from "../../backend"
import { fromShop } from "../../publish"
import { NotTaken } from "../../requests"
import { keepsTrade, told } from "../../trade"

/** For the shop's servers, never for people: it needs the shared key. A business's request for a trade account: keep it, or say how far it is. Any answer but 200 tells the shop to send it itself. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  if (!keepsTrade()) return new Response(null, { status: 404 })
  const ask = tradeAskSchema.safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not a trade request this dashboard can read" }, { status: 400 })
  try { return Response.json(await told(await getPayload({ config }), ask.data), { headers: { "cache-control": "no-store" } }) } catch (error) {
    if (error instanceof NotTaken) return Response.json({ error: error.message }, { status: error.status })
    // Never who asked, or what.
    console.error(JSON.stringify({ event: "trade_request_failed", do: ask.data.do, reason: said(error) }))
    return Response.json({ error: "Not saved" }, { status: 503 })
  }
}
