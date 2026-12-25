import type { Metadata } from "next"
import type { ReactNode } from "react"
import "@/components/style.css"
import { Shell } from "@/components"
import { WaysOn } from "@/components/ways-on"
import { ShopHelper } from "@/components/catalogue/helper"
import { menuCategories, tree } from "@/components/catalogue/tree"
import { partsOf } from "@/components/designs"
import { PreviewEar } from "@/components/preview-ear"
import { live } from "@/lib/config"
import { market } from "@/lib/medusa"
import { type Params, where } from "@/lib/page"
import { NewsletterBand } from "@/newsletter/form"
import { AppShell } from "@/pwa/shell"
import { countryMeta } from "@/seo/metadata"

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return countryMeta(await where(params))
}

export default async function Layout({ children, params }: { children: ReactNode; params: Params }) {
  const w = await where(params)
  // The menu is not worth losing the page for: without Medusa, the basket and the payment check still open.
  const shelves = tree(await menuCategories(w.shop))
  // Where nothing is sold, the ways to order go from the menus too (styles/shell.css).
  const away = (await market(w.shop, w.country).catch(() => undefined)) === null
  const { Header, Footer, Dock, Closing } = partsOf(w.shop)
  return <Shell shop={w.shop} lang={`${w.lang}-${w.country.toUpperCase()}`}>
    <Header w={w} categories={shelves} />
    <main id="main" className="wrap" tabIndex={-1} data-away={away || undefined}>{children}<WaysOn w={w} categories={shelves} /></main>
    {Closing && <Closing w={w} />}
    <NewsletterBand w={w} />
    <Footer w={w} categories={shelves} />
    <Dock w={w} />
    <ShopHelper basket={`${w.path}/basket`} words={{ basket: w.t.basket, close: w.t.close, quickView: w.t.quickView, loading: w.t.loading, failed: w.t.e_no_answer }} />
    <AppShell shop={w.shop} lang={w.lang} />
    {w.shop.preview && live.dashboard && <PreviewEar from={live.dashboard} />}
  </Shell>
}
