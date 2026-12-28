import { helpTo, takeMessage } from "@/lib/help"
import { market, product } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { visitorOf } from "@/lib/visitor-address"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params), { shop, country } = w
  if (!helpTo(shop)) return new Response("Page not found", { status: 404 })
  return takeMessage(w, await request.formData(), async (handle) => {
    // The question matters more than the product's name.
    try { const m = await market(shop, country); return (m && (await product(shop, m.region.id, handle)))?.title } catch { return undefined }
  }, visitorOf(shop, request.headers))
}
