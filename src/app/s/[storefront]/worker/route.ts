import { notFound } from "next/navigation"
import { storefront } from "@/lib/config"
import { workerSource } from "@/pwa/worker"

export async function GET(_: Request, { params }: { params: Promise<{ storefront: string }> }) {
  const shop = storefront((await params).storefront)
  if (!shop) notFound()
  // The address is under the shop's path, so the browser gives it that path and nothing above it.
  // Not "no-cache": Cloudflare keeps any .js for hours unless it is told not to store it, and a fix, or
  // the switch that takes the worker off every phone, must arrive at once.
  return new Response(workerSource(shop, process.env.BUILT_ASSET_ORIGIN ?? ""), { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "private, no-store" } })
}
