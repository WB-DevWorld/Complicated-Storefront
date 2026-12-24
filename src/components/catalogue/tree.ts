export type Category = { id: string; name: string; handle: string; description?: string | null; parent_category_id: string | null; rank?: number | null; metadata?: Record<string, unknown> | null }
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
/** A category and everything under it, because products hang on the lowest one. */
export const idsUnder = (b: Branch): string[] => [b.id, ...b.children.flatMap(idsUnder)]
