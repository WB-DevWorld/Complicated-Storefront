"use client"
import { useEffect, useState } from "react"

/** What the header knows of the basket. `total` is written on the server, and empty for an empty basket. Left out, it isn't known yet. */
export type Held = { count: number; total?: string; /** The shop could not be asked, as without a connection: a nought would be a guess. */ lost?: boolean }
let asked: Promise<Held> | undefined
const none: Held = { count: 0 }
const ask = (url: string) => fetch(url, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((x): Held => ({ count: Number(x?.count) || 0, total: String(x?.total ?? "") }), () => ({ count: 0, lost: true }))
/** Tells the header what is in the basket now. */
export const tellBasket = (now: Held) => dispatchEvent(new CustomEvent("basket", { detail: now }))

/** Asked for once the page stands, so the page itself is the same for everyone. Everything that shows it shares one question. */
function useHeld(url: string) {
  const [held, setHeld] = useState(none)
  useEffect(() => {
    void (asked ??= ask(url)).then(setHeld)
    // Coming back with the browser's button may bring an older page.
    const again = (e: PageTransitionEvent) => { if (e.persisted) void ask(url).then(setHeld) }
    // Something was put in without leaving the page.
    const told = (e: Event) => { const now = (e as CustomEvent<Held>).detail; asked = Promise.resolve(now); setHeld(now) }
    addEventListener("pageshow", again); addEventListener("basket", told)
    return () => { removeEventListener("pageshow", again); removeEventListener("basket", told) }
  }, [url])
  return held
}

export function BasketCount({ url, words, zero }: { url: string; words: string; /** Show a nought too. */ zero?: boolean }) {
  const { count, lost } = useHeld(url)
  return count > 0 || (zero && !lost) ? <span className="badge"><span aria-hidden>{count > 99 ? "99+" : count}</span><span className="unseen">{count} {words}</span></span> : null
}
/** The basket's name, and in its place what the goods in it come to, once that is known. The name stays for those who hear the page. */
export function BasketTotal({ url, name }: { url: string; name: string }) {
  const { count, total } = useHeld(url)
  return count > 0 && total ? <><span className="unseen">{name}, </span><span className="name">{total}</span></> : <span className="name">{name}</span>
}
