import { partsOf } from "@/components/designs"
import type { Storefront } from "@/lib/config"
import type { Design } from "@/settings/brand"
import type { Parts } from "./contract"

/** The themes with small parts of their own (contract.ts). Not in the registry, so that an article doesn't bring the themes' pages along. */
const parts: Partial<Record<Design, () => Promise<{ default: Parts }>>> = {}

/** The theme's own, or else what its design still has in src/components/designs, or else the usual ones. */
export const themePartsOf = async (shop: Storefront) => ({ ...partsOf(shop), ...(await parts[shop.brand.design]?.())?.default })
