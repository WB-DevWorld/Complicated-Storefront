"use client"
import { useRef, useState, type ReactNode } from "react"
import { Icon } from "../icons"

/** Pictures side by side in one frame, with their names under them, and arrows for a design that gives the words for `turn`. It never moves by itself, and swipes without scripts. */
export function Slides({ label, names, turn, children }: { label: string; names: string[]; turn?: { prev: string; next: string }; children: ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (i: number) => row.current?.scrollTo({ left: ((i + names.length) % names.length) * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  return <div className="reel">
    <div className="frames" ref={row} role="group" aria-label={label} tabIndex={0} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{children}</div>
    <div className="names">{names.map((name, i) => <button key={i} type="button" aria-current={i === at || undefined} onClick={() => go(i)}>{name}</button>)}</div>
    {turn && <div className="turns"><button type="button" aria-label={turn.prev} onClick={() => go(at - 1)}><Icon name="next" /></button><button type="button" aria-label={turn.next} onClick={() => go(at + 1)}><Icon name="next" /></button></div>}
  </div>
}
