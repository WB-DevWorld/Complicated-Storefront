import { hasCustomers, NoCustomer, orderOf } from "@/auth/customer"
import { session, signInUrl } from "@/auth/session"
import { pictureKind } from "@/lib/momo"
import { goTo, where } from "@/lib/page"
import { sellersIn, SellersRefused, tellSeller } from "@/lib/sellers"
import { DISPUTE_PICTURE } from "@/settings/sellers"

/** The picture, and some room for the rest of the form. */
const MOST = DISPUTE_PICTURE + 100_000

/** A customer shows what is wrong. The picture goes on to the back end, and nothing of it is kept here or written in a log. */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; id: string; part: string }> }) {
  const w = await where(params), { id, part } = await params, page = `/account/orders/${id}/seller/${part}`, here = w.url + page, wrong = (code: string) => goTo(`${here}?error=to_seller${code}`)
  if (!hasCustomers(w.shop) || !/^\w{1,80}$/.test(id) || !/^prt_[0-9a-f-]{36}$/.test(part)) return new Response("Page not found", { status: 404 })
  const s = await session(w.shop)
  if (s.state === "signed-out") return goTo(signInUrl(w, w.path + page))
  if (s.state !== "active") return goTo(here)
  // Before anything is read. Every browser says how much it sends.
  if (!(Number(request.headers.get("content-length") ?? NaN) <= MOST)) return wrong("_picture")
  try {
    const o = await orderOf(w.shop, s.person, id), p = o && (await sellersIn(w.shop, o))?.find((y) => y.part === part)
    if (!o || !p) return new Response("Page not found", { status: 404 })
    const form = await request.formData().catch(() => null), dispute = p.disputes.find((d) => d.id === form?.get("dispute")), picture = form?.get("picture")
    if (!dispute) return new Response("Page not found", { status: 404 })
    if (!(picture instanceof File) || !picture.size || picture.size > DISPUTE_PICTURE) return wrong("_picture")
    const bytes = Buffer.from(await picture.arrayBuffer())
    if (!pictureKind(bytes)) return wrong("_picture")
    await tellSeller(w.shop, o, { do: "picture-add", dispute: dispute.id, data: bytes.toString("base64") })
    return goTo(here)
  } catch (error) {
    if (error instanceof NoCustomer) return goTo(here) // The page says why.
    const status = error instanceof SellersRefused ? error.status : 0
    console.error(JSON.stringify({ event: "seller_not_shown", storefront: w.shop.id, reason: (error as Error).message.slice(0, 200) }))
    return wrong(status === 409 || status === 429 ? "_changed" : status === 400 ? "_picture" : "")
  }
}
