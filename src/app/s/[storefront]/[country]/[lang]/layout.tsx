import type { Metadata } from "next"
import type { ReactNode } from "react"
import "@/components/style.css"
import { Shell } from "@/components"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { type Params, where } from "@/lib/page"
import { AppShell } from "@/pwa/shell"
import { countryMeta } from "@/seo/metadata"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return countryMeta(await where(params))
}

export default async function Layout({ children, params }: { children: ReactNode; params: Params }) {
  const w = await where(params)
  // The menu is not worth losing the page for: without Medusa, the basket and the payment check still open.
  const shelves = tree(await menuCategories(w.shop))
  const { Header, Footer, Dock } = partsOf(w.shop)
  return <Shell shop={w.shop} lang={`${w.lang}-${w.country.toUpperCase()}`}>
    <Header w={w} categories={shelves} />
    <main id="main" className="wrap" tabIndex={-1}>{children}</main>
    <Footer w={w} categories={shelves} />
    <Dock w={w} />
    <AppShell shop={w.shop} lang={w.lang} />
  </Shell>
}
