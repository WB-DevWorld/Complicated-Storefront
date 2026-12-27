import config from "@payload-config"
import { getPayload } from "payload"
import { fromShop } from "../../publish"
import { orNothing, sold } from "../../totals"

/** For the shop's servers, never for people: it needs the shared key. Pieces ordered of each product, for "sold" on the product pages. */
export async function GET(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  const all = await orNothing(sold(await getPayload({ config })))
  // The shop keeps the numbers it has.
  if (!all) return new Response(null, { status: 503 })
  return Response.json(all, { headers: { "cache-control": "no-store" } })
}
