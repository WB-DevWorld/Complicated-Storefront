import { panelOf } from "@/components/basket/panel-data"
import { cart } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

/** How many pieces are in this browser's basket, and what they come to. Asked for after the page, which is the same for everyone. */
export async function GET(_: Request, { params }: { params: Params }) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  const { count, total } = panelOf(w, id ? await cart(w.shop, id).catch(() => null) : null)
  return Response.json({ count, total }, { headers: { "cache-control": "private, no-store" } })
}
