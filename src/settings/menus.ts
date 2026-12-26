import { z } from "zod"
import { TARGET } from "./target"

/**
 * A shop's own menus. Each stands in one place of the shop, for every screen or only for computers or phones.
 * A place without a menu looks as the design draws it by itself, so a shop that made none is unchanged.
 */
export const MENU_PLACES = { header: "Header", side: "Menu that opens", top: "Line above the header", beside: "Beside pages and articles", footer: "Bottom of every page" } as const
export const MENU_SCREENS = { all: "Computers and phones", computer: "Computers only", phone: "Phones only" } as const
export type MenuPlace = keyof typeof MENU_PLACES
export type MenuScreen = keyof typeof MENU_SCREENS
/** Levels: a link, what opens under it, and one more. */
export const MENU_LEVELS = 3, MENU_WIDTH = 40, MENU_LINKS = 150, MENU_LETTERS = 60, MARK_LETTERS = 12, FOOTER_MENUS = 4

export type MenuItem = {
  label: Partial<Record<"en" | "fr", string>>
  /** A word or two on a coloured ground after it, such as New or Sale. */
  mark?: Partial<Record<"en" | "fr", string>>
  /** Left out: only a heading for what is under it. */
  to?: string
  /** The categories below this one follow by themselves, as Medusa has them. For /categories itself: all of them. */
  fill?: boolean
  items?: MenuItem[]
}
/** Where `fill` means something. */
export const canFill = (to: string | undefined) => /^\/categories(\/[^/?#]+)?$/.test(to ?? "")

const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
const level = (below: number): z.ZodType<MenuItem> => z.object({
  label: words(MENU_LETTERS).refine((l) => Object.values(l).some(Boolean), "Write the words of this link"),
  mark: words(MARK_LETTERS).optional(),
  to: z.string().max(500).regex(TARGET, "an address in the shop that starts with /, or one that starts with https://").optional(),
  fill: z.boolean().optional(),
  items: below ? z.array(level(below - 1)).max(MENU_WIDTH).optional() : z.undefined(`A menu has at most ${MENU_LEVELS} levels`).optional(),
}).refine((i) => i.to || i.items?.length, "A link needs a place to go to, or links under it").refine((i) => !i.fill || canFill(i.to), "Only categories can follow by themselves")
/** Every link of a menu, with those under it. */
export const flat = (items: MenuItem[]): MenuItem[] => items.flatMap((i) => [i, ...flat(i.items ?? [])])
export const menuItems = z.array(level(MENU_LEVELS - 1)).min(1, "A menu needs at least one link").max(MENU_WIDTH).refine((all) => flat(all).length <= MENU_LINKS, `At most ${MENU_LINKS} links in one menu`)

const menu = z.object({ place: z.enum(Object.keys(MENU_PLACES) as MenuPlace[]), on: z.enum(Object.keys(MENU_SCREENS) as MenuScreen[]).default("all"), /** Shown above it, at the bottom of a page and beside one. */ title: words(MENU_LETTERS).default({}), items: menuItems })
export type ShopMenu = z.output<typeof menu>
export const menuSettings = z.array(menu).max(20).default([]).superRefine((all, ctx) => {
  const seen = new Set<string>()
  for (const { place, on } of all) {
    if (place !== "footer" && seen.has(place + on)) ctx.addIssue({ code: "custom", message: `Two menus are for the same place: ${MENU_PLACES[place]}, ${MENU_SCREENS[on].toLowerCase()}. Unpublish one of them first` })
    seen.add(place + on)
  }
  if (["computer", "phone"].some((on) => all.filter((m) => m.place === "footer" && (m.on === "all" || m.on === on)).length > FOOTER_MENUS)) ctx.addIssue({ code: "custom", message: `The bottom of a page has room for ${FOOTER_MENUS} menus. Unpublish one of them first` })
})
/** Where all the links of all the menus go. */
export const menuTargets = (all: ShopMenu[]) => all.flatMap((m) => flat(m.items)).map((i) => i.to)
