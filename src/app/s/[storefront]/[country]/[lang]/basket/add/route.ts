import { addLine, cart, makeCart, market } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { keep, read } from "@/lib/session"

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
    const had = await read(w.shop, "cart", w.country)
    const old = had ? await cart(w.shop, had) : null
    const current = old && !old.completed_at && old.region_id === m.region.id ? old : await makeCart(w.shop, m.region.id, w.country)
    if (current.id !== had) await keep(w.shop, "cart", current.id, w.country)
    await addLine(w.shop, current.id, variant, quantity)
  } catch (error) {
    return goTo(`${back}&error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
