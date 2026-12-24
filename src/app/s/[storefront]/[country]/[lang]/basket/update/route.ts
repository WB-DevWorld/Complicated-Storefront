import { setLine } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { read } from "@/lib/session"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const id = await read(w.shop, "cart", w.country)
  const quantity = form.has("remove") ? 0 : Number(form.get("quantity"))
  if (!id) return goTo(`${w.url}/basket`)
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100_000) return goTo(`${w.url}/basket?error=details`)
  try {
    await setLine(w.shop, id, String(form.get("line") ?? ""), quantity)
  } catch (error) {
    return goTo(`${w.url}/basket?error=${errorCode(error)}`)
  }
  return goTo(`${w.url}/basket`)
}
