import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"

export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const start = shop.publicPath || "/"
  return Response.json({
    id: `${shop.publicPath}/`, name: shop.name, short_name: shop.name, start_url: start, scope: `${shop.publicPath}/`, display: "standalone",
    theme_color: shop.brand.header, background_color: "#ffffff",
    icons: shop.brand.logoUrl ? [{ src: shop.brand.logoUrl, sizes: "any" }] : [],
  }, { headers: { "content-type": "application/manifest+json" } })
}
