import { account } from "@/auth/service"
import { storefront } from "@/lib/config"

/** The account without a country: on to the country this browser used last. */
export async function GET(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  return shop?.signIn ? account(shop, request) : new Response("Page not found", { status: 404, headers: { "x-robots-tag": "noindex" } })
}
