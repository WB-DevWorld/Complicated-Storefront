import { WithEmail } from "@/components/email"
import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { KeepOrder } from "@/auth/keep-order"
import { Summary, Way } from "@/components/checkout"
import { toldAbroad } from "@/lib/abroad"
import { momentIn } from "@/lib/arrives"
import { buyerOf } from "@/lib/buyer"
import { order, placedOrder } from "@/lib/medusa"
import { unpaidMomo } from "@/lib/momo"
import { orderLink } from "@/lib/order-link"
import { type Params, where } from "@/lib/page"
import { soldLine } from "@/lib/seller"
import { read } from "@/lib/session"
import { soldEach } from "@/lib/sold-by"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { t } = await where(params)
  return { title: t.placed, robots: { index: false } }
}
/** The order this browser made. Its number is never taken from the address. */
export default async function OrderPage({ params }: { params: Params }) {
  const w = await where(params)
  const { shop, country, lang, t, path, url } = w
  const id = await read(shop, "order", country)
  // The business comes from the order's basket: Medusa leaves an order's own notes out here.
  const placed = id && shop.buyerDetails ? await placedOrder(shop, id) : null, o = placed ?? (id ? await order(shop, id) : null)
  if (!o) redirect(`${url}/basket`)
  // An order made before it is paid has a page of its own, which never says thank you too early.
  if (await unpaidMomo(shop, o)) redirect(`${orderLink(url, shop, o.id)}/pay`)
  const each = await soldEach(shop, o), sellers = [...new Set(each.values())], buyer = placed ? buyerOf(placed) : undefined, [duties] = toldAbroad(w, o.currency_code)
  return <>
    <Way w={w} at={2} />
    <div className="till">
      <div className="panel"><h1>{t.thanks}</h1><p>{t.orderNo}: <strong>{o.display_id}</strong>{o.created_at && <><br /><span className="soft">{t.placedOn} {momentIn(o.created_at, country, lang)}</span></>}</p><p>{t.keepOrder} {!shop.orderEmails && t.noOrderEmail}</p><p>{shop.orderEmails ? t.orderEmail : t.sentTo} {o.email && <WithEmail>{o.email}</WithEmail>}</p>
        {buyer && <p>{t.buyerFor}: {buyer.business_name}{buyer.tin && ` (TIN ${buyer.tin})`}</p>}
        <p><a href={orderLink(url, shop, o.id)}>{t.follow}</a><br /><span className="soft">{t.followWhy} {t.linkPrivate}</span></p>
        <KeepOrder w={w} o={o} />
        <p><Link className="button" href={path}>{t.keepShopping}</Link></p></div>
      <Summary w={w} of={o} delivered by={shop.marketplace && sellers.length > 1 ? each : undefined}>{duties && <p className="soft">{duties}</p>}{sellers.length > 0 && <p className="soft">{soldLine(w, sellers)}</p>}</Summary>
    </div>
  </>
}
