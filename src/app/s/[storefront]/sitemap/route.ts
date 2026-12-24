import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { handles, NoAnswer } from "@/lib/medusa"
import { answerXml, laterXml, sitemapIndex } from "@/seo/files"

/** The list of sitemaps. It names only the countries the shop wants in search. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop || !shop.seo.indexedCountries.length) notFound()
  try {
    return answerXml(sitemapIndex(shop, (await handles(shop, 1, 0)).count))
  } catch (error) {
    if (error instanceof NoAnswer) return laterXml()
    throw error
  }
}
