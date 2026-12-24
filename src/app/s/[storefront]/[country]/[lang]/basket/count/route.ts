import { cart } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

/** How many pieces are in this browser's basket. Asked for after the page, which is the same for everyone. */
export async function GET(_: Request, { params }: { params: Params }) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  const c = id ? await cart(w.shop, id).catch(() => null) : null
  return Response.json({ count: c && !c.completed_at ? c.items.reduce((n, i) => n + i.quantity, 0) : 0 }, { headers: { "cache-control": "private, no-store" } })
}
