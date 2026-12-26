import { type Params, where } from "@/lib/page"
import { asksFor, takeWanted } from "@/lib/wanted"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  return asksFor(w.shop) ? takeWanted(w, await request.formData()) : new Response("Page not found", { status: 404 })
}
