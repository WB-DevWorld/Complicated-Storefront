import { changeCode, codesOf } from "@/lib/discount"
import { cart, dropCodes } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { ownCart, setAside } from "@/lib/settle"

/** One discount code, put on the basket or taken off. Staff make the codes in Medusa, which also says what each is worth. */
export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const back = (error?: string | null) => goTo(`${w.url}/${form.get("at") === "pay" ? "checkout/pay" : "basket"}${error ? `?error=${error}` : ""}`)
  if (!w.shop.discountCodes) return back()
  const typed = String(form.get("code") ?? "").trim()
  if (!form.has("remove") && (!typed || typed.length > 64)) return back("code")
  try {
    let c = await ownCart(w)
    if (!c?.items.length) return back()
    // A basket whose payment page is open is never changed: the customer goes on with a copy.
    const moved = await setAside(w, c)
    if (moved === "order") return goTo(`${w.url}/order`)
    if (moved) c = await cart(w.shop, moved)
    if (!c) return back()
    if (!form.has("remove")) return back(await changeCode(w.shop, c, typed))
    const codes = codesOf(c)
    if (codes.length) await dropCodes(w.shop, c.id, codes)
  } catch (error) {
    return back(errorCode(error))
  }
  return back()
}
