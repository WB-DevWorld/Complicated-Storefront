"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { type ReactNode, useEffect, useRef, useSyncExternalStore } from "react"
import { useRemembered } from "../catalogue/memory"
import { Pending } from "../pending"

const never = () => () => {}

/** Links to the first categories. The one people are in is marked once the page stands, so the server's page is the same for all. */
export function Kinds({ links }: { links: { name: string; href: string }[] }) {
  // Draws again after each step to another page. The address itself is read from the browser, where it is the public one.
  usePathname()
  const here = useSyncExternalStore(never, () => location.pathname, () => "")
  return links.map((l) => <Link key={l.href} href={l.href} prefetch={false} aria-current={here === l.href ? "page" : undefined}>{l.name}<Pending /></Link>)
}

/** How many products this browser has saved. */
export function SavedCount({ shop }: { shop: string }) {
  const many = useRemembered(shop, "saved")?.length ?? 0
  return many > 0 && <span className="badge">{many}</span>
}

/** The search panel. It opens without scripts, and closes once a chosen product or category has come. */
export function Find({ children }: { children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null), here = usePathname(), was = useRef(here)
  // Only after a step to another page: people can open the panel before the scripts arrive, and it must stay open then.
  useEffect(() => { if (was.current !== here && panel.current?.matches(":popover-open")) panel.current.hidePopover(); was.current = here }, [here])
  return <div id="find" className="find" popover="auto" ref={panel}>{children}</div>
}
