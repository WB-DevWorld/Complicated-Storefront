import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import { z } from "zod"
import { lower } from "@/commerce/product"
import { colour, formOf, themeSettings, valuesOf, wrongIn } from "@/themes/settings"

const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const f = join(dir, n); return statSync(f).isDirectory() ? files(f) : /\.tsx?$/.test(n) ? [f] : [] })
const read = (f: string) => readFileSync(f, "utf8")
/** What a file loads. Types leave nothing behind, so they don't count. */
const imports = (f: string) => [...read(f).replace(/import type [^"]*"[^"]+"/g, "").matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]!)
const themes = readdirSync("src/themes").filter((n) => statSync(join("src/themes", n)).isDirectory())

/**
 * The places that may still ask which design a shop has, with how often. They go away as themes take over
 * (docs/architecture/THEMES.md). A new place, or one more question in an old one, belongs in a theme instead.
 */
const ASKING: Record<string, number> = {
  "src/components/catalogue/fold.tsx": 1,
  "src/components/catalogue/list-page.tsx": 1,
  "src/components/catalogue/listing.tsx": 1,
  "src/components/catalogue/near.tsx": 1,
  "src/components/catalogue/product-card.tsx": 2,
  "src/components/catalogue/product-view.tsx": 2,
  // The name on the page, and its stylesheet: these stay.
  "src/components/index.tsx": 2,
}

it("asks which design a shop has only where it was asked before", () => {
  const found: Record<string, number> = {}
  for (const f of files("src")) {
    if (/^src\/(themes|components\/designs)\//.test(f)) continue
    const n = read(f).match(/brand\.design\b/g)?.length
    if (n) found[f] = n
  }
  expect(found).toEqual(ASKING)
})
it("keeps looks out of the foundation", () => {
  for (const f of files("src/commerce")) {
    expect(f, "facts are plain values, so no page parts").toMatch(/\.ts$/)
    expect(read(f), f).not.toMatch(/className|brand\.design/)
    expect(imports(f).filter((i) => /\/(designs|themes)(\/|$)|\.css$/.test(i)), f).toEqual([])
  }
})
it.each(themes)("keeps the theme %s to itself, with its facts from the foundation", (name) => {
  for (const f of files(join("src/themes", name))) {
    const far = imports(f).filter((i) => /components\/designs/.test(i) || (/themes\//.test(i) && !/themes\/contract$/.test(i) && !i.includes(`themes/${name}`)) || /lib\/medusa$/.test(i))
    expect(far, f).toEqual([])
  }
})
it("shows the price of a litre in every design's product page, and what to know before buying before its button", () => {
  for (const f of ["src/components/catalogue/product-view.tsx", ...files("src/themes").filter((f) => f.endsWith("/product.tsx"))]) {
    const code = read(f), at = code.indexOf("<Heed notices={x.notices}")
    expect(at, f).toBeGreaterThan(0); expect(at, f).toBeLessThan(code.indexOf("<Buy ")); expect(code, f).toContain("{price.unit}")
  }
})
it("gives the home page its search-engine data once, from the route", () => {
  expect(files("src").filter((f) => /<ShopData\b/.test(read(f)))).toEqual(["src/app/s/[storefront]/[country]/[lang]/page.tsx"])
})
it("says how much lower a price for more pieces is, and nothing when it isn't", () => {
  expect([85, 83.73, 82.88, 82.45, 90].map((now) => lower(85, now, "en"))).toEqual([undefined, "1.5%", "2.5%", "3%", undefined])
})
it.each(themes)("knows the settings of the theme %s without its pages", async (name) => {
  const file = join("src/themes", name, "settings.ts"), { default: settings } = await import(`../../${file}`)
  expect(imports(file).filter((i) => i !== "zod" && i !== "../settings" && i !== "@/themes/settings")).toEqual([])
  expect(themeSettings[name as keyof typeof themeSettings]).toBe(settings)
  expect(formOf(settings).length).toBeGreaterThan(0)
})

const sample = z.object({
  tabs: z.enum(["row", "folded"]).default("row").meta({ title: "Details", ui: { group: "Product page", options: { row: "In a row of tabs", folded: "Folded" } } }),
  perRow: z.int().min(2).max(6).default(4).meta({ title: "Products in a row" }),
  trust: z.boolean().default(true).meta({ title: "Show the promises", description: "Beside the button." }),
  bar: colour("#0F6B6B").meta({ title: "The bar" }),
  line: z.string().max(60).default("").meta({ title: "Line at the top" }),
})
it("draws a form from a theme's schema", () => {
  expect(formOf(sample)).toEqual([
    { name: "tabs", title: "Details", description: undefined, group: "Product page", standard: "row", kind: "choice", options: [{ value: "row", label: "In a row of tabs" }, { value: "folded", label: "Folded" }] },
    { name: "perRow", title: "Products in a row", description: undefined, group: "", standard: 4, kind: "number", least: 2, most: 6, whole: true },
    { name: "trust", title: "Show the promises", description: "Beside the button.", group: "", standard: true, kind: "switch" },
    { name: "bar", title: "The bar", description: undefined, group: "", standard: "#0F6B6B", kind: "colour" },
    { name: "line", title: "Line at the top", description: undefined, group: "", standard: "", kind: "text", most: 60 },
  ])
  expect(() => formOf(z.object({ x: z.array(z.string()).default([]).meta({ title: "X" }) }))).toThrow("can't show")
  expect(() => formOf(z.object({ x: z.string().meta({ title: "X" }) }))).toThrow("needs a default")
})
it("keeps what staff changed, and lets nothing outdated close a shop", () => {
  expect(valuesOf(sample)).toEqual({ tabs: "row", perRow: 4, trust: true, bar: "#0F6B6B", line: "" })
  expect(valuesOf(sample, { perRow: 3, tabs: "gone", old: 1 })).toMatchObject({ perRow: 3, tabs: "row" })
  expect(valuesOf(sample, { perRow: 3, old: 1 })).not.toHaveProperty("old")
})
it("tells staff what doesn't fit", () => {
  expect(wrongIn(sample, { perRow: 3, old: 1 })).toBeNull()
  expect(wrongIn(sample, { bar: "teal" })).toBe("The bar: a colour such as #1246AB")
  expect(wrongIn(sample, { perRow: 9 })).toBe("Products in a row: a whole number from 2 to 6")
})
