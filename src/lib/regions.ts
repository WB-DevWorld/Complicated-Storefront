/**
 * The regions of a country, for a list to pick from. The words go to Medusa as they are: it offers
 * some deliveries only for a region spelled exactly so. A country without a list gets a box to type in.
 */
const REGIONS: Record<string, string[]> = {
  gh: ["Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern", "Greater Accra", "North East", "Northern", "Oti", "Savannah", "Upper East", "Upper West", "Volta", "Western", "Western North"],
  us: ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"],
  ca: ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories", "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"],
}
export const regionsOf = (country: string) => REGIONS[country] ?? []

/** Where letters and parcels go without a postcode, the checkout has no box for one. An address there is one box, with the digital address or a landmark in it. */
const NO_POSTCODES = new Set(["gh"])
/** Countries where a carrier takes no parcel without a postcode that looks like theirs. Elsewhere it may stay empty. */
const POSTCODES: Record<string, RegExp> = { us: /^\d{5}(-\d{4})?$/, ca: /^[a-z]\d[a-z] ?\d[a-z]\d$/i, gb: /^[a-z]{1,2}\d[a-z\d]? ?\d[a-z]{2}$/i }
export const needsPostcode = (country: string) => country in POSTCODES
export const postcodeFits = (country: string, typed: string) => POSTCODES[country]?.test(typed.trim()) ?? true
/** What the people there call the part of the country in an address. */
export const provinceWord = (country: string, t: { province: string; state: string; provinceCa: string; county: string }) => ({ us: t.state, ca: t.provinceCa, gb: t.county })[country] ?? t.province
export const hasPostcodes = (country: string) => !NO_POSTCODES.has(country)

const plain = (v: string) => v.toLowerCase().replace(/\bregion\b/g, "").replace(/[\s-]+/g, " ").trim()
/** What was typed, as the list spells it. Null when the country has a list and this isn't on it. */
export function regionIn(country: string, typed: string | null | undefined): string | null {
  const list = regionsOf(country), word = typed?.trim() ?? ""
  if (!list.length) return word || null
  return list.find((r) => plain(r) === plain(word)) ?? null
}
