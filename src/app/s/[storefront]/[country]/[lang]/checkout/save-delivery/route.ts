import { setDelivery } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const id = await read(w.shop, "cart", w.country)
  if (!id) return goTo(`${w.url}/basket`)
  const option = String((await request.formData()).get("option") ?? "")
  if (!option) return goTo(`${w.url}/checkout/delivery?error=details`)
  try {
    await setDelivery(w.shop, id, option)
  } catch (error) {
    return goTo(`${w.url}/checkout/delivery?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/pay`)
}
