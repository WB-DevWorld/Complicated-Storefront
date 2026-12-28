import { findsOrders, takeFind } from "@/auth/find-order"
import { type Params, where } from "@/lib/page"
import { visitorOf } from "@/lib/visitor-address"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  if (!findsOrders(w.shop)) return new Response("Page not found", { status: 404 })
  return takeFind(w, await request.formData(), visitorOf(w.shop, request.headers))
}
