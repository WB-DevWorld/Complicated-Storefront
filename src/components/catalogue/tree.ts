import { categories } from "@/lib/catalogue"
import type { Storefront } from "@/lib/config"
import type { Category } from "@/lib/medusa"

export type Branch = Category & { children: Branch[] }

/** The category tree from Medusa's flat list. One whose parent is missing stands at the top. */
export function tree(list: Category[]): Branch[] {
  const all = new Map(list.map((c) => [c.id, { ...c, children: [] as Branch[] }]))
  const top: Branch[] = []
  for (const c of all.values()) ((c.parent_category_id && all.get(c.parent_category_id)?.children) || top).push(c)
  const order = (b: Branch[]) => { b.sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0) || x.name.localeCompare(y.name)); b.forEach((x) => order(x.children)); return b }
  return order(top)
}
/** From the top down to the category itself. Empty when there is no such category. */
export function trail(branches: Branch[], handle: string): Branch[] {
  for (const b of branches) {
    if (b.handle === handle) return [b]
    const below = trail(b.children, handle)
    if (below.length) return [b, ...below]
  }
  return []
}

/** For menus and trails. A page about something else is not worth losing when only the categories fail. */
export const menuCategories = (shop: Storefront) => categories(shop).catch((): Category[] => [])
