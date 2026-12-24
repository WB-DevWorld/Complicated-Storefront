"use client"
import { useRef, useState, type ReactNode } from "react"
import { Icon } from "../icons"

/** Pictures side by side in one frame, with their names under them. It never moves by itself, and swipes without scripts. `turn` adds arrows, and is what they are called: back, then on. */
export function Slides({ label, names, turn, children }: { label: string; names: string[]; turn?: [string, string]; children: ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const go = (i: number) => row.current?.scrollTo({ left: i * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  return <div className="reel">
    <div className="frames" ref={row} role="group" aria-label={label} tabIndex={0} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{children}</div>
    <div className="names">{names.map((name, i) => <button key={i} type="button" aria-current={i === at || undefined} onClick={() => go(i)}>{name}</button>)}</div>
    {turn?.map((name, i) => <button key={name} type="button" className={i ? "turn on" : "turn"} aria-label={name} onClick={() => go((at + (i ? 1 : names.length - 1)) % names.length)}><Icon name="next" /></button>)}
  </div>
}
