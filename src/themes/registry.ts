import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Theme } from "./contract"
import { valuesOf } from "./settings"

/** Themes that draw whole pages of their own. Each stands in src/themes/<name>, whose index exports `theme({ … })` as its default. */
const themes: Partial<Record<Design, () => Promise<{ default: Theme }>>> = {
  atlas: () => import("./atlas"),
  bloom: () => import("./bloom"),
  volt: () => import("./volt"),
  clay: () => import("./clay"),
  folio: () => import("./folio"),
  studio: () => import("./studio"),
}

/** The shop's theme with its settings, or null while its design is only a stylesheet and a few parts (src/components/designs). */
export async function themeOf(shop: Storefront) {
  const load = themes[shop.brand.design]
  if (!load) return null
  const { default: theme } = await load()
  return { ...theme, values: valuesOf(theme.settings, shop.themeSettings[shop.brand.design]) }
}
