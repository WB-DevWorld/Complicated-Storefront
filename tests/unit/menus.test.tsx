// The menus staff arrange: what may be saved, and what every design is told to draw.
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { tree } from "@/components/catalogue/tree"
import { calledAtThumb, navOf, WayBar } from "@/components/ways"
import { place } from "@/lib/page"
import { contentSettings } from "@/settings/content"
import { menuItems, type ShopMenu } from "@/settings/menus"
import { parseStorefronts } from "@/lib/config"

const link = (en: string, to?: string, items?: object[]) => ({ label: { en }, ...(to && { to }), ...(items && { items }) })
const base = parseStorefronts(JSON.parse(readFileSync("config/test.json", "utf8")))[0]!
const categories = tree([["c_1", "Paint", "paint", null], ["c_2", "Wood paint", "wood-paint", "c_1"], ["c_3", "Outdoor", "outdoor", "c_2"], ["c_4", "Pumps", "pumps", null]].map(([id, name, handle, up], rank) => ({ id: id!, name: name!, handle: handle!, parent_category_id: up ?? null, rank })) as never)
const nav = (menus: object[], lang: "en" | "fr" = "en") => navOf(place({ ...base, languages: ["en", "fr"], defaultLanguage: "en", content: { ...base.content, menus: contentSettings.parse({ menus }).menus as ShopMenu[] } }, "gh", lang), categories)
const names = (ways: { name: string; children: { name: string }[] }[]) => ways.map((w) => [w.name, ...w.children.map((c) => c.name)].join(">"))

describe("what may be saved", () => {
  const says = (menus: object[]) => contentSettings.safeParse({ menus }).error?.issues.map((i) => i.message).join() ?? "fine"
  it("takes three levels and no fourth", () => {
    expect(menuItems.safeParse([link("a", "/x", [link("b", "/x", [link("c", "/x")])])]).success).toBe(true)
    expect(menuItems.safeParse([link("a", "/x", [link("b", "/x", [link("c", "/x", [link("d", "/x")])])])]).success).toBe(false)
  })
  it.each([["javascript:alert(1)"], ["http://a.test"], ["//evil.test"], ["/\\evil.test"], [" https://a.test"]])("refuses the address %s", (to) => { expect(menuItems.safeParse([link("a", to)]).success).toBe(false) })
  it("refuses a link that goes nowhere, one without words, and an empty menu", () => {
    for (const items of [[link("a")], [{ label: {}, to: "/x" }], [{ label: { en: "  " }, to: "/x" }], []]) expect(menuItems.safeParse(items).success, JSON.stringify(items)).toBe(false)
    expect(menuItems.safeParse([link("Only a heading", undefined, [link("b", "/x")])]).success).toBe(true)
  })
  it("lets only categories follow by themselves", () => {
    expect(menuItems.safeParse([{ ...link("a", "/categories/paint"), fill: true }]).success).toBe(true)
    expect(menuItems.safeParse([{ ...link("a", "/products"), fill: true }]).success).toBe(false)
  })
  it("takes one menu for a place and screen, and four at the bottom", () => {
    const header = { place: "header", items: [link("a", "/x")] }, footer = { place: "footer", items: [link("a", "/x")] }
    expect(says([header, header])).toContain("Two menus are for the same place")
    expect(says([header, { ...header, on: "phone" }])).toBe("fine")
    expect(says([footer, footer, footer, footer])).toBe("fine")
    expect(says([footer, footer, footer, { ...footer, on: "phone" }, { ...footer, on: "phone" }])).toContain("room for 4")
  })
  it("refuses a link to a page the shop doesn't have", () => { expect(says([{ place: "header", items: [link("a", undefined, [link("b", "/pages/none")])] }])).toContain("A link goes to the page none") })
})

describe("what a design draws", () => {
  it("is the shop's categories when staff arranged nothing", () => {
    const { bar, side, foot, opens } = nav([])
    expect([bar, foot, opens]).toEqual([null, null, true])
    expect(side.map((s) => [s.on, s.own, s.links, names(s.ways)])).toEqual([[undefined, false, true, ["Paint>Wood paint", "Pumps"]]])
  })
  it("fills a link to a category with the categories below it, three levels deep at most", () => {
    const { bar } = nav([{ place: "header", items: [{ ...link("Shop", "/categories"), fill: true }, { ...link("Paint", "/categories/paint"), fill: true }] }])
    expect(names(bar!)).toEqual(["Shop>Paint>Pumps", "Paint>Wood paint"])
    expect(bar![0]!.children[0]!.children[0]!.children).toEqual([])
  })
  it("puts the header's links in the menu that opens, once each", () => {
    const { side } = nav([{ place: "header", items: [link("All paint", "/categories/paint"), link("Help", "/articles")] }])
    expect(names(side[0]!.ways)).toEqual(["All paint", "Pumps", "Help"])
  })
  it("prefers the menu made for one kind of screen", () => {
    const { side, bar } = nav([{ place: "header", items: [link("Both", "/x")] }, { place: "side", on: "phone", items: [link("Phone", "/x")] }])
    expect(names(bar!)).toEqual(["Both"])
    expect(side.map((s) => [s.on, s.own, names(s.ways)])).toEqual([["computer", false, ["Paint>Wood paint", "Pumps", "Both"]], ["phone", true, ["Phone"]]])
  })
  it("uses the shop's first language where a word isn't translated, and says so to the browser", () => {
    const { bar } = nav([{ place: "header", items: [{ label: { en: "Tools", fr: "Outils" }, to: "/x" }, link("Paint", "/y")] }], "fr")
    expect(bar!.map((b) => [b.name, b.lang])).toEqual([["Outils", undefined], ["Paint", "en"]])
  })
  it("keeps a link inside the shop, and marks one that leaves it", () => {
    const { bar } = nav([{ place: "header", items: [link("In", "/x"), link("Out", "https://a.test/y"), link("Head", undefined, [link("Under", "/z")])] }])
    const shop = place(base, "gh", "en"), html = renderToStaticMarkup(<WayBar w={shop} ways={bar!} />)
    expect(html).toContain(`href="${shop.path}/x"`); expect(html).toContain('href="https://a.test/y" rel="noopener"')
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*>Head/)
  })
  it("follows a page to its new name, and leaves out what customers can't read now", () => {
    const body = { en: [{ kind: "paragraph", text: [{ text: "Words" }] }] }, page = (name: string, has: object = {}) => ({ name, title: { en: name }, body, ...has })
    const content = { ...base.content, ...contentSettings.parse({
      pages: [page("returns", { former: ["old-returns"] }), page("sale", { until: "2020-01-01T00:00:00Z" })], topics: [{ name: "empty", title: { en: "Empty" } }],
      menus: [{ place: "header", items: [link("Returns", "/pages/old-returns"), link("Sale", "/pages/sale"), link("Topic", "/articles/topics/empty"), link("Sale", "/pages/sale", [link("Under", "/x")])] }],
    }) }, shop = place({ ...base, content } as typeof base, "gh", "en")
    expect(navOf(shop, categories).bar!.map((b) => [b.name, b.href, names(b.children as never)])).toEqual([["Returns", `${shop.path}/pages/returns`, []], ["Sale", undefined, ["Under"]]])
  })
  it("puts a word such as New after a link, in the customer's language or the shop's", () => {
    const content = { ...base.content, ...contentSettings.parse({ menus: [{ place: "header", items: [{ ...link("Paint", "/x"), mark: { en: "New" } }, link("Tools", "/y")] }] }) }
    expect(navOf(place({ ...base, content } as typeof base, "gh", "fr"), categories).bar!.map((b) => b.mark)).toEqual(["New", undefined])
    expect(() => contentSettings.parse({ menus: [{ place: "header", items: [{ ...link("Paint", "/x"), mark: { en: "Thirteen word" } }] }] })).toThrow()
  })
  it("calls what opens a menu, not categories, where it holds only links of staff", () => {
    const header = { place: "header", items: [link("a", "/x")] }, side = { place: "side", on: "phone", items: [link("b", "/x")] }
    const without = (menus: object[]) => navOf(place({ ...base, content: { ...base.content, menus: contentSettings.parse({ menus }).menus as ShopMenu[] } }, "gh", "en"), [])
    expect([nav([]), without([]), nav([header])].map((n) => n.called("Categories"))).toEqual(["Categories", "Categories", "Categories"])
    expect([without([header]), nav([side])].map((n) => n.called("Categories"))).toEqual(["Menu", "Menu"])
    // The button that only a computer shows opens the categories there still.
    expect(nav([side]).called("Categories", "computer")).toBe("Categories")
    const thumb = (menus: object[]) => calledAtThumb(place({ ...base, content: { ...base.content, menus: contentSettings.parse({ menus }).menus as ShopMenu[] } }, "gh", "en"), "Categories")
    expect([thumb([]), thumb([{ ...header, on: "computer" }]), thumb([header]), thumb([side])]).toEqual(["Categories", "Categories", "Menu", "Menu"])
  })
  it("is as without a menu when all its links have ended", () => {
    const content = { ...base.content, ...contentSettings.parse({ menus: [{ place: "header", items: [link("Sale", "/pages/sale")] }, { place: "footer", title: { en: "Sales" }, items: [link("Sale", "/pages/sale")] }],
      pages: [{ name: "sale", title: { en: "Sale" }, body: { en: [{ kind: "paragraph", text: [{ text: "Words" }] }] }, until: "2020-01-01T00:00:00Z" }] }) }
    const { bar, foot } = navOf(place({ ...base, content } as typeof base, "gh", "en"), categories)
    expect({ bar, foot }).toEqual({ bar: null, foot: null })
  })
  it("draws the bottom of the page from up to four menus", () => {
    const { foot } = nav([{ place: "footer", title: { en: "Help" }, items: [link("a", "/x")] }, { place: "footer", on: "phone", items: [link("b", "/x")] }])
    expect(foot!.map((f) => [f.title, f.on, names(f.ways)])).toEqual([["Help", undefined, ["a"]], [undefined, "phone", ["b"]]])
  })
})
