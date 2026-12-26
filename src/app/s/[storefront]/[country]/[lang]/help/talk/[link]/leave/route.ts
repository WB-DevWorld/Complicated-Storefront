import { where } from "@/lib/page"
import { keepsList } from "@/lib/requests"
import { takeLeave } from "@/lib/wanted"

export async function POST(_: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { link } = await params
  return keepsList(w.shop) ? takeLeave(w, link) : new Response("Page not found", { status: 404 })
}
