"use client"
import { type CSSProperties, useEffect, useRef, useState } from "react"
import { Icon } from "./icons"

/** Two arrows for a row that scrolls sideways. They stand right after the row, and are only there while something is out of sight. */
export function Arrows({ words }: { words: { prev: string; next: string } }) {
  const me = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState({ back: false, on: false, tall: 0 })
  useEffect(() => {
    const row = me.current?.previousElementSibling
    if (!row) return
    const look = () => { const left = Math.abs(row.scrollLeft), more = row.scrollWidth - row.clientWidth
      setAt((was) => { const now = { back: left > 2, on: left < more - 2, tall: row.clientHeight }; return was.back === now.back && was.on === now.on && was.tall === now.tall ? was : now }) }
    const size = new ResizeObserver(look)
    size.observe(row); row.addEventListener("scroll", look, { passive: true })
    return () => { size.disconnect(); row.removeEventListener("scroll", look) }
  }, [])
  const go = (by: number) => { const row = me.current?.previousElementSibling; row?.scrollBy({ left: by * row.clientWidth * 0.9, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) }
  return <div className="arrows" ref={me} style={{ "--tall": `${at.tall}px` } as CSSProperties} hidden={!at.back && !at.on}>
    <button type="button" className="quiet back" aria-label={words.prev} disabled={!at.back} onClick={() => go(-1)}><Icon name="next" /></button>
    <button type="button" className="quiet on" aria-label={words.next} disabled={!at.on} onClick={() => go(1)}><Icon name="next" /></button>
  </div>
}
