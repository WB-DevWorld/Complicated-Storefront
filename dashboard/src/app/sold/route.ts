import config from "@payload-config"
import { getPayload } from "payload"
import { fromShop } from "../../publish"
import { sold } from "../../totals"

/** For the shop's servers, never for people: it needs the shared key. Pieces ordered of each product, for "sold" on the product pages. */
export async function GET(request: Request) {
  if (!fromShop(request)) return new Response(null, { status: 401 })
  return Response.json(await sold(await getPayload({ config })), { headers: { "cache-control": "no-store" } })
}
