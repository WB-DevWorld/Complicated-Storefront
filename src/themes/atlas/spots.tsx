"use client"
import { useEffect, useState } from "react"

/** Links to the parts of a long page, in a line that stays in sight. The one being read is marked. Without scripts they are plain links. */
export default function Spots({ label, spots }: { label: string; spots: { id: string; name: string }[] }) {
  const [at, setAt] = useState(spots[0]?.id)
  const ids = spots.map((s) => s.id).join(" ")
  useEffect(() => {
    const parts = ids.split(" ").flatMap((id) => document.getElementById(id) ?? []), seen = new Set<Element>()
    // Only the band under the line counts, so there is one answer however tall the parts are.
    const watch = new IntersectionObserver((all) => {
      for (const x of all) if (x.isIntersecting) seen.add(x.target); else seen.delete(x.target)
      const now = parts.find((p) => seen.has(p))
      if (now) setAt(now.id)
      else if (parts[0] && parts[0].getBoundingClientRect().top > 0) setAt(parts[0].id)
    }, { rootMargin: "-25% 0px -65% 0px" })
    parts.forEach((p) => watch.observe(p))
    return () => watch.disconnect()
  }, [ids])
  return <nav className="spots" aria-label={label}><ul>{spots.map((s) => <li key={s.id}><a href={`#${s.id}`} aria-current={s.id === at ? "true" : undefined}>{s.name}</a></li>)}</ul></nav>
}
