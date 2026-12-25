"use client"
import { type ReactNode, useRef, useState } from "react"
import { Icon } from "@/components/icons"

/** The banners of the opening, one at a time. They never move by themselves, and without scripts they are a row to swipe. */
export default function Slides({ label, names, turn, children }: { label: string; names: string[]; turn: { prev: string; next: string }; children: ReactNode[] }) {
  const row = useRef<HTMLDivElement>(null), [at, setAt] = useState(0)
  const go = (i: number) => row.current?.scrollTo({ left: ((i + names.length) % names.length) * row.current.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  return <div className="reel">
    <div className="frames" ref={row} role="group" aria-label={label} tabIndex={0} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{children}</div>
    <div className="ways"><div className="names">{names.map((name, i) => <button key={i} type="button" aria-label={name} aria-current={i === at || undefined} onClick={() => go(i)} />)}</div>
    <div className="turns">{([["prev", -1], ["next", 1]] as const).map(([way, by]) => <button key={way} type="button" aria-label={turn[way]} onClick={() => go(at + by)}><Icon name="next" /></button>)}</div></div>
  </div>
}
