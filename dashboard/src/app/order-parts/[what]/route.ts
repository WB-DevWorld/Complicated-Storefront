import { type Ask, ASKS } from "@/settings/order-parts"
import { askBackend, Away, backendOf, told } from "../../../backend"
import { fromShop } from "../../../publish"

/**
 * What a customer sees of the sellers' parts of an order, and asks to send back (docs/architecture/ORDER-PARTS.md). For the
 * shop's servers, never for people: it needs the shared key. This only hands on what has the right shape. Off, with 404,
 * until BACKEND_PARTS names `parts`.
 */
const on = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("parts") && backendOf() !== null

export async function POST(request: Request, { params }: { params: Promise<{ what: string }> }) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const { what } = await params
  if (!on() || !Object.hasOwn(ASKS, what)) return new Response(null, { status: 404 })
  const ask = ASKS[what as Ask].safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not something this dashboard can read" }, { status: 400 })
  try {
    return Response.json(await askBackend<object>(`parts/customer/${what}`, ask.data), { headers: { "cache-control": "no-store" } })
  } catch (error) {
    // Refused with a reason, such as days that are over. Nothing is wrong here.
    if (error instanceof Away && error.words && [404, 409].includes(error.status)) return Response.json({ error: error.words }, { status: 409 })
    console.error(JSON.stringify({ event: "order_parts_failed", what, reason: told(error) }))
    return Response.json({ error: "No answer" }, { status: 502 })
  }
}
