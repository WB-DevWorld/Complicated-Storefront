import { extendMomo, NoAnswer, order, Refused } from "@/lib/medusa"
import { openOrder } from "@/lib/order-link"
import { goTo, where } from "@/lib/page"

/** Fifteen more minutes to pay, once. Medusa decides; the page then says how much time there is. */
export async function POST(_: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { link } = await params, id = openOrder(w.shop, link)
  if (!id) return goTo(`${w.url}/order/${encodeURIComponent(link)}`)
  const here = `${w.url}/order/${link}/pay`
  try {
    const o = await order(w.shop, id)
    if (o) await extendMomo(w.shop, id, o.email)
  } catch (error) {
    if (error instanceof NoAnswer) return goTo(`${here}?error=no_answer`)
    // Too early, used already, or the time is over: the page shows which.
    if (!(error instanceof Refused)) throw error
  }
  return goTo(here)
}
