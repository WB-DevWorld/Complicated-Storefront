import { type Params, where } from "@/lib/page"
import { countsOf } from "@/lib/signals"
import { isPerson } from "@/measure/visitor"
import { isOpen } from "@/measure/viewing"
import { productId } from "@/settings/measure"

/** An open product page says so. The answer is how many are open, and nothing while there are too few. */
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), product = productId.safeParse((await request.formData().catch(() => null))?.get("product"))
  const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" }
  if (!product.success || !w.shop.signals.viewing || w.shop.preview) return Response.json({ now: null }, { status: product.success ? 404 : 400, headers })
  if (isPerson(request.headers)) isOpen(w.shop.id, product.data)
  return Response.json({ now: countsOf(w.shop, product.data).viewing?.now?.toLocaleString(w.lang) ?? null }, { headers })
}
