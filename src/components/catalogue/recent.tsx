"use client"
import { useEffect, useState } from "react"
import { Picture } from "@/media/picture"
import { Arrows } from "../arrows"
import type { Brief } from "./brief"
import { remembered, rememberAll } from "./memory"

/** The products this browser looked at before. `now` is the one on the page: it is remembered, and not shown. */
export function Recent({ shop, path, now, title, words }: { shop: string; path: string; now?: string; title: string; words: { prev: string; next: string } }) {
  const [list, setList] = useState<Brief[]>([])
  useEffect(() => {
    const before = remembered(shop, "seen").filter((id) => id !== now)
    if (now) rememberAll(shop, "seen", [now, ...before])
    if (!before.length) return
    const stop = new AbortController()
    fetch(`${path}/search/brief?${new URLSearchParams(before.slice(0, 12).map((id) => ["id", id]))}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : null))
      .then((x: { products: Brief[] } | null) => setList(x?.products ?? []), () => {})
    return () => stop.abort()
  }, [shop, path, now])
  return list.length > 0 && <section className="section recent" aria-label={title}><h2>{title}</h2>
    <ul>{list.map((p) => <li key={p.href}><a href={p.href}><Picture picture={p.picture} alt="" sizes="7rem" /><span>{p.name}</span><span className="price">{p.price}</span></a></li>)}</ul><Arrows words={words} /></section>
}
