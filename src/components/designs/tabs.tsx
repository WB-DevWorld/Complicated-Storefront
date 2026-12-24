"use client"
import { type KeyboardEvent, type ReactNode, useId, useState } from "react"

/** Rows that share one place. Each tab is a link to the whole list, so it still leads somewhere without scripts. */
export function Tabs({ label, tabs, children }: { label: string; tabs: { name: string; href: string }[]; children: ReactNode[] }) {
  const id = useId()
  const [at, setAt] = useState(0)
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key]
    if (to === undefined) { if (e.key === " ") { e.preventDefault(); (e.target as HTMLElement).click() } return }
    e.preventDefault()
    const next = (to + tabs.length) % tabs.length
    setAt(next); document.getElementById(`${id}t${next}`)?.focus()
  }
  return <>
    <div className="pills" role="tablist" aria-label={label} onKeyDown={keys}>{tabs.map((tab, i) => <a key={tab.href} id={`${id}t${i}`} href={tab.href} role="tab" aria-selected={i === at} aria-controls={`${id}p${i}`} tabIndex={i === at ? 0 : -1}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setAt(i) }}>{tab.name}</a>)}</div>
    {children.map((panel, i) => <div key={i} id={`${id}p${i}`} role="tabpanel" aria-labelledby={`${id}t${i}`} hidden={i !== at}>{panel}</div>)}
  </>
}
