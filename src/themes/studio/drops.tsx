"use client"
import { type ReactNode, useEffect, useState } from "react"

/** A list whose rows open under the mouse or the keyboard, by the stylesheet alone. This closes them with Escape, and after a click. */
export function Drops({ children }: { children: ReactNode }) {
  const [shut, setShut] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setShut(true) }
    document.addEventListener("keydown", key)
    return () => document.removeEventListener("keydown", key)
  }, [])
  return <ul className="drops" data-shut={shut || undefined} onFocus={() => setShut(false)} onPointerLeave={() => setShut(false)}
    onClick={(e) => { if ((e.target as Element).closest("a")) setShut(true) }}>{children}</ul>
}
