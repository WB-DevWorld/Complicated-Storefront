import type { CSSProperties, ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import { errorText, type text } from "@/lib/text"

export function Shell({ shop, lang, children }: { shop: Storefront; lang: string; children: ReactNode }) {
  const colours = { "--primary": shop.brand.primary, "--accent": shop.brand.accent, "--header": shop.brand.header } as CSSProperties
  return <html lang={lang} style={colours}><body>{children}</body></html>
}
export function Brand({ shop, href }: { shop: Storefront; href: string }) {
  return <a className="brand" href={href}>{shop.brand.logoUrl ? <img src={shop.brand.logoUrl} alt={shop.name} /> : shop.name}</a>
}
export function Notice({ t, code }: { t: ReturnType<typeof text>; code?: string }) {
  const words = errorText(t, code)
  return words ? <p className="notice" role="alert">{words}</p> : null
}
