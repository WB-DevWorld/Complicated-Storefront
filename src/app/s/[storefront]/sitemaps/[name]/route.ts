import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { handles, NoAnswer } from "@/lib/medusa"
import { listTails } from "@/seo/pages"
import { answerXml, laterXml, type Listed, PER_SITEMAP, readSitemapName, sitemap, type Tail } from "@/seo/files"

const AT_ONCE = 200
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string; name: string }> }) {
  const { storefront: id, name } = await params
  const shop = storefront(id), file = shop && readSitemapName(shop, name)
  if (!shop || !file) notFound()
  const products: Listed[] = []
  let tails: Tail[] = []
  const start = (file.part - 1) * PER_SITEMAP
  try {
    if (file.part === 1) tails = await listTails(shop, file)
    while (products.length < PER_SITEMAP) {
      const got = await handles(shop, AT_ONCE, start + products.length)
      products.push(...got.products)
      if (got.products.length < AT_ONCE) break
    }
  } catch (error) {
    if (error instanceof NoAnswer) return laterXml()
    throw error
  }
  if (file.part > 1 && !products.length) notFound()
  return answerXml(sitemap(shop, file, products, tails))
}
