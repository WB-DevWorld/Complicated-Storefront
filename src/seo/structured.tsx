import { isAvailable, type Product, type Variant } from "@/lib/medusa"
import type { place } from "@/lib/page"
import { productTail } from "./metadata"

function Data({ value }: { value: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(value).replace(/</g, "\\u003c") }} />
}
/** The product as search engines read it. It says only what the page shows. */
export function ProductData({ where, product: p, variant: v }: { where: ReturnType<typeof place>; product: Product; variant?: Variant }) {
  if (!v?.calculated_price) return null
  const seller = p.metadata?.company_name
  return <Data value={{
    "@context": "https://schema.org", "@type": "Product", name: p.title, sku: v.sku ?? undefined, image: p.images?.map((i) => i.url), description: p.description ?? undefined,
    offers: {
      "@type": "Offer", url: where.url + productTail(p), price: v.calculated_price.calculated_amount, priceCurrency: v.calculated_price.currency_code.toUpperCase(),
      availability: `https://schema.org/${isAvailable(v) ? "InStock" : "OutOfStock"}`, ...(typeof seller === "string" && seller ? { seller: { "@type": "Organization", name: seller } } : {}),
    },
  }} />
}
