import { readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"
import { expect, it } from "vitest"
import { lower } from "@/commerce/product"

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
  "src/app/s/[storefront]/[country]/[lang]/categories/[handle]/page.tsx": 1,
  "src/components/catalogue/fold.tsx": 1,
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
it("says how much lower a price for more pieces is, and nothing when it isn't", () => {
  expect([85, 83.73, 82.88, 82.45, 90].map((now) => lower(85, now, "en"))).toEqual([undefined, "1.5%", "2.5%", "3%", undefined])
})
