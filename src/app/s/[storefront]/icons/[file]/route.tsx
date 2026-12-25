import { ImageResponse } from "next/og"
import { storefront } from "@/lib/config"
import { drawnIcon } from "@/media/icon"
import { ICONS, initials } from "@/pwa/manifest"
import { DRAWN } from "@/settings/picture"

/** App icons: from the picture staff gave, or else drawn from the shop's name and colour. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string; file: string }> }) {
  const p = await params
  const shop = storefront(p.storefront)
  const logo = p.file === "logo.svg" && shop?.brand.logoUrl?.match(DRAWN)?.[1]
  if (logo) return new Response(Buffer.from(logo, "base64"), { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=86400" } })
  const icon = ICONS.find((i) => i.file === p.file)
  if (!shop || !icon) return new Response("Page not found", { status: 404, headers: { "cache-control": "no-store" } })
  if (shop.brand.icon) try {
    return new Response(new Uint8Array(await drawnIcon(shop.brand.icon, icon, shop.brand.primary)), { headers: { "content-type": "image/png", "cache-control": "public, max-age=86400" } })
  } catch (error) { console.error(JSON.stringify({ event: "icon_failed", storefront: shop.id, reason: (error as Error).message })) }
  // Phones cut a maskable icon to their own shape, so its letters keep to the safe middle.
  const letters = Math.round(icon.size * (icon.maskable ? 0.34 : 0.46))
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: shop.brand.primary, color: "#ffffff", fontSize: letters }}>{initials(shop.name)}</div>,
    { width: icon.size, height: icon.size, headers: { "cache-control": "public, max-age=86400" } },
  )
}
