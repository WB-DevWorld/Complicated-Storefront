import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { llmsTxt } from "@/seo/files"

export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  return new Response(llmsTxt(shop), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=900" } })
}
