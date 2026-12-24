"use client"
import { useNav, usePreferences } from "@payloadcms/ui"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

/** The pages that are no list of things. On a computer the menu stays open, unless the person closed it. */
export function MenuTop() {
  const at = usePathname(), { setNavOpen } = useNav(), { getPreference } = usePreferences()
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
  return <>{Object.entries({ "/admin": "Home", "/admin/totals": "From visits to orders" }).map(([to, name]) => <Link key={to} className={`nav__link menu-home${at === to ? " active" : ""}`} aria-current={at === to ? "page" : undefined} href={to}>{name}</Link>)}</>
}
