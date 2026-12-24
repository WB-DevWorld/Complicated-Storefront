import config from "@payload-config"
import { getPayload } from "payload"
import { askSchema } from "@/settings/reviews"
import { fromShop } from "../../publish"
import { answer, NotTaken, shown } from "../../reviews"

/** For the shop's servers, never for people: it needs the shared key. GET gives every review that staff approved. */
export async function GET(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const { body, tag } = await shown(await getPayload({ config })), headers = { etag: tag, "cache-control": "no-store" }
  return request.headers.get("if-none-match") === tag ? new Response(null, { status: 304, headers }) : new Response(body, { headers: { ...headers, "content-type": "application/json" } })
}
/** One customer's review: find it, save it or remove it. The shop's server has checked that they bought the product. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const ask = askSchema.safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not a review this dashboard can read" }, { status: 400 })
  try {
    return Response.json({ own: await answer(await getPayload({ config }), ask.data) }, { headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof NotTaken) return Response.json({ error: error.message }, { status: error.status })
    // Never the review itself: a log is no place for a customer's words.
    console.error(JSON.stringify({ event: "review_failed", do: ask.data.do, reason: (error as Error).name }))
    return Response.json({ error: "Not saved" }, { status: 500 })
  }
}
