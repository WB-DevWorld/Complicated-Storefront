import { choicesFor, looked } from "@/lib/basket"
import { byBus, withStation } from "@/lib/delivery"
import { setDelivery, setSecondLine } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { ownCart, setAside } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const option = String(form.get("option") ?? "")
  const station = String(form.get("station") ?? "").trim().replace(/\s+/g, " ").slice(0, 80)
  if (!option) return goTo(`${w.url}/checkout/delivery?error=details`)
  try {
    const c = await ownCart(w)
    if (!c) return goTo(`${w.url}/basket`)
    // Only a choice the page offers: Medusa would also take the old, cheaper one.
    const chosen = (await choicesFor(w.shop, c, await looked(w.shop, w.country, c))).find((o) => o.id === option)
    // The page may have been open since before the hour of a delivery today.
    if (!chosen) return goTo(`${w.url}/checkout/delivery?error=delivery_again`)
    if (byBus(chosen) && !station) return goTo(`${w.url}/checkout/delivery?error=station`)
    const moved = await setAside(w, c)
    if (moved === "order") return goTo(`${w.url}/order`)
    const id = moved ?? c.id
    const before = c.shipping_address?.address_2 ?? "", line = withStation(before, byBus(chosen) ? station : "")
    if (line !== before) await setSecondLine(w.shop, c, id, w.country, line)
    await setDelivery(w.shop, id, option)
  } catch (error) {
    return goTo(`${w.url}/checkout/delivery?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/checkout/pay`)
}
