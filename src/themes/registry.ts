import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Frame, Theme } from "./contract"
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

/** The themes that draw what stands around every page. Apart from the pages, so that a page about something else doesn't bring those along. */
const frames: Partial<Record<Design, () => Promise<{ default: Frame }>>> = {
  atlas: () => import("./atlas/frame"),
  volt: () => import("./volt/frame"),
  folio: () => import("./folio/frame"),
  bloom: () => import("./bloom/frame"),
  studio: () => import("./studio/frame"),
  clay: () => import("./clay/frame"),
}

/** The shop's theme with its settings, or null for Market, which has the usual pages and a few parts of its own (src/components/designs). */
export async function themeOf(shop: Storefront) {
  const load = themes[shop.brand.design]
  if (!load) return null
  const { default: theme } = await load()
  return { ...theme, values: valuesOf(theme.settings, shop.themeSettings[shop.brand.design]) }
}
/** The same for the header, the footer and the bar at the thumb. */
export async function themeFrameOf(shop: Storefront) {
  const load = frames[shop.brand.design]
  if (!load) return null
  const { default: frame } = await load()
  return { ...frame, values: valuesOf(frame.settings, shop.themeSettings[shop.brand.design]) }
}
