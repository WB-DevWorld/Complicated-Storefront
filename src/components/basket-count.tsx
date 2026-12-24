"use client"
import { useEffect, useState } from "react"

let asked: Promise<number> | undefined
const ask = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((x) => Number(x?.count) || 0, () => 0)

/** Asked for once the page stands, so the page itself is the same for everyone. Two buttons share one question. */
export function BasketCount({ url, words }: { url: string; words: string }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    void (asked ??= ask(url)).then(setCount)
    // Coming back with the browser's button may bring an older page.
    const again = (e: PageTransitionEvent) => { if (e.persisted) void ask(url).then(setCount) }
    addEventListener("pageshow", again)
    return () => removeEventListener("pageshow", again)
  }, [url])
  return count > 0 ? <span className="badge"><span aria-hidden>{count > 99 ? "99+" : count}</span><span className="unseen">{count} {words}</span></span> : null
}
