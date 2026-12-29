import { expect, it } from "vitest"
import { brandSettings, designNames } from "@/settings/brand"
import { looks } from "@/themes/looks"
import { formOf, themeSettings, wrongIn } from "@/themes/settings"

it.each(designNames)("offers looks for %s that a shop can publish", (design) => {
  const all = looks[design], settings = themeSettings[design]
  expect(all.length).toBeGreaterThan(1); expect(new Set(all.map((l) => l.name)).size).toBe(all.length)
  for (const { name, about, settings: changed = {}, ...brand } of all) {
    expect(about, name).not.toBe("")
    expect(brandSettings.safeParse({ design, ...brand }).error, name).toBeUndefined()
    // Only settings that this design has, with values that fit, and only what differs from how it comes.
    const fields = settings ? formOf(settings) : []
    for (const [key, value] of Object.entries(changed)) { const field = fields.find((f) => f.name === key); expect(field, `${name}: ${key}`).toBeDefined(); expect(value, `${name}: ${key}`).not.toBe(field!.standard) }
    if (settings) expect(wrongIn(settings, changed), name).toBeNull()
  }
})
