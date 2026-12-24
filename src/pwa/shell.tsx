import type { Storefront } from "@/lib/config"
import { appText } from "@/text/app"
import type { Language } from "@/lib/config"
import { CountViews } from "@/visitors/count"
import { counter } from "@/visitors/umami"
import { AppBars } from "./bars"
import { appleIcon, appName, tabIcon } from "./manifest"
import "./pwa.css"

/** Placed once in a country's layout. It makes the shop an app: icons, colour, offline worker and messages. */
export function AppShell({ shop, lang }: { shop: Storefront; lang: Language }) {
  return <>
    <meta name="theme-color" content={shop.brand.header} />
    <meta name="apple-mobile-web-app-title" content={appName(shop)} />
    <link rel="icon" href={tabIcon(shop)} />
    <link rel="apple-touch-icon" href={appleIcon(shop)} />
    <AppBars base={shop.publicPath} id={shop.id} t={appText(lang)} />
    {counter(shop) && <CountViews base={shop.publicPath} />}
  </>
}
