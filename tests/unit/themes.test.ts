import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { z } from "zod"
import { groupsOf } from "@/commerce/list"
import { lower } from "@/commerce/product"
import { readQuery, writeQuery } from "@/components/catalogue/query"
import { text } from "@/lib/text"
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
  "src/components/catalogue/list-view.tsx": 2,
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
it("draws every list of products in one place, so a theme's own page gets all of them", () => {
  const route = "src/app/s/[storefront]/[country]/[lang]"
  expect(files("src").filter((f) => /<ListView\b/.test(read(f)))).toEqual([`${route}/list.tsx`])
  expect(files("src").filter((f) => /<ListingData\b/.test(read(f))).sort()).toEqual([`${route}/list.tsx`, `${route}/prices/[...list]/page.tsx`])
})
/** What the customer has to be told, whatever a page looks like. A missing one here is a page that hides it. */
const OWED = {
  basket: ["error", "notices", "priceless", "delivery", "off", "total", "local", "sold", "told", "closed", "sending"],
  checkout: ["error", "wrong", "sold", "taxes", "told", "form.hidden", "sellersEach", "sellerCollect", "collect", "none", "noPayment", "ownSignIn", "notes", "conditions", "station", "keep", "business"],
}
it.each([["basket", "BasketView", "basket/page.tsx", "src/components/basket/basket-view.tsx"], ["checkout", "CheckoutView", "checkout/step.tsx", "src/components/checkout-view.tsx"]] as const)("chooses the %s page in one place, and has every such page say what the customer must know", (page, view, route, usual) => {
  expect(files("src").filter((f) => new RegExp(`<${view}\\b`).test(read(f)))).toEqual([`src/app/s/[storefront]/[country]/[lang]/${route}`])
  for (const f of [usual, ...files("src/themes").filter((f) => f.endsWith(`/${page}.tsx`))]) for (const word of OWED[page]) expect(read(f), `${f} leaves out ${word}`).toMatch(new RegExp(`\\b${word.replace(".", "\\.")}\\b`))
})
/** What stands around every page has to lead to the shop's own menus, the basket, another country and the ways to reach the shop. */
it.each(files("src/themes").filter((f) => f.endsWith("/frame.tsx")))("has %s draw the shop's own menus and everything a customer needs from every page", (f) => {
  for (const word of ["t.skip", "<ShopNotice", "nav.bar", "side", "foot", "<Menu", "<SearchForm", "to.basket", "to.account", "country", "change", "contact", "ShopLinks"]) expect(read(f), `${f} leaves out ${word}`).toContain(word)
  // The links of the shop's form, in the usual column or in one the theme draws.
  expect(read(f), `${f} leaves out the links at the bottom`).toMatch(/<FooterLinks|<ShopLinks [^>]*from="footer"/)
})
it("draws what stands around a page in one place, and loads a theme's apart from its pages", () => {
  expect(files("src").filter((f) => /\bframeOf\(/.test(read(f))).sort()).toEqual(["src/app/s/[storefront]/[country]/[lang]/layout.tsx", "src/components/frame.tsx"])
  for (const name of themes) {
    const file = join("src/themes", name, "frame.tsx")
    if (!files(join("src/themes", name)).includes(file)) continue
    expect(read("src/themes/registry.ts")).toContain(`import("./${name}/frame")`)
    // The pages may load the frame's small parts, never the other way round.
    expect(imports(file).filter((i) => /^\.\/(index|home|list|product|basket|checkout|page)$/.test(i)), file).toEqual([])
  }
})
it("has every card of a product say what its price needs", () => {
  const cards = files("src").filter((f) => /\bCardFacts\b/.test(read(f)) && /\bprice\.now\b/.test(read(f)))
  expect(cards).toContain("src/components/catalogue/product-card.tsx")
  for (const f of cards) for (const word of ["noPrice", "price.from", "price.was", "price.unit", "price.yours", "price.local", "price.step", "condition", "gone", "href"]) expect(read(f), `${f} leaves out ${word}`).toMatch(new RegExp(`\\b${word.replace(".", "\\.")}\\b`))
})
describe("the filters of a list", () => {
  const facets = { brands: [{ value: "Bosch", count: 3 }, { value: "Makita", count: 2 }], price: { min: 10.4, max: 89.2 }, inStock: 4, sale: 0,
    specifications: [{ key: "Colour", name: "Colour", values: [{ value: "Red", count: 3 }, { value: "Blue", count: 2 }] }, { key: "ISBN", name: "ISBN", values: Array.from({ length: 6 }, (_, i) => ({ value: String(i), count: 1 })) }] }
  const of = (raw: Record<string, string | string[]>, scope = {}, more = {}) => groupsOf({ t: text("en"), lang: "en" }, "ghs", readQuery(raw), { ...facets, ...more }, scope)
  it("come with everything a form needs, and send what readQuery understands", () => {
    const groups = of({ brand: "Gone", "s.Colour": "Red", min: "20" }, { categoryIds: ["c"] })
    expect(groups.map((g) => [g.kind, g.name, g.on])).toEqual([["range", "Price (GHS)", true], ["choices", "Brand", true], ["choices", "Colour", true], ["switches", "Availability", false]])
    expect(groups[0]).toMatchObject({ fields: ["min", "max"], least: 10, most: 90, from: 20, to: undefined, step: 1, shown: ["10", "90"] })
    // One in use that nothing has any more can still be taken off.
    expect(groups[1]).toMatchObject({ field: "brand", values: [{ value: "Bosch", on: false }, { value: "Makita", on: false }, { value: "Gone", count: 0, on: true }] })
    const sent: Record<string, string | string[]> = {}
    for (const g of groups) {
      if (g.kind === "choices") sent[g.field] = g.values.map((v) => v.value)
      else if (g.kind === "range") { sent[g.fields[0]] = "1"; sent[g.fields[1]] = "2" } else for (const x of g.lines) sent[x.field] = x.value
    }
    expect(Object.fromEntries(new URLSearchParams(writeQuery(readQuery(sent))))).toMatchObject({ brand: "Makita", "s.Colour": "Red", min: "1", max: "2", stock: "1" })
  })
  it("stay apart when a specification has the name of another group", () => {
    const groups = of({ "s.Brand": "Own" }, { categoryIds: ["c"] }, { specifications: [...facets.specifications, ...["Brand", "Availability"].map((name) => ({ key: name, name, values: [{ value: "Own", count: 2 }, { value: "Other", count: 2 }] }))] })
    expect(groups.map((g) => g.key)).toEqual(["price", "brand", "s.Colour", "s.Brand", "s.Availability", "availability"])
    expect(groups.map((g) => g.on)).toEqual([false, false, false, true, false, false])
    expect(groups.filter((g) => g.kind === "choices" && g.colours).map((g) => g.name)).toEqual(["Colour"])
  })
  it("leave out what is a text to read, unless it is in use", () => {
    const specifications = [["Long", "x".repeat(81)], ["Lines", "a\nb"], ["Fine", "x".repeat(80)]].map(([name, value]) => ({ key: name!, name: name!, values: [{ value: value!, count: 1 }, { value: "Other", count: 1 }] }))
    const names = (raw = {}) => of(raw, { categoryIds: ["c"] }, { specifications }).filter((g) => g.key.startsWith("s.")).map((g) => g.name)
    expect(names()).toEqual(["Fine"]); expect(names({ "s.Lines": "Other" })).toEqual(["Lines", "Fine"])
  })
  it("offer specifications only among products of one kind, and a sale only when there is one", () => {
    expect(of({}).map((g) => g.name)).toEqual(["Price (GHS)", "Brand", "Availability"])
    expect(of({}, {}, { sale: 2 }).at(-1)).toMatchObject({ lines: [{ field: "stock" }, { field: "sale", count: 2 }] })
  })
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
