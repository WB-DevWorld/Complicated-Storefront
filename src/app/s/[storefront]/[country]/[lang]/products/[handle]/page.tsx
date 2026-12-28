import type { Metadata } from "next"
import { elsewhere, findProduct, productFacts } from "@/commerce/product"
import { Away } from "@/components/away"
import { ArticleCards } from "@/components/articles"
import { AskAbout } from "@/components/help"
import { OtherKind } from "@/components/wanted"
import { ProductView } from "@/components/catalogue/product-view"
import { aboutProduct } from "@/lib/articles"
import type { Search } from "@/lib/page"
import { countProduct } from "@/measure/tally"
import { productMeta } from "@/seo/metadata"
import { ProductData } from "@/seo/structured"
import { contentText } from "@/text/content"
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
  const facts = await productFacts(params, searchParams), theme = await themeOf(facts.w.shop), written = aboutProduct(facts.w.shop, facts.handle, 3)
  await countProduct(facts.w, facts.here)
  return <>
    <ProductData where={facts.w} product={facts.publicProduct} canPay={facts.canBuy} rating={facts.rating} kinds={facts.way.map((c) => c.name)} seller={facts.stock?.seller} />
    {theme?.Product ? <theme.Product facts={facts} settings={theme.values} /> : <ProductView facts={facts} />}
    <AskAbout w={facts.w} handle={facts.handle} />
    <OtherKind w={facts.w} handle={facts.handle} />
    {written.length > 0 && <section className="section" aria-labelledby="written"><header><h2 id="written">{contentText(facts.w.lang).about}</h2></header><ArticleCards w={facts.w} list={written} level="h3" /></section>}
  </>
}
