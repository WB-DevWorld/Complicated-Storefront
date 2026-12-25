"use client"
import { useAuth, useEntityVisibility, useNav, usePreferences } from "@payloadcms/ui"
import type { CollectionSlug } from "payload"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { Glyph, type IconName } from "./icons"

/** Only which links to show: the pages themselves ask access.ts, which can't come into the browser. */
const has = (user: unknown, not: string[]) => { const u = user as { platform?: boolean | null; shops?: { role: string }[] | null } | null; return Boolean(u?.platform || u?.shops?.some((s) => !not.includes(s.role))) }

/** The pages of the dashboard's own, or the slug of a list that Payload keeps. Those say for themselves who may see them (`hidden`). */
type Entry = { name: string; icon: IconName } & ({ to: string; not?: string[] } | { list: CollectionSlug })
const GROUPS: { name?: string; items: Entry[] }[] = [
  { items: [{ name: "Home", icon: "home", to: "/admin" }] },
  { name: "Selling", items: [{ name: "Orders", icon: "orders", to: "/admin/orders", not: ["editor", "publisher"] }, { name: "Customers", icon: "customers", to: "/admin/customers", not: ["editor", "publisher"] }, { name: "Products", icon: "products", to: "/admin/shop-products", not: ["editor", "publisher"] },
    { name: "Reviews", icon: "reviews", list: "reviews" }, { name: "From visits to orders", icon: "totals", to: "/admin/totals", not: ["orders"] }] },
  { name: "Words and pictures", items: [{ name: "Pages", icon: "pages", list: "pages" }, { name: "Articles", icon: "articles", list: "articles" }, { name: "Pictures", icon: "pictures", list: "pictures" }] },
  { name: "Shops", items: [{ name: "Shops", icon: "shops", list: "shops" }, { name: "Domains", icon: "domains", list: "domains" }, { name: "Brands", icon: "brands", list: "brands" }, { name: "People and shops", icon: "people", to: "/admin/people", not: ["orders", "editor", "publisher"] }, { name: "Who did what", icon: "history", list: "history" }] },
  { name: "Platform", items: [{ name: "Staff", icon: "staff", list: "staff" }, { name: "Keys", icon: "keys", list: "keys" }] },
]

/** The whole menu. Payload's own is empty (`group: false`), because it can't mix lists with pages. On a computer it stays open, unless the person closed it. */
export function MenuTop() {
  const at = usePathname(), { user } = useAuth(), { setNavOpen } = useNav(), { getPreference } = usePreferences()
  useEffect(() => {
    let stop = false
    // Payload closes the menu below 1440 pixels when it starts, so this comes after that.
    const timer = setTimeout(async () => {
      if (innerWidth <= 1024) return
      const kept = await getPreference<{ open?: boolean }>("nav").catch(() => null)
      if (!stop && kept?.open !== false) setNavOpen(true)
    }, 0)
    return () => { stop = true; clearTimeout(timer) }
  }, [getPreference, setNavOpen])
  const { isEntityVisible } = useEntityVisibility()
  const shown = GROUPS.map((g) => ({ ...g, items: g.items.flatMap((x) => ("list" in x ? (isEntityVisible({ collectionSlug: x.list }) ? [{ ...x, to: `/admin/collections/${x.list}` }] : []) : !x.not || has(user, x.not) ? [x] : [])) })).filter((g) => g.items.length)
  return <>{shown.map((g) => <div key={g.name ?? ""} className="menu" role={g.name ? "group" : undefined} aria-label={g.name}>
    {g.name && <p className="menu__name" aria-hidden="true">{g.name}</p>}
    {g.items.map(({ to, name, icon }) => { const here = at === to || (to !== "/admin" && at.startsWith(`${to}/`)); return <Link key={to} className={`nav__link${here ? " active" : ""}`} aria-current={here ? "page" : undefined} href={to}><Glyph name={icon} />{name}</Link> })}
  </div>)}</>
}
