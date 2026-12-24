"use client"
import { type ReactNode, useEffect, useState } from "react"

/** After this long a page counts as being looked at, and not as opened by mistake or loaded again. */
const FIRST = 10_000

/** Says that this page is open, once in every turn while somebody can see it, and shows how many are. */
export function Viewing({ to, product, every, now, words, icon }: { to: string; product: string; every: number; now: string | null; words: string; icon?: ReactNode }) {
  const [shown, show] = useState(now)
  useEffect(() => {
    let timer = 0
    const tell = async () => {
      timer = window.setTimeout(tell, every)
      if (document.visibilityState !== "visible") return
      try {
        const answer = await fetch(to, { method: "POST", body: new URLSearchParams({ product }) })
        if (answer.ok) show(((await answer.json()) as { now: string | null }).now)
      } catch { /* offline: the page works without it */ }
    }
    timer = window.setTimeout(tell, FIRST)
    return () => clearTimeout(timer)
  }, [to, product, every])
  return shown && <span className="viewing">{icon}{shown} {words}</span>
}
