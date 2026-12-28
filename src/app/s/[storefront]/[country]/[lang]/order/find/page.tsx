import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Notice } from "@/components"
import { Email } from "@/components/email"
import { hasCustomers } from "@/auth/customer"
import { findsOrders, findTyped } from "@/auth/find-order"
import { one, type Params, type Search, where } from "@/lib/page"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: (await where(params)).t.findOrder, robots: { index: false } }
}
export default async function FindOrder({ params, searchParams }: { params: Params; searchParams: Search }) {
  const w = await where(params), { shop, t, path } = w, { phone, email } = shop.brand
  if (!findsOrders(shop)) notFound()
  const error = one((await searchParams).error), typed = error ? await findTyped(shop) : undefined
  return <>
    <h1>{t.findOrder}</h1>
    <Notice t={t} code={error} />
    <form className="panel form" method="post" action={`${path}/order/find/open`}>
      <p>{t.findOrderWhy}</p>
      <label>{t.orderNo}<input name="number" inputMode="numeric" autoComplete="off" required maxLength={40} defaultValue={typed?.number} aria-describedby="find-where" /></label>
      <p className="soft" id="find-where">{shop.orderEmails ? t.findOrderMailed : t.findOrderShown}</p>
      <label>{t.phone}<input name="phone" type="tel" autoComplete="tel" required maxLength={40} defaultValue={typed?.phone} /></label>
      <button>{t.findOrderGo}</button>
      {hasCustomers(shop) && <p><Link href={`${path}/account/orders`} prefetch={false}>{t.helpOrders}</Link></p>}
      {(phone || email) && <p className="soft">{t.mailAsk} {phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>}
    </form>
  </>
}
