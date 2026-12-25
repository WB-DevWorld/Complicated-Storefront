/**
 * The regions of a country, for a list to pick from. The words go to Medusa as they are: it offers
 * some deliveries only for a region spelled exactly so. A country without a list gets a box to type in.
 */
const REGIONS: Record<string, string[]> = {
  gh: ["Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern", "Greater Accra", "North East", "Northern", "Oti", "Savannah", "Upper East", "Upper West", "Volta", "Western", "Western North"],
}
export const regionsOf = (country: string) => REGIONS[country] ?? []

/** Where letters and parcels go without a postcode, the checkout has no box for one. An address there is one box, with the digital address or a landmark in it. */
const NO_POSTCODES = new Set(["gh"])
export const hasPostcodes = (country: string) => !NO_POSTCODES.has(country)

const plain = (v: string) => v.toLowerCase().replace(/\bregion\b/g, "").replace(/[\s-]+/g, " ").trim()
/** What was typed, as the list spells it. Null when the country has a list and this isn't on it. */
export function regionIn(country: string, typed: string | null | undefined): string | null {
  const list = regionsOf(country), word = typed?.trim() ?? ""
  if (!list.length) return word || null
  return list.find((r) => plain(r) === plain(word)) ?? null
}
