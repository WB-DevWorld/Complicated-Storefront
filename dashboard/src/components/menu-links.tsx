"use client"
import { useEntityVisibility, useNav, usePreferences } from "@payloadcms/ui"
import type { CollectionSlug } from "payload"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { Glyph, type IconName } from "./icons"

export type Item = { name: string; icon: IconName; to: string; /** A list that Payload keeps, which can also hide itself. */ list?: CollectionSlug }

/** The whole menu. Payload's own is empty (`group: false`), because it can't mix lists with pages. On a computer it stays open, unless the person closed it. */
export function Menu({ groups }: { groups: { name?: string; items: Item[] }[] }) {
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
  const { isEntityVisible } = useEntityVisibility()
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((x) => !x.list || isEntityVisible({ collectionSlug: x.list })) })).filter((g) => g.items.length)
  return <>{shown.map((g) => <div key={g.name ?? ""} className="menu" role={g.name ? "group" : undefined} aria-label={g.name}>
    {g.name && <p className="menu__name" aria-hidden="true">{g.name}</p>}
    {g.items.map(({ to, name, icon }) => { const here = at === to || (to !== "/admin" && at.startsWith(`${to}/`)); return <Link key={to} className={`nav__link${here ? " active" : ""}`} aria-current={here ? "page" : undefined} href={to}><Glyph name={icon} />{name}</Link> })}
  </div>)}</>
}
