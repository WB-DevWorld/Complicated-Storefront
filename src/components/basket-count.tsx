"use client"
import { useEffect, useState } from "react"

let asked: Promise<number> | undefined
const ask = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((x) => Number(x?.count) || 0, () => 0)

/** Asked for once the page stands, so the page itself is the same for everyone. Two buttons share one question. */
export function BasketCount({ url, words, zero }: { url: string; words: string; /** Show a nought too. */ zero?: boolean }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    void (asked ??= ask(url)).then(setCount)
    // Coming back with the browser's button may bring an older page.
    const again = (e: PageTransitionEvent) => { if (e.persisted) void ask(url).then(setCount) }
    // Something was put in without leaving the page.
    const told = (e: Event) => { const n = (e as CustomEvent<number>).detail; asked = Promise.resolve(n); setCount(n) }
    addEventListener("pageshow", again); addEventListener("basket", told)
    return () => { removeEventListener("pageshow", again); removeEventListener("basket", told) }
  }, [url])
  return count > 0 || zero ? <span className="badge"><span aria-hidden>{count > 99 ? "99+" : count}</span><span className="unseen">{count} {words}</span></span> : null
}
