"use client"
import { usePathname } from "next/navigation"
import { useSyncExternalStore } from "react"

export const REMEMBERS = "setup-way-back"
const never = () => () => {}
/** On top of a form that the set-up led to: the way back to the step. Not when the person came another way. */
export function WayBack() {
  const path = usePathname(), to = useSyncExternalStore(never, () => { try { if (path === "/admin") sessionStorage.removeItem(REMEMBERS); return sessionStorage.getItem(REMEMBERS) } catch { return null } }, () => null)
  return to?.startsWith("/admin/setup?") && /^\/admin\/(collections|people)\b/.test(path) ? <a className="way-back" href={to}>← Back to the set-up</a> : null
}
