"use client"
import { useNav, usePreferences } from "@payloadcms/ui"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"

/** The way back to the first page. On a computer the menu stays open, unless the person closed it. */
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
  return <Link className={`nav__link menu-home${at === "/admin" ? " active" : ""}`} aria-current={at === "/admin" ? "page" : undefined} href="/admin">Home</Link>
}
