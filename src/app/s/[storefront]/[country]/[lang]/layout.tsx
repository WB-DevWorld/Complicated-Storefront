import type { Metadata } from "next"
import type { ReactNode } from "react"
import "@/components/style.css"
import { Shell } from "@/components"
import { tree } from "@/components/catalogue/tree"
import { Dock, Footer, Header } from "@/components/header"
import { categories } from "@/lib/catalogue"
import { countryName } from "@/lib/countries"
import { type Params, where } from "@/lib/page"
import { countryMetadata } from "@/seo/metadata"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const w = await where(params)
  return countryMetadata(w, countryName(w.country, w.lang))
}

export default async function Layout({ children, params }: { children: ReactNode; params: Params }) {
  const w = await where(params)
  // The menu is not worth losing the page for: without Medusa, the basket and the payment check still open.
  const shelves = tree(await categories(w.shop).catch(() => []))
  return <Shell shop={w.shop} lang={`${w.lang}-${w.country.toUpperCase()}`}>
    <Header w={w} categories={shelves} />
    <main id="main" className="wrap" tabIndex={-1}>{children}</main>
    <Footer w={w} categories={shelves} />
    <Dock w={w} />
  </Shell>
}
