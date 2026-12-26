import { NoAnswer, order, proveMomo, Refused } from "@/lib/medusa"
import { LARGEST, pictureKind, transactionId } from "@/lib/momo"
import { openOrder } from "@/lib/order-link"
import { goTo, where } from "@/lib/page"

/** The picture, and some room for the rest of the form. */
const MOST = LARGEST + 100_000

/**
 * "I have sent the money": the transaction ID and a picture go on to Medusa for its staff. Neither is
 * kept here or written in a log. It makes nothing paid: only staff do, once they have found the money.
 */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; link: string }> }) {
  const w = await where(params), { link } = await params, id = openOrder(w.shop, link)
  if (!id) return goTo(`${w.url}/order/${encodeURIComponent(link)}`)
  const here = `${w.url}/order/${link}/pay`, wrong = (code: string) => goTo(`${here}?error=momo_${code}`)
  // Before anything is read. Every browser says how much it sends.
  const size = Number(request.headers.get("content-length") ?? NaN)
  if (!(size <= MOST)) return wrong("large")
  const form = await request.formData().catch(() => null), picture = form?.get("screenshot"), transaction_id = transactionId(form?.get("transaction_id"))
  if (!transaction_id) return wrong("id")
  if (!(picture instanceof File) || !picture.size) return wrong("shot")
  if (picture.size > LARGEST) return wrong("large")
  const bytes = Buffer.from(await picture.arrayBuffer())
  if (!pictureKind(bytes)) return wrong("shot")
  try {
    const o = await order(w.shop, id)
    if (o) await proveMomo(w.shop, id, { email: o.email, transaction_id, screenshot: bytes.toString("base64") })
  } catch (error) {
    if (error instanceof NoAnswer) return wrong("unsent")
    if (!(error instanceof Refused)) throw error
    if (error.type === "duplicate_error") return wrong("used")
    if (error.type === "invalid_data") return wrong(/transaction/i.test(error.message) ? "id" : "shot")
    // Sent already, or the time is over: the page shows which.
  }
  return goTo(here)
}
