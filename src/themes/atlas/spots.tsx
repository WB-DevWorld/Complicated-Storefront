"use client"
import { useEffect, useState } from "react"

/** Links to the parts of a long page, in a line that stays in sight. The one being read is marked. Without scripts they are plain links. */
export default function Spots({ label, spots }: { label: string; spots: { id: string; name: string }[] }) {
  const [at, setAt] = useState(spots[0]?.id)
  const ids = spots.map((s) => s.id).join(" ")
  useEffect(() => {
    const all = ids.split(" ").flatMap((id) => document.getElementById(id) ?? []), parts = all.filter((p) => !all.some((q) => q !== p && q.contains(p))), passed = new Set<Element>()
    // Everything above the line counts too, so a jump over the whole page, to its top or its end, changes something and is noticed.
    const watch = new IntersectionObserver((found) => {
      for (const x of found) if (x.isIntersecting) passed.add(x.target); else passed.delete(x.target)
      setAt((parts.findLast((p) => passed.has(p)) ?? parts[0])?.id)
    }, { rootMargin: "100000px 0px -65% 0px" })
    parts.forEach((p) => watch.observe(p))
    return () => watch.disconnect()
  }, [ids])
  return <nav className="spots" aria-label={label}><ul>{spots.map((s) => <li key={s.id}><a href={`#${s.id}`} aria-current={s.id === at ? "true" : undefined}>{s.name}</a></li>)}</ul></nav>
}
