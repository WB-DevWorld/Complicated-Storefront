import { hasCustomers, NoCustomer, orderOf } from "@/auth/customer"
import { session, signInUrl } from "@/auth/session"
import { NoAnswer, Refused } from "@/lib/medusa"
import { goTo, where } from "@/lib/page"
import { mayAsk, returnsTo, takeReturn } from "@/lib/returns"

export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; id: string }> }) {
  const w = await where(params), { id } = await params, page = `/account/orders/${id}/return`, here = w.url + page
  if (!hasCustomers(w.shop) || !returnsTo(w.shop) || !/^\w{1,80}$/.test(id)) return new Response("Page not found", { status: 404 })
  const s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, w.path + page))
  if (s.state !== "active") return goTo(here)
  try {
    const o = await orderOf(w.shop, s.person, id)
    return o && mayAsk(w.shop, o) ? await takeReturn(w, o, await request.formData(), here, true) : goTo(here)
  } catch (error) {
    if (error instanceof NoCustomer) return goTo(here) // The page says why.
    if (!(error instanceof NoAnswer || error instanceof Refused)) throw error
    return goTo(`${here}?error=no_answer`)
  }
}
