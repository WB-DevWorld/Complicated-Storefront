"use client"
import { useEffect, useRef, useSyncExternalStore } from "react"

const CHANGED = "columns"
const listen = (tell: () => void) => { addEventListener(CHANGED, tell); return () => removeEventListener(CHANGED, tell) }
/** How many products stand in a row on a wide screen. This browser remembers it. */
export function Columns({ shop, offer, words }: { shop: string; offer: readonly number[]; words: string }) {
  const key = `sf_${shop}_columns`, me = useRef<HTMLDivElement>(null)
  const kept = useSyncExternalStore(listen, () => { try { return localStorage.getItem(key) ?? "" } catch { return "" } }, () => "")
  const chosen = offer.find((n) => String(n) === kept)
  useEffect(() => { const list = me.current?.closest<HTMLElement>(".list"); if (list) { if (chosen) list.dataset.columns = String(chosen); else delete list.dataset.columns } }, [chosen])
  const choose = (n: number) => { try { if (n === chosen) localStorage.removeItem(key); else localStorage.setItem(key, String(n)) } catch { /* A private window may refuse. */ } dispatchEvent(new Event(CHANGED)) }
  return <div className="columns" ref={me} role="group" aria-label={words}>{offer.map((n) => <button key={n} type="button" className="plain" aria-pressed={n === chosen} aria-label={`${words}: ${n}`} onClick={() => choose(n)}>
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">{Array.from({ length: n * n }, (_, i) => { const size = 20 / n - 2; return <rect key={i} x={(i % n) * (20 / n) + 1} y={Math.floor(i / n) * (20 / n) + 1} width={size} height={size} /> })}</svg>
  </button>)}</div>
}
