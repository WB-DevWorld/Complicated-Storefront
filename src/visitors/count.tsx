"use client"
import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"

type Asks = { globalPrivacyControl?: boolean }
const asksNotTo = () => navigator.doNotTrack === "1" || (navigator as Asks).globalPrivacyControl === true

/** Tells the shop's own server that a page was looked at. No cookie, nothing kept on the device, no other website. */
export function CountViews({ base }: { base: string }) {
  const pathname = usePathname()
  const counted = useRef<string | null>(null)
  useEffect(() => {
    if (counted.current === pathname || asksNotTo()) return
    const send = () => {
      if (counted.current === pathname) return
      const first = counted.current === null
      counted.current = pathname
      // Where somebody came from belongs to the first page of the visit only.
      const view = { path: pathname, ...(first ? { query: location.search.slice(0, 2000), from: document.referrer.slice(0, 2000) } : {}), screen: `${screen.width}x${screen.height}`, language: navigator.language }
      navigator.sendBeacon?.(`${base}/visits`, JSON.stringify(view))
    }
    // A page the browser prepared ahead counts when somebody sees it.
    if (document.visibilityState === "visible") { send(); return }
    const shown = () => { if (document.visibilityState === "visible") send() }
    document.addEventListener("visibilitychange", shown)
    return () => document.removeEventListener("visibilitychange", shown)
  }, [base, pathname])
  return null
}
