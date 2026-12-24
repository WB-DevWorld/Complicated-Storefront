import { newCart } from "@/auth/trade"
import { addLine, market } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { keep } from "@/lib/session"
import { ownCart, setAside } from "@/lib/settle"

const MOST = 100
/** One size (`variant` and `quantity`), or a table of them for bulk buyers: a field `q.<variant>` for each size. */
function wanted(form: FormData) {
  const table = [...form].flatMap(([k, v]) => (k.startsWith("q.") && Number(v) !== 0 ? [{ variant: k.slice(2), quantity: Number(v) }] : []))
  const list = table.length || !form.has("variant") ? table : [{ variant: String(form.get("variant")), quantity: Number(form.get("quantity")) }]
  const good = list.length > 0 && list.length <= MOST && list.every((x) => x.variant && Number.isInteger(x.quantity) && x.quantity >= 1 && x.quantity <= 100_000)
  return good ? list : null
}

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const list = wanted(form)
  const variant = String(form.get("variant") ?? "")
  const back = `${w.url}/products/${encodeURIComponent(String(form.get("handle") ?? ""))}?v=${encodeURIComponent(variant)}`
  if (!list) return goTo(`${back}&error=details`)
  try {
    const m = await market(w.shop, w.country)
    if (!m?.canPay) return goTo(back)
    const old = await ownCart(w)
    const usable = old?.region_id === m.region.id ? old : null
    const moved = usable && (await setAside(w, usable))
    let id = moved === "order" ? null : (moved ?? usable?.id)
    if (!id) {
      id = (await newCart(w.shop, m.region.id, w.country)).id
      await keep(w.shop, "cart", id, w.country)
    }
    for (const [i, x] of list.entries()) {
      try { await addLine(w.shop, id, x.variant, x.quantity) } catch (error) {
        // Some sizes are in already: show the basket, so nothing is added twice.
        if (i > 0) return goTo(`${w.url}/basket?error=${errorCode(error)}`)
        throw error
      }
    }
  } catch (error) {
    return goTo(`${back}&error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
