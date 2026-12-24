import { notFound } from "next/navigation"
import { ImageResponse } from "next/og"
import { storefront } from "@/lib/config"
import { ICONS, initials } from "@/pwa/manifest"

/** App icons drawn from the shop's name and colour, for a shop whose record has no icon files. */
export async function GET(_: Request, { params }: { params: Promise<{ storefront: string; file: string }> }) {
  const p = await params
  const shop = storefront(p.storefront)
  const icon = ICONS.find((i) => i.file === p.file)
  if (!shop || !icon) notFound()
  // Phones cut a maskable icon to their own shape, so its letters keep to the safe middle.
  const letters = Math.round(icon.size * (icon.maskable ? 0.34 : 0.46))
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: shop.brand.primary, color: "#ffffff", fontSize: letters }}>{initials(shop.name)}</div>,
    { width: icon.size, height: icon.size, headers: { "cache-control": "public, max-age=86400" } },
  )
}
