import { type Ask, ASKS } from "@/settings/all-stores"
import { askBackend, Away, backendOf, told } from "../../../backend"
import { fromShop } from "../../../publish"

/**
 * The search over all stores (docs/architecture/SEARCH-ALL-STORES.md). For the shop's servers, never for people: it needs
 * the shared key. The back end keeps the index and answers; this only hands on what has the right shape. Off, with 404,
 * until BACKEND_PARTS names `search`.
 */
const on = () => (process.env.BACKEND_PARTS ?? "").split(/\s+/).includes("search") && backendOf() !== null
/** A piece of 200 goods takes longer than a question. The shop waits 5 seconds for an answer and 20 for a piece. */
const PATIENCE: Partial<Record<Ask, number>> = { goods: 15_000, done: 15_000 }

export async function POST(request: Request, { params }: { params: Promise<{ what: string }> }) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const { what } = await params
  if (!on() || !Object.hasOwn(ASKS, what)) return new Response(null, { status: 404 })
  const ask = ASKS[what as Ask].safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not something this dashboard can read" }, { status: 400 })
  try {
    const answer = await askBackend<object | undefined>(`search/${what}`, ask.data, PATIENCE[what as Ask])
    return answer ? Response.json(answer, { headers: { "cache-control": "no-store" } }) : new Response(null, { status: 204 })
  } catch (error) {
    // Another server reads that store now. Nothing is wrong.
    if (error instanceof Away && error.status === 409) return new Response(null, { status: 409 })
    console.error(JSON.stringify({ event: "all_stores_failed", what, reason: told(error) }))
    return Response.json({ error: "No answer" }, { status: 502 })
  }
}
