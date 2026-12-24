import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"

/** The key that lets this shop tell Bing and other engines what changed: see scripts/index-now.ts. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const key = storefront((await params).storefront)?.seo.indexNowKey
  if (!key) notFound()
  return new Response(key, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=900" } })
}
