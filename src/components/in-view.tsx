"use client"
import { useEffect, useRef } from "react"

/** On a phone the account's menu is one row that can be pushed sideways. This brings the entry of the page itself into sight. */
export function InView() {
  const mark = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const row = mark.current?.parentElement?.querySelector("ul"), now = row?.querySelector<HTMLElement>("[aria-current]")
    if (row && now) row.scrollLeft = now.offsetLeft - row.offsetLeft - (row.clientWidth - now.offsetWidth) / 2
  }, [])
  return <span ref={mark} hidden />
}
