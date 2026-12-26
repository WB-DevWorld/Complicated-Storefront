import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { text } from "@/lib/text"
import { AskUs } from "@/components/checkout"

export async function generateMetadata({ params }: { params: Promise<{ storefront: string }> }): Promise<Metadata> {
  const shop = storefront((await params).storefront)
  return { title: shop && text(shop.defaultLanguage).waiting, robots: { index: false } }
}
/** The fallback after paying, when this browser no longer knows which basket was paid. */
export default async function Checking({ params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const t = text(shop.defaultLanguage)
  return <div className="panel">
    <h1>{t.waiting}</h1><p>{t.checkingBody}</p>
    <p>{t.checkingLong}</p><AskUs shop={shop} />
  </div>
}
