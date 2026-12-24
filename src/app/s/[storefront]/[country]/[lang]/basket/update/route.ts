import { setLine } from "@/lib/medusa"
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
    if (!c?.items.some((i) => i.id === line)) return goTo(`${w.url}/basket`)
    const moved = await setAside(w, c, c.items.map((i) => (i.id === line ? { ...i, quantity } : i)).filter((i) => i.quantity > 0))
    if (moved === "order") return goTo(`${w.url}/order`)
    if (!moved) await setLine(w.shop, c.id, line, quantity)
  } catch (error) {
    return goTo(`${w.url}/basket?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
