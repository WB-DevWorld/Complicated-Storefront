import { notFound } from "next/navigation"
import type { ReactNode } from "react"
import "@/components/style.css"
import { Brand, Shell } from "@/components"
import { storefront } from "@/lib/config"

/** Pages that belong to the shop but to no country: choosing one, and the payment check. */
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  return <Shell shop={shop} lang={shop.defaultLanguage}>
    <header className="top"><div className="wrap"><Brand shop={shop} href={shop.publicPath || "/"} /></div></header>
    <main id="main" className="wrap">{children}</main>
  </Shell>
}
