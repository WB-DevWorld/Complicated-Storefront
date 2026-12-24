import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { order } from "@/lib/medusa"
import { money } from "@/lib/money"
import { type Params, where } from "@/lib/page"
import { sellerOn } from "@/lib/seller"
import { read } from "@/lib/session"

export const metadata: Metadata = { robots: { index: false } }
/** The order this browser made. Its number is never taken from the address. */
export default async function OrderPage({ params }: { params: Params }) {
  const { shop, country, lang, t, path, url } = await where(params)
  const id = await read(shop, "order", country)
  const o = id ? await order(shop, id) : null
  if (!o) redirect(`${url}/basket`)
  const m = (n: number) => money(n, o.currency_code, lang)
  const sellers = [...new Set(o.items.flatMap((i) => sellerOn(i) ?? []))]
  return <div className="panel">
    <h1>{t.thanks}</h1><p>{t.orderNo}: <strong>{o.display_id}</strong></p><p>{t.sentTo} {o.email}</p>
    <table><tbody>
      {o.items.map((i) => <tr key={i.id}><td>{i.quantity} × {i.product_title} {i.variant_title}</td><td>{m(i.total)}</td></tr>)}
      <tr><td>{t.delivery}</td><td>{m(o.shipping_total)}</td></tr><tr><th scope="row">{t.total}</th><td className="price">{m(o.total)}</td></tr>
    </tbody></table>
    {sellers.length > 0 && <p className="soft">{t.soldBy} {sellers.join(", ")}</p>}
    <p><Link className="button" href={path}>{t.keepShopping}</Link></p>
  </div>
}
