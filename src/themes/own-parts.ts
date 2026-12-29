import type { Design } from "@/settings/brand"
import type { Parts } from "./contract"

/**
 * The themes with small parts of their own (contract.ts). Not in the registry, so that an article doesn't bring the themes' pages along,
 * and apart from parts.ts, because the shared product card asks here too.
 */
const parts: Partial<Record<Design, () => Promise<{ default: Parts }>>> = {
  atlas: () => import("./atlas/parts"),
  bloom: () => import("./bloom/parts"),
  volt: () => import("./volt/parts"),
  clay: () => import("./clay/parts"),
  folio: () => import("./folio/parts"),
  studio: () => import("./studio/parts"),
}
export const ownPartsOf = async (shop: { brand: { design: Design } }): Promise<Parts> => (await parts[shop.brand.design]?.())?.default ?? {}
