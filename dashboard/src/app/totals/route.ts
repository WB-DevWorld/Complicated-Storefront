import config from "@payload-config"
import { getPayload } from "payload"
import { totalsSchema } from "@/settings/measure"
import { Away, told } from "../../backend"
import { fromShop } from "../../publish"
import { add } from "../../totals"

/** For the shop's servers, never for people: it needs the shared key. 400 tells the shop that this batch will never fit. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const batch = totalsSchema.safeParse(await request.json().catch(() => null))
  if (!batch.success) return Response.json({ error: "Not totals this dashboard can read" }, { status: 400 })
  try { await add(await getPayload({ config }), batch.data) } catch (error) {
    console.error(JSON.stringify({ event: "totals_failed", reason: told(error) }))
    // The back end can't ever take this one, so the shop must not send it again and again.
    if (error instanceof Away && [400, 413].includes(error.status)) return Response.json({ error: "Not totals the back end can read" }, { status: 400 })
    return Response.json({ error: "Not saved" }, { status: 500 })
  }
  return new Response(null, { status: 204 })
}
