"use client"
import { useRef, useState, type ReactNode } from "react"
import { Icon } from "../icons"

/** Pictures side by side in one frame, with their names under them. It never moves by itself, and swipes without scripts. */
export function Slides({ label, names, arrows, children }: { label: string; names: string[]; /** Arrows at both sides, in place of the names. */ arrows?: { prev: string; next: string }; children: ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (i: number) => row.current?.scrollTo({ left: ((i + names.length) % names.length) * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  return <div className="reel">
    <div className="frames" ref={row} role="group" aria-label={label} tabIndex={0} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{children}</div>
    {arrows ? <><button type="button" className="turner back" aria-label={arrows.prev} onClick={() => go(at - 1)}><Icon name="next" /></button><button type="button" className="turner" aria-label={arrows.next} onClick={() => go(at + 1)}><Icon name="next" /></button></>
      : <div className="names">{names.map((name, i) => <button key={i} type="button" aria-current={i === at || undefined} onClick={() => go(i)}>{name}</button>)}</div>}
  </div>
}
