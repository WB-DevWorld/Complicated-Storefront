"use client"
import { useRef, useState, type ReactNode } from "react"

/** Pictures side by side in one frame, with their names under them. It never moves by itself, and swipes without scripts. */
export function Slides({ label, names, children }: { label: string; names: string[]; children: ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  return <div className="reel">
    <div className="frames" ref={row} role="group" aria-label={label} tabIndex={0} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{children}</div>
    <div className="names">{names.map((name, i) => <button key={i} type="button" aria-current={i === at || undefined}
      onClick={() => row.current?.scrollTo({ left: i * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>{name}</button>)}</div>
  </div>
}
