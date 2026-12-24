import { after } from "next/server"
import { storefront } from "@/lib/config"
import { counter, tell, viewSchema } from "@/visitors/umami"

/** Takes a page view from the shop's own page and passes the little that may be known on to Umami. */
export async function POST(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront), to = shop && counter(shop)
  if (!shop || !to) return new Response(null, { status: 404 })
  const text = await request.text()
  let found
  try { found = text.length < 5000 ? viewSchema.safeParse(JSON.parse(text)) : null } catch { found = null }
  if (!found?.success) return new Response(null, { status: 400 })
  const { data } = found, headers = new Headers(request.headers)
  after(() => tell(to, shop, data, headers))
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
}
