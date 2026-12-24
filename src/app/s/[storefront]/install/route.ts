import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { countryOpen, languagesFor } from "@/lib/countries"
import { place } from "@/lib/page"
import { manifest } from "@/pwa/manifest"

/** The web app manifest. `?at=gh/en` makes the installed app open in that country. */
export async function GET(request: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  const [country = "", lang] = (new URL(request.url).searchParams.get("at") ?? "").split("/")
  const language = countryOpen(shop, country) ? languagesFor(shop, country).find((l) => l === lang) : undefined
  return Response.json(manifest(shop, language && place(shop, country, language)), { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } })
}
