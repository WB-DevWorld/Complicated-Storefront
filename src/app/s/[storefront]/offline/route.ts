import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { offlineHtml } from "@/pwa/offline"

/** Shown by the offline worker. It carries its own styles, because nothing else can be loaded. */
export async function GET(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const asked = new URL(request.url).searchParams.get("lang")
  return new Response(offlineHtml(shop, shop.languages.find((l) => l === asked) ?? shop.defaultLanguage), {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache", "x-robots-tag": "noindex", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'" },
  })
}
