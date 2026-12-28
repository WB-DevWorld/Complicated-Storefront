import { takeRating } from "@/lib/help"
import { where } from "@/lib/page"
import { keepsList } from "@/lib/requests"

export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { link } = await params
  return keepsList(w.shop) ? takeRating(w, link, await request.formData()) : new Response("Page not found", { status: 404 })
}
