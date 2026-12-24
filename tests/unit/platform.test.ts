import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { languagesFor, openCountries } from "@/lib/countries"
import { resolve } from "@/lib/resolve"

const read = (name: string) => JSON.parse(readFileSync(name, "utf8"))
const shops = parseStorefronts(read("config/test.json"))
const north = shops[0]!
const at = (path: string, host = "north-host.localhost:3100") => resolve(shops, host, path)
const page = (path: string, host?: string) => { const r = at(path, host); return r.kind === "page" ? `${r.storefront.id} ${r.path}` : r.kind }

describe("shop records", () => {
  it("accepts every record in config", () => { for (const f of readdirSync("config")) expect(() => parseStorefronts(read(join("config", f)))).not.toThrow() })
  it("refuses two shops at one address", () => expect(() => parseStorefronts([north, { ...north, id: "other" }])).toThrow(/share the same address/))
  it("refuses a public address with a path in it", () => expect(() => parseStorefronts([{ ...north, publicOrigin: "https://a.test/shop" }])).toThrow())
  it("refuses payment in an excluded country", () => expect(() => parseStorefronts([{ ...north, checkoutCountries: ["aq"] }])).toThrow(/excluded/))
  it("keeps every shop's name, id and address out of the code", () => {
    const words = readdirSync("config").flatMap((f) => parseStorefronts(read(join("config", f)))).flatMap((s) => [s.name, new URL(s.publicOrigin).hostname, ...s.hosts])
    // "cetech_…" are the names of fields the Bridge sends for every shop.
    const code = (f: string) => readFileSync(f, "utf8").toLowerCase().replaceAll("cetech_", "")
    const files = ["next.config.ts", ...readdirSync("src", { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))]
    for (const f of files) for (const w of words) expect(code(f).includes(w.toLowerCase()), `${w} in ${f}`).toBe(false)
  })
})

describe("addresses", () => {
  it("shows the country chooser, and no shop, without a country", () => expect(page("/shop")).toBe("north /s/north/choose"))
  it("finds a page by country and language", () => expect(page("/shop/gh/en/products/x")).toBe("north /s/north/gh/en/products/x"))
  it("gives a country its main language", () => {
    expect(at("/shop/gh")).toMatchObject({ kind: "redirect", to: "http://company.localhost:4000/shop/gh/en", permanent: false })
    expect(at("/shop/tg")).toMatchObject({ to: "http://company.localhost:4000/shop/tg/fr" })
  })
  it("keeps the account, media and other shop-wide addresses apart from countries", () => {
    expect(page("/shop/account/callback")).toBe("north /s/north/account/callback")
    expect(page("/shop/sw.js")).toBe("north /s/north/worker")
    expect(resolve([{ ...north, redirects: { "/gh/en/old": "/gh/en/new" } }], "north-host.localhost:3100", "/shop/gh/en/old")).toMatchObject({ to: "http://company.localhost:4000/shop/gh/en/new", permanent: true })
  })
  it("corrects capitals for good", () => expect(at("/shop/GH/EN/basket")).toMatchObject({ kind: "redirect", to: "http://company.localhost:4000/shop/gh/en/basket", permanent: true }))
  it.each(["/", "/shopping/gh/en", "/shop/en", "/shop/zz/en", "/shop/aq/en", "/shop/gh/fr", "/s/north/gh/en", "/shop/s/north/gh/en"])("has nothing at %s", (p) => expect(at(p).kind).toBe("none"))
  it("keeps shops apart by host", () => {
    expect(page("/tg/fr", "south.localhost:3100")).toBe("south /s/south/tg/fr")
    expect(at("/shop/gh/en", "south.localhost:3100").kind).toBe("none")
    expect(at("/shop/gh/en", "unknown.test").kind).toBe("none")
  })
  it("prefers the longer path on a shared host", () => {
    const deep = parseStorefronts([{ ...north, publicPath: "" }, { ...north, id: "deep", publicPath: "/shop" }])
    expect(resolve(deep, "north-host.localhost:3100", "/shop/gh/en")).toMatchObject({ storefront: { id: "deep" } })
  })
})

describe("countries", () => {
  it("opens every country except the excluded", () => {
    const list = openCountries(north, "en")
    expect(list.length).toBeGreaterThan(190)
    expect(list.some((c) => c.code === "aq")).toBe(false)
  })
  it("puts the spoken language first and always keeps the shop's own", () => {
    expect(languagesFor(north, "tg")).toEqual(["fr", "en"])
    expect(languagesFor(north, "jp")).toEqual(["en"])
    expect(languagesFor({ ...north, countryLanguages: { gh: ["en", "fr"] } }, "gh")).toEqual(["en", "fr"])
  })
})
