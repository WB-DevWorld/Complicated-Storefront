import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { text } from "@/lib/text"
import { Email } from "@/components/email"

export const metadata: Metadata = { robots: { index: false } }
/** The fallback after paying, when this browser no longer knows which basket was paid. */
export default async function Checking({ params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const t = text(shop.defaultLanguage)
  const { phone, email } = shop.brand
  return <div className="panel">
    <h1>{t.waiting}</h1><p>{t.checkingBody}</p>
    {(phone || email) && <p>{phone && <a href={`tel:${phone}`}>{phone}</a>} {email && <Email to={email} />}</p>}
  </div>
}
