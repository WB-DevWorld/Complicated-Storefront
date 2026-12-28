import { keepOrder, keepsOrders } from "@/auth/keep-order"
import { session, signInUrl } from "@/auth/session"
import { openOrder } from "@/lib/order-link"
import { goTo, type Params, where } from "@/lib/page"

/** "Put this order in my account". */
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  if (!keepsOrders(w.shop)) return new Response("Page not found", { status: 404 })
  const form = await request.formData(), link = String(form.get("link") ?? ""), id = openOrder(w.shop, link)
  if (!id) return goTo(`${w.url}/account/orders`)
  const s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, `${w.path}/order/${link}`))
  if (s.state !== "active") return goTo(`${w.url}/order/${link}?keep=later`)
  return keepOrder(w, s.person, id, link, String(form.get("phone") ?? ""))
}
