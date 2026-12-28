import { secret, storefront } from "@/lib/config"
import { genuine, newsOf, noticeOf } from "@/order-email/notice"
import { emailNews, emailOrder, emailReady } from "@/order-email/tell"

const LONGEST = 10_000
const say = (status: number, words: string) => new Response(words, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } })

/**
 * Medusa says here that an order was placed, or that one is ready to collect (`order.ready_to_collect`), and
 * the customer gets one email about it. With `orderEmails.news` also when it was paid by hand, sent, cancelled or paid
 * back. The order itself is made and kept by Medusa: nothing here can lose or delay it. Medusa asks again after a
 * 5xx answer, so that is given only when another email can't be a second one.
 */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront), key = shop?.orderEmails?.noticeKeyEnv
  if (!shop || !key) return say(404, "This shop takes no notices of orders")
  if (Number(request.headers.get("content-length") ?? 0) > LONGEST) return say(413, "Too long")
  const body = await request.text()
  if (!genuine(secret(key, shop), request.headers, body)) return say(401, "Not signed by the shop's Medusa, or too old")
  const found = noticeOf(body)
  if (!found) return say(400, "Not a notice about an order")
  const { topic, fulfillment_id: parcel, no_notification: quiet, order: { id, sales_channel_id: channel } } = found
  const ready = topic === "order.ready_to_collect", news = shop.orderEmails?.news ? newsOf(found) : null
  if (quiet || (topic !== "order.placed" && !ready && !news) || (channel && shop.medusa.salesChannelId && channel !== shop.medusa.salesChannelId)) return say(200, "Nothing to do")
  if (ready && !parcel) return say(400, "Not said which goods")
  return (await (news ? emailNews(shop, id, news, { channel }) : ready ? emailReady(shop, id, parcel!, { channel }) : emailOrder(shop, id, { channel }))) === "sent" ? say(200, "Done") : say(503, "Not yet")
}
