import { NoAnswer, order, Refused, type PastOrder } from "@/lib/medusa"
import { openOrder } from "@/lib/order-link"
import { goTo, where } from "@/lib/page"
import { mayAsk, returnsTo, takeReturn } from "@/lib/returns"

export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { link } = await params, id = openOrder(w.shop, link)
  if (!returnsTo(w.shop)) return new Response("Page not found", { status: 404 })
  if (!id) return goTo(`${w.url}/order/${encodeURIComponent(link)}`)
  const here = `${w.url}/order/${link}/return`
  try {
    // With its email, which only staff get to see: they answer to it.
    const o = await order(w.shop, id) as PastOrder | null
    return o && mayAsk(w.shop, o) ? await takeReturn(w, o, await request.formData(), here, false) : goTo(here)
  } catch (error) {
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return goTo(`${here}?error=no_answer`)
  }
}
