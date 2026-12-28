import { chargedIn, waysToPay } from "@/lib/abroad"
import { attachCustomer, mayDo } from "@/auth/customer"
import { session } from "@/auth/session"
import { MOMO, paymentsClosed } from "@/lib/config"
import { addressDone, choicesFor, daysPromised, looked, stillToChoose } from "@/lib/basket"
import { cart, type Cart, doubled, market, openPayment, paymentPage, reprice, startPayment } from "@/lib/medusa"
import { errorCode, goTo, type Params, stepFor, where } from "@/lib/page"
import { read } from "@/lib/session"
import { countBasket } from "@/measure/tally"
import { goodsGone, keepPaying, orderFirst, ownCart, setAside, settle } from "@/lib/settle"

export async function POST(request: Request, { params }: { params: Params }) {
  const w = await where(params)
  if (paymentsClosed()) return goTo(`${w.url}/basket`)
  const form = await request.formData()
  const provider = w.shop.payments.find((p) => p.provider === form.get("provider"))
  if (!provider) return goTo(`${w.url}/checkout/pay?error=details`)
  let next: string | null
  let c: Cart | null
  try {
    const [own, m] = await Promise.all([ownCart(w), market(w.shop, w.country)])
    c = own
    // Pressed twice: the first press has made the order.
    if (!c && provider.provider === MOMO) { const id = await read(w.shop, "cart", w.country); if (id && (await cart(w.shop, id))?.completed_at) return settle(w, id) }
    if (!c || !m?.canPay) return goTo(`${w.url}/basket`)
    // This shop may ask customers of other shops to sign in here before they buy. A guest is nobody's customer.
    if (w.shop.access) { const s = await session(w.shop); if (s.state === "active" && !(await mayDo(w.shop, s.person, "buy"))) return goTo(`${w.url}/checkout/pay?error=own_sign_in`) }
    if (!waysToPay(w.shop, c.currency_code, w.country).includes(provider)) return goTo(`${w.url}/checkout/pay?error=details`)
    if (!addressDone(c)) return goTo(`${w.url}/checkout?error=details`)
    if (!c.shipping_methods.length) return goTo(`${w.url}/checkout/delivery?error=delivery_again`)
    // The page may have been open since before a seller or a rule changed.
    const { stop, ...basket } = await looked(w.shop, w.country, c)
    if (stop) return goTo(`${w.url}/basket?error=${stop}`)
    // So may the ways to pay for delivery.
    const choices = await choicesFor(w.shop, c, basket), again = stillToChoose(w.shop, c, choices)
    if (again) return goTo(w.url + again)
    // The page may have been open past the hour: then the customer sees the new day first.
    const day = form.get("day"), promised = daysPromised(w, choices, Date.now())
    if (day && promised && day !== promised) return goTo(`${w.url}/checkout/pay?error=day`)
    // A price or a delivery charge may have moved since the page was shown.
    const moved = goTo(`${w.url}/checkout/pay?error=total`)
    if (String(c.total) !== form.get("total")) return moved
    const open = openPayment(c)
    if (open?.provider_id === provider.provider && open.status === "pending" && !doubled(c)) {
      // Medusa looks at the stock as a payment starts, and this one started earlier. If they have paid after all, `settle` finds the order.
      if ((await goodsGone(w, c)).length) { await keepPaying(w, c.id); return settle(w, c.id) }
      // Pressed twice, or back from the payment page: the same page again, so it can't be paid twice.
      next = paymentPage(open)
    } else {
      const id = await setAside(w, c)
      if (id === "order") return goTo(`${w.url}/order`)
      // Whoever signed in after the address was saved is put on the basket here.
      // Its prices are looked up once more: one may have changed, or the customer lost their trade price.
      if (!id) { await attachCustomer(w.shop, c.id, c.email); await reprice(w.shop, c) }
      c = await cart(w.shop, id ?? c.id)
      if (!c || String(c.total) !== form.get("total")) return moved
      next = await startPayment(w.shop, c, provider.provider)
    }
  } catch (error) {
    const code = errorCode(error)
    // Medusa looks at the stock, the prices and the delivery once more as a payment starts.
    return goTo(`${w.url}/${stepFor(code)}?error=${code === "no_answer" ? "pay_no_answer" : code}`)
  }
  await keepPaying(w, c.id)
  if (next !== null || !provider.hosts.length) countBasket(w, "sent", c.id)
  if (provider.provider === MOMO) return orderFirst(w, c.id)
  if (next === null) return provider.hosts.length ? goTo(`${w.url}/checkout/pay?error=pay_no_answer`) : settle(w, c.id)
  if (!provider.hosts.includes(new URL(next).host)) throw new Error(`The payment page of ${provider.provider} is not on an allowed address`)
  // It takes another currency than the basket's: the customer sees the exact amount first.
  if (chargedIn(provider, c.currency_code)) return goTo(`${w.url}/checkout/amount`)
  return goTo(next)
}
