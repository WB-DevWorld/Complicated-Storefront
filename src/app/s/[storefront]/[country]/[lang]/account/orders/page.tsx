import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { hasCustomers, ordersOf } from "@/auth/customer"
import { Back, CantCheck, customerPart, EarlierOrders, word } from "@/auth/parts"
import { signedIn } from "@/auth/session"
import { money } from "@/lib/money"
import { one, type Params, type Search, where } from "@/lib/page"

const PER_PAGE = 20
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.yourOrders, robots: { index: false } }
}
export default async function Orders({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params)
  const { shop, lang, t, path } = w
  if (!hasCustomers(shop)) notFound()
  const here = `${path}/account/orders`
  const s = await signedIn(w, here)
  if (s.state !== "active") return <CantCheck w={w} path={here} />
  const page = Math.min(Math.max(1, Math.floor(Number(one((await searchParams).page)) || 1)), 50)
  return <>
    <Back href={`${path}/account`}>{t.yourAccount}</Back>
    <h1>{t.yourOrders}</h1>
    {await customerPart(w, () => ordersOf(shop, s.person, page, PER_PAGE), ({ orders, more }) => <>
      {orders.length === 0 && <p className="panel">{t.noOrders}</p>}
      {orders.map((o) => <article className="panel" key={o.id}>
        <h2><Link href={`${here}/${o.id}`} prefetch={false}>{t.orderNo} {o.display_id}</Link></h2>
        <p>{t.placedOn} {new Date(o.created_at).toLocaleDateString(lang, { dateStyle: "medium", timeZone: "UTC" })} · <strong>{money(o.total, o.currency_code, lang)}</strong></p>
        <p className="soft">{[word(t, "pay", o.payment_status), word(t, "ship", o.fulfillment_status)].filter(Boolean).join(" · ")}</p>
      </article>)}
      {(page > 1 || more) && <p className="row">{page > 1 && <Link href={`${here}?page=${page - 1}`} prefetch={false}>{t.prev}</Link>}{more && <Link href={`${here}?page=${page + 1}`} prefetch={false}>{t.nextPage}</Link>}</p>}
    </>)}
    <EarlierOrders w={w} />
  </>
}
