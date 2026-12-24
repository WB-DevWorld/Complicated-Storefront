import type { ReactNode } from "react"
import type { Storefront } from "@/lib/config"
import { errorText, type text } from "@/lib/text"
import { DesignStyles } from "./designs/styles"
import { showOwn } from "@/media/pictures"
import { fontClass } from "./fonts"
import { colours } from "./look"

export { Icon } from "./icons"
export { Pending } from "./pending"

export function Shell({ shop, lang, children }: { shop: Storefront; lang: string; children: ReactNode }) {
  return <html lang={lang} data-design={shop.brand.design} className={fontClass(shop)} style={colours(shop)}><body><DesignStyles design={shop.brand.design} />{children}</body></html>
}
export function Brand({ shop, href }: { shop: Storefront; href: string }) {
  return <a className="brand" href={href}>{shop.brand.logoUrl ? <img {...showOwn(shop, shop.brand.logoUrl)} sizes="200px" alt={shop.name} /> : shop.name}</a>
}
export function Notice({ t, code }: { t: ReturnType<typeof text>; code?: string }) {
  const words = errorText(t, code)
  return words ? <p className="notice" role="alert">{words}</p> : null
}
