// The rows of the menu editor: every step keeps a menu that fits, and nothing else moves with it.
import { describe, expect, it } from "vitest"
import { menuItems } from "@/settings/menus"
import { faults, finished, moved, newRow, readItems, type Row, STEPS, toItems, toRows } from "../src/menu-items"
import { areasOf, draftMenus, toRecord } from "../src/record"

const rows = (...list: string[]): Row[] => list.map((x) => { const name = x.trim(); return newRow(x.length - x.trimStart().length, { label: { en: name }, to: `/${name}` }) })
const say = (all: Row[] | null) => all?.map((r) => " ".repeat(r.level) + r.label.en) ?? null
const fits = (all: Row[]) => all.every((r, i) => r.level <= 2 && r.level <= (i ? all[i - 1]!.level + 1 : 0))

describe("moving", () => {
  const menu = () => rows("a", " b", "  c", " d", "e", "f")
  it("takes along what is under a link", () => {
    expect(say(STEPS.down(menu(), 0))).toEqual(["e", "a", " b", "  c", " d", "f"])
    expect(say(STEPS.up(menu(), 4))).toEqual(["e", "a", " b", "  c", " d", "f"])
    expect(say(STEPS.down(menu(), 1))).toEqual(["a", " d", " b", "  c", "e", "f"])
  })
  it("goes under the one before, and out again after it", () => {
    expect(say(STEPS.in(menu(), 5))).toEqual(["a", " b", "  c", " d", "e", " f"])
    expect(say(STEPS.in(menu(), 3))).toEqual(["a", " b", "  c", "  d", "e", "f"])
    expect(say(STEPS.out(menu(), 1))).toEqual(["a", " d", "b", " c", "e", "f"])
  })
  it("has no step where nothing fits", () => {
    expect([STEPS.up(menu(), 0), STEPS.up(menu(), 1), STEPS.down(menu(), 5), STEPS.down(menu(), 3), STEPS.in(menu(), 0), STEPS.in(menu(), 1), STEPS.out(menu(), 0)]).toEqual(Array(7).fill(null))
    // Its own links would stand on a fourth level.
    expect(STEPS.in(rows("a", " b", " c", "  d"), 2)).toBeNull()
  })
  it("never makes a fourth level or an orphan, wherever a link is dropped", () => {
    const all = rows("a", " b", "  c", "  d", " e", "f", " g", "h")
    let tried = 0
    for (let at = 0; at < all.length; at++) for (let to = -1; to <= all.length; to++) for (let level = 0; level < 5; level++) {
      const next = moved(all, at, to, level)
      if (!next) continue
      tried++; expect(fits(next), `${at} ${to} ${level}`).toBe(true); expect(next.map((r) => r.key).sort()).toEqual(all.map((r) => r.key).sort())
      // Nobody else changed their parent.
      const above = (list: Row[], key: string) => { const i = list.findIndex((r) => r.key === key); for (let j = i - 1; j >= 0; j--) if (list[j]!.level < list[i]!.level) return list[j]!.key; return null }
      for (const r of all) if (r.key !== all[at]!.key) expect(above(next, r.key)).toBe(above(all, r.key))
    }
    expect(tried).toBeGreaterThan(100)
  })
  it("reads as a list and back without a change", () => { const items = toItems(menu()); expect(toItems(toRows(items))).toEqual(items); expect(items[0]!.items![0]!.items![0]!.label.en).toBe("c") })
})

describe("what is kept", () => {
  it("keeps a link that is only begun, and nothing a menu doesn't know", () => { expect(readItems([{ label: { en: " Tools ", de: "x" }, to: "", fill: true, evil: 1, items: [] }, { label: {} }])).toEqual([{ label: { en: "Tools" } }, { label: {} }]) })
  it("refuses what is no menu, too deep, too long or too much", () => {
    const deep = (n: number): object => ({ label: { en: "x" }, ...(n && { items: [deep(n - 1)] }) })
    for (const bad of ["x", { a: 1 }, [1], [deep(3)], [{ label: { en: "x".repeat(61) } }], [{ label: {}, to: `/${"x".repeat(500)}` }], Array(41).fill({ label: {} }), Array(4).fill({ label: {}, items: Array(40).fill({ label: {} }) })]) expect(typeof readItems(bad), JSON.stringify(bad).slice(0, 60)).toBe("string")
    expect(typeof readItems([deep(2)])).toBe("object")
  })
  it("says of each link what it misses, and finds nothing wrong with what the shop takes", () => {
    expect(faults([])).toEqual(["The menu has no links yet"])
    expect(faults([{ label: { en: "Tools" } }, { label: {}, to: "/x" }, { label: { en: "Bad" }, to: "javascript:alert(1)" }]).map((x) => x.split(" ").slice(0, 3).join(" "))).toEqual(["“Tools” goes nowhere", "Link 2 has", "“Bad” goes to"])
    const good = toItems(rows("a", " b", "  c")); expect(faults(good)).toEqual([]); expect(menuItems.safeParse(good).success).toBe(true)
  })
  it("shows a draft without its unfinished links", () => {
    const there = (to: string) => to !== "/pages/gone"
    expect(finished([{ label: { en: "A" }, to: "/pages/gone" }, { label: { en: "B" }, to: "/pages/gone", items: [{ label: { en: "C" }, to: "/c" }, { label: {} }] }], there)).toEqual([{ label: { en: "B" }, items: [{ label: { en: "C" }, to: "/c" }] }])
  })
})

describe("in the shop's record", () => {
  const shop = { key: "s", name: "S", look: {}, content: {}, search: {}, address: {}, selling: {}, connection: {} }, items = [{ label: { en: "A" }, to: "/a" }]
  const menu = (id: number, has: object = {}) => ({ id, place: "header", screens: "all", items, updatedAt: `2026-01-0${id}`, ...has })
  it("says nothing about menus for a shop without them", () => { expect(toRecord(shop, [], []).content).not.toHaveProperty("menus") })
  it("puts the columns at the bottom in their order", () => {
    const { content } = toRecord(shop, [], [], undefined, {}, [], [menu(1, { place: "footer", order: 2, title: { en: "Second" } }), menu(2, { place: "footer", order: 1, title: { en: "First" } })])
    expect(content.menus.map((m: any) => m.title.en)).toEqual(["First", "Second"])
  })
  it("lets the newest draft of a place win, for a look at it", () => {
    expect(draftMenus([menu(1), menu(3), menu(2), menu(4, { screens: "phone" }), menu(5, { items: [{ label: {} }] })], () => true).map((m) => m.id)).toEqual([4, 3])
    expect(draftMenus([1, 2, 3, 4, 5, 6].map((id) => menu(id, { place: "footer" })), () => true)).toHaveLength(4)
  })
  it("counts words that mean the same as the shop's own, so nobody who may only publish search words puts them out", () => {
    const a = areasOf({ content: {} }), b = areasOf({ content: {}, search: { synonyms: [["spanner", "wrench"]] } })
    expect(Object.keys(a).filter((k) => a[k as "shop"] !== b[k as "shop"])).toEqual(["shop"])
  })
  it("counts menus as menus, not as the shop's look", () => {
    const a = areasOf({ content: {} }), b = areasOf({ content: { menus: [menu(1)] } })
    expect(Object.keys(a).filter((k) => a[k as "shop"] !== b[k as "shop"])).toEqual(["menus"])
  })
})
