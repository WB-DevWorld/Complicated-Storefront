"use client"
import type { ReactNode } from "react"
/** Opens without scripts (popovertarget). The script only closes it once a link inside is followed. */
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  return <nav id="menu" className="menu" popover="auto" aria-label={label} onClick={(e) => { if ((e.target as Element).closest("a:not([role=tab])")) e.currentTarget.hidePopover() }}>{children}</nav>
}
