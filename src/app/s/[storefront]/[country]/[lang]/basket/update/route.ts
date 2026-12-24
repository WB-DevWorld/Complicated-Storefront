import { cart, setLine } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { ownCart, setAside } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const quantity = form.has("remove") ? 0 : Number(form.get("quantity"))
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100_000) return goTo(`${w.url}/basket?error=details`)
  try {
    const line = String(form.get("line") ?? "")
    const c = await ownCart(w)
    const old = c?.items.find((i) => i.id === line)
    if (!c || !old) return goTo(`${w.url}/basket`)
    // Asking for more may be refused, so a copy starts with what was there.
    const more = quantity > old.quantity
    const moved = await setAside(w, c, more ? c.items : c.items.map((i) => (i.id === line ? { ...i, quantity } : i)).filter((i) => i.quantity > 0))
    if (moved === "order") return goTo(`${w.url}/order`)
    if (!moved) await setLine(w.shop, c.id, line, quantity)
    else if (more) {
      const same = (await cart(w.shop, moved))?.items.find((i) => i.variant_id === old.variant_id)
      if (same) await setLine(w.shop, moved, same.id, quantity)
    }
  } catch (error) {
    return goTo(`${w.url}/basket?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
