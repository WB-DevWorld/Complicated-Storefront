import type { Storefront } from "@/lib/config"
import { place } from "@/lib/page"

export const ICONS = [
  { file: "192.png", size: 192, maskable: false },
  { file: "512.png", size: 512, maskable: false },
  { file: "maskable-512.png", size: 512, maskable: true },
  { file: "apple-180.png", size: 180, maskable: true },
]
export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  return (words.length > 1 ? words.slice(0, 2).map((w) => [...w][0]).join("") : [...name].slice(0, 2).join("")).toUpperCase()
}
export const appName = (shop: Storefront) => shop.brand.appName ?? shop.name
export const tabIcon = (shop: Storefront) => (shop.brand.icon ? undefined : shop.brand.icons?.["192"]) ?? `${shop.publicPath}/icons/192.png`
export const appleIcon = (shop: Storefront) => (shop.brand.icon ? undefined : shop.brand.icons?.["192"]) ?? `${shop.publicPath}/icons/apple-180.png`

/**
 * One app for each shop: the id never changes, and the scope ends in a slash, so the app never
 * takes in the other website on the same host. It opens at the country it was installed from.
 */
export function manifest(shop: Storefront, at?: ReturnType<typeof place>) {
  const scope = `${shop.publicPath}/`
  const own = shop.brand.icon ? undefined : shop.brand.icons
  return {
    id: scope, scope, start_url: at ? at.path : scope, name: shop.name, short_name: appName(shop), lang: at?.lang ?? shop.defaultLanguage,
    display: "standalone", theme_color: shop.brand.header, background_color: "#ffffff", prefer_related_applications: false,
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
    icons: own
      ? [{ src: own["192"], sizes: "192x192", type: "image/png" }, { src: own["512"], sizes: "512x512", type: "image/png" }, ...(own.maskable ? [{ src: own.maskable, sizes: "512x512", type: "image/png", purpose: "maskable" }] : [])]
      : ICONS.slice(0, 3).map((i) => ({ src: `${scope}icons/${i.file}`, sizes: `${i.size}x${i.size}`, type: "image/png", purpose: i.maskable ? "maskable" : "any" })),
    ...(at ? { shortcuts: [{ name: at.t.basket, url: `${at.path}/basket` }] } : {}),
  }
}
