import { addLine, makeCart, market } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { keep } from "@/lib/session"
import { ownCart, setAside } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const quantity = Number(form.get("quantity"))
  const variant = String(form.get("variant") ?? "")
  const back = `${w.url}/products/${encodeURIComponent(String(form.get("handle") ?? ""))}?v=${encodeURIComponent(variant)}`
  if (!variant || !Number.isInteger(quantity) || quantity < 1 || quantity > 100_000) return goTo(`${back}&error=details`)
  try {
    const m = await market(w.shop, w.country)
    if (!m?.canPay) return goTo(back)
    const old = await ownCart(w)
    const usable = old?.region_id === m.region.id ? old : null
    const moved = usable && (await setAside(w, usable))
    let id = moved === "order" ? null : (moved ?? usable?.id)
    if (!id) {
      id = (await makeCart(w.shop, m.region.id, w.country)).id
      await keep(w.shop, "cart", id, w.country)
    }
    await addLine(w.shop, id, variant, quantity)
  } catch (error) {
    return goTo(`${back}&error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
