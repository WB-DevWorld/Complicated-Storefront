"use client"
import { useEffect, useRef, useSyncExternalStore } from "react"

const CHANGED = "views", WAYS = ["grid", "rows"] as const
type Way = (typeof WAYS)[number]
const listen = (tell: () => void) => { addEventListener(CHANGED, tell); return () => removeEventListener(CHANGED, tell) }
const DRAWN: Record<Way, string> = { grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z", rows: "M4 5h4v4H4zM11 7h9M4 15h4v4H4zM11 17h9" }

/** Products side by side, or in rows with details. This browser remembers it. Without scripts the list stands as staff chose. */
export default function Views({ shop, first, label, names }: { shop: string; first: Way; label: string; names: Record<Way, string> }) {
  const key = `sf_${shop}_view`, me = useRef<HTMLDivElement>(null)
  const kept = useSyncExternalStore(listen, () => { try { return localStorage.getItem(key) } catch { return null } }, () => null)
  const now = WAYS.find((x) => x === kept) ?? first
  useEffect(() => { const list = me.current?.closest<HTMLElement>(".goods"); if (list) list.dataset.view = now }, [now])
  const choose = (x: Way) => { try { localStorage.setItem(key, x) } catch { /* A private window may refuse. */ } dispatchEvent(new Event(CHANGED)) }
  return <div className="layouts" ref={me} role="group" aria-label={label}>{WAYS.map((x) => <button key={x} type="button" className="plain" aria-pressed={x === now} aria-label={names[x]} title={names[x]} onClick={() => choose(x)}>
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={DRAWN[x]} /></svg></button>)}</div>
}
