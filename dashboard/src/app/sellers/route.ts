import { APIError } from "payload"
import { sellersAskSchema } from "@/settings/sellers"
import { fromShop } from "../../publish"
import { sellersOn, forCustomer } from "../../sellers"

/** For the shop's servers, never for people: it needs the shared key. What one customer asks about the sellers in their own order. */
export async function POST(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  if (!await sellersOn()) return new Response(null, { status: 404 })
  const ask = sellersAskSchema.safeParse(await request.json().catch(() => null))
  if (!ask.success) return Response.json({ error: "Not a question this dashboard can read" }, { status: 400 })
  try { return Response.json(await forCustomer(ask.data), { headers: { "cache-control": "no-store" } }) } catch (error) {
    // Refused in the back end's own words, or it is away. Part.ts has written that down, without who asked.
    if (error instanceof APIError && error.isPublic) return Response.json({ error: error.message }, { status: error.status, headers: { "cache-control": "no-store" } })
    throw error
  }
}
