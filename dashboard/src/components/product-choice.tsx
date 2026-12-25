"use client"
import { useField } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import { useShop } from "./places"

type Found = { handle: string; name: string }
/** Under a list of products: look for one by its name and add it. The names come from the shop, so nothing shows while the shop's server can't be asked. */
export function ProductChoice({ path }: { path: string }) {
  const { value, setValue, disabled } = useField<string[]>({ path }), shop = useShop(), [q, setQ] = useState(""), [found, setFound] = useState<Found[] | null>([])
  useEffect(() => {
    const words = q.trim()
    if (!shop || words.length < 2) { setFound([]); return }
    const stop = new AbortController(), timer = setTimeout(() => {
      fetch(`/api/shops/${shop}/find-products?${new URLSearchParams({ q: words })}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : { products: null })).then((x: { products: Found[] | null }) => setFound(x.products), () => { if (!stop.signal.aborted) setFound(null) })
    }, 300)
    return () => { stop.abort(); clearTimeout(timer) }
  }, [q, shop])
  if (disabled || !shop) return null
  const had = Array.isArray(value) ? value : []
  return <div className="places-find">
    <input type="search" aria-label="Find a product" placeholder="Find a product by its name…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} />
    <div role="status">{found === null ? <p className="places-word">The shop can’t be asked now. You can still paste a product’s address above.</p> : q.trim().length > 1 && !found.length ? <p className="places-word">Nothing found yet.</p> : null}</div>
    {found && found.length > 0 && <ul>{found.map((p) => <li key={p.handle}><button type="button" className="desk-act" disabled={had.includes(p.handle)} onClick={() => setValue([...had, p.handle])}>{had.includes(p.handle) ? "Added: " : "Add: "}{p.name}</button></li>)}</ul>}
  </div>
}
