import type { ReactNode } from "react"
import type { place } from "@/lib/page"
import { provinceWord, regionIn, regionsOf } from "@/lib/regions"

/** The region of an address: a list where the country has one, else a box. A saved word that isn't on the list has to be picked again. */
export function RegionField({ country, t, value, more, children }: { country: string; t: ReturnType<typeof place>["t"]; value?: string | null; /** For the box itself, and below it. */ more?: object; children?: ReactNode }) {
  const list = regionsOf(country), now = regionIn(country, value) ?? ""
  return <label>{provinceWord(country, t)}{list.length
    ? <select name="province" defaultValue={now} autoComplete="address-level1" required {...more}><option value="" disabled>{country === "gh" ? t.pickRegion : t.pickOne}</option>{list.map((r) => <option key={r}>{r}</option>)}</select>
    : <input name="province" defaultValue={now} autoComplete="address-level1" required maxLength={200} {...more} />}{children}</label>
}
