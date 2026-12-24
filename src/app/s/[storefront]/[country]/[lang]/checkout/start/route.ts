import { cart, market, startPayment } from "@/lib/medusa"
import { errorCode, goTo, type Params, where } from "@/lib/page"
import { settle } from "@/lib/settle"
import { keep, read } from "@/lib/session"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  const form = await request.formData()
  const provider = w.shop.payments.find((p) => p.provider === form.get("provider"))
  if (!provider) return goTo(`${w.url}/checkout/pay?error=details`)
  let next: string | null
  try {
    const id = await read(w.shop, "cart", w.country)
    const [c, m] = await Promise.all([id ? cart(w.shop, id) : null, market(w.shop, w.country)])
    if (!c || c.completed_at || !m?.canPay || !c.shipping_methods.length) return goTo(`${w.url}/basket`)
    // A price or a delivery charge may have moved since the page was shown.
    if (String(c.total) !== form.get("total")) return goTo(`${w.url}/checkout/pay?error=total`)
    next = await startPayment(w.shop, c, provider.provider)
  } catch (error) {
    const code = errorCode(error)
    return goTo(`${w.url}/checkout/pay?error=${code === "no_answer" ? "pay_no_answer" : code}`)
  }
  await keep(w.shop, "pay", `${w.country}/${w.lang}`)
  if (next === null) return provider.hosts.length ? goTo(`${w.url}/checkout/pay?error=pay_no_answer`) : settle(w)
  if (!provider.hosts.includes(new URL(next).host)) throw new Error(`The payment page of ${provider.provider} is not on an allowed address`)
  return goTo(next)
}
