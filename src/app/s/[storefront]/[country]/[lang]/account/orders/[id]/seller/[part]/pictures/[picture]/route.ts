import { hasCustomers, NoCustomer, orderOf } from "@/auth/customer"
import { session } from "@/auth/session"
import { where } from "@/lib/page"
import { disputePicture, sellersIn } from "@/lib/sellers"

/** One picture of a dispute, for the customer whose order it is, and never for a cache in between. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string; country: string; lang: string; id: string; part: string; picture: string }> }) {
  const w = await where(params), { id, part, picture } = await params, none = (status = 404) => new Response(null, { status, headers: { "cache-control": "private, no-store" } })
  if (!hasCustomers(w.shop) || !/^\w{1,80}$/.test(id) || !/^prt_[0-9a-f-]{36}$/.test(part)) return none()
  const s = await session(w.shop)
  if (s.state !== "active") return none()
  try {
    const o = await orderOf(w.shop, s.person, id), dispute = o && (await sellersIn(w.shop, o))?.find((p) => p.part === part)?.disputes.find((d) => d.pictures.some((x) => x.id === picture))
    const bytes = o && dispute ? await disputePicture(w.shop, o, dispute.id, picture) : null
    return bytes ? new Response(new Uint8Array(bytes), { headers: { "content-type": "image/webp", "cache-control": "private, no-store", "x-content-type-options": "nosniff" } }) : none()
  } catch (error) { if (error instanceof NoCustomer) return none(); console.error(JSON.stringify({ event: "seller_picture_away", storefront: w.shop.id, reason: (error as Error).message.slice(0, 200) })); return none(503) }
}
