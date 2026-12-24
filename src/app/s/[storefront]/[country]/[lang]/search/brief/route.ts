import { ownPrices } from "@/auth/trade"
import { brief } from "@/components/catalogue/brief"
import { productsById } from "@/lib/catalogue"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"

const MOST = 12, ID = /^[\w-]{1,64}$/
/** Products a browser remembers, `?id=` for each. One that has left the shop is left out. */
export async function GET(request: Request, { params }: { params: Params }) {
  const asked = [...new Set(new URL(request.url).searchParams.getAll("id"))].filter((id) => ID.test(id)).slice(0, MOST)
  const w = await where(params), m = await market(w.shop, w.country)
  const list = m ? await ownPrices(w.shop, m.region, await productsById(w.shop, m.region, asked)) : []
  return Response.json({ products: list.map((p) => brief(w, m!.region, p)) }, { headers: { "cache-control": "private, no-store", "x-robots-tag": "noindex" } })
}
