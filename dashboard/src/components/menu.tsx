"use client"
import { useAuth, useNav, usePreferences } from "@payloadcms/ui"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

/** Only which links to show: the pages themselves ask access.ts, which can't come into the browser. */
const has = (user: unknown, not: string[]) => { const u = user as { platform?: boolean | null; shops?: { role: string }[] | null } | null; return Boolean(u?.platform || u?.shops?.some((s) => !not.includes(s.role))) }

/** The pages that are no list of things. On a computer the menu stays open, unless the person closed it. */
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
  const all = { "/admin": "Home", ...(has(user, ["editor", "publisher"]) ? { "/admin/orders": "Orders", "/admin/customers": "Customers", "/admin/shop-products": "Products" } : {}), ...(has(user, ["orders"]) ? { "/admin/totals": "From visits to orders" } : {}), ...(has(user, ["orders", "editor", "publisher"]) ? { "/admin/people": "People and shops" } : {}) }
  return <>{Object.entries(all).map(([to, name]) => <Link key={to} className={`nav__link menu-home${at === to ? " active" : ""}`} aria-current={at === to ? "page" : undefined} href={to}>{name}</Link>)}</>
}
