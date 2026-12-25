import type { Metadata } from "next"
import { elsewhere, findProduct, productFacts } from "@/commerce/product"
import { Away } from "@/components/away"
import { ProductView } from "@/components/catalogue/product-view"
import type { Search } from "@/lib/page"
import { countProduct } from "@/measure/tally"
import { productMeta } from "@/seo/metadata"
import { ProductData } from "@/seo/structured"
import { themeOf } from "@/themes/registry"

type Props = { params: Promise<{ storefront: string; country: string; lang: string; handle: string }>; searchParams: Search }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const gone = await elsewhere(params)
  if (gone) return { title: gone.title, robots: { index: false, follow: false } }
  const w = await findProduct(params)
  return productMeta(w, w.p)
}

export default async function ProductPage({ params, searchParams }: Props) {
  const gone = await elsewhere(params)
  if (gone) return <><h1>{gone.title}</h1><Away w={gone.w} tail={gone.tail} /></>
  const facts = await productFacts(params, searchParams), theme = await themeOf(facts.w.shop)
  await countProduct(facts.w, facts.here)
  return <>
    <ProductData where={facts.w} product={facts.publicProduct} canPay={facts.canBuy} rating={facts.rating} kinds={facts.way.map((c) => c.name)} />
    {theme?.Product ? <theme.Product facts={facts} settings={theme.values} /> : <ProductView facts={facts} />}
  </>
}
