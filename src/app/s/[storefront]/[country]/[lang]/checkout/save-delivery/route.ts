import { setDelivery } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { ownCart, setAside } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const option = String((await request.formData()).get("option") ?? "")
  if (!option) return goTo(`${w.url}/checkout/delivery?error=details`)
  try {
    const c = await ownCart(w)
    if (!c) return goTo(`${w.url}/basket`)
    const moved = await setAside(w, c)
    if (moved === "order") return goTo(`${w.url}/order`)
    const id = moved ?? c.id
    await setDelivery(w.shop, id, option)
  } catch (error) {
    return goTo(`${w.url}/checkout/delivery?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/pay`)
}
