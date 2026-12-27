import config from "@payload-config"
import { getPayload } from "payload"
import { requestSchema } from "@/settings/support"
import { Away, told as said } from "../../backend"
import { fromShop } from "../../publish"
import { mails, NotTaken, told } from "../../requests"

const PRIVATE = { "cache-control": "no-store" }
/** For the shop's servers, never for people: it needs the shared key. GET gives the answers that still have to go out by email. */
export async function GET(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  try { return Response.json(await mails(await getPayload({ config })), { headers: PRIVATE }) } catch (error) {
    if (!(error instanceof Away)) throw error
    console.error(JSON.stringify({ event: "mails_not_read", reason: said(error) }))
    return new Response(null, { status: 503, headers: PRIVATE })
  }
}
/** One customer's request: begin it, look at it, write in it, or say whether the answer helped. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const ask = requestSchema.safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not a request this dashboard can read" }, { status: 400 })
  try {
    return Response.json(await told(await getPayload({ config }), ask.data), { headers: PRIVATE })
  } catch (error) {
    if (error instanceof NotTaken) return Response.json({ error: error.message }, { status: error.status })
    // Never who wrote, or what.
    console.error(JSON.stringify({ event: "request_failed", do: ask.data.do, reason: said(error) }))
    return Response.json({ error: "Not saved" }, { status: 500 })
  }
}
