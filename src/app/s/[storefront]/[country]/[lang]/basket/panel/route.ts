import { panelOf } from "@/components/basket/panel-data"
import { cart } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

/** This browser's basket, for the panel at the side. */
export async function GET(_: Request, { params }: { params: Params }) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  return Response.json(panelOf(w, id ? await cart(w.shop, id) : null), { headers: { "cache-control": "private, no-store" } })
}
