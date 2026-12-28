"use client"
import { useRouter } from "next/navigation"
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react"
import { Picture } from "@/media/picture"
import type { Brief } from "./catalogue/brief"
import { Icon } from "./icons"

type Found = { count: number; categories: { name: string; href: string }[]; products: Brief[] }
type Words = Record<"search" | "searchHint" | "go" | "categories" | "allResults" | "suggestions", string>
const PAUSE = 180, SHORTEST = 2

/**
 * The search box. While somebody types it shows the first products, chosen with the arrow keys, a finger or a mouse.
 * Without scripts, or when the answer is late, it is a form that opens the search page. `ready` is for a box people open: they type at once.
 */
export function Finder({ action, words: t, ready }: { action: string; words: Words; ready?: boolean }) {
  const id = useId(), router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [typed, setTyped] = useState("")
  const [found, setFound] = useState<(Found & { q: string }) | null>(null)
  const [open, setOpen] = useState(false)
  /** The address of the row chosen with the arrows. It stays chosen when a later answer still has it. */
  const [chosen, setChosen] = useState<string | null>(null)
  const q = typed.trim()

  useEffect(() => {
    if (!open || q.length < SHORTEST) return
    const stop = new AbortController()
    const wait = setTimeout(() => {
      fetch(`${action}/suggest?${new URLSearchParams({ q })}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : null))
        .then((x: Found | null) => { setFound(x && { ...x, q }) }, () => {})
    }, PAUSE)
    return () => { clearTimeout(wait); stop.abort() }
  }, [action, open, q])
  useEffect(() => {
    const outside = (e: Event) => { if (!form.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener("pointerdown", outside); document.addEventListener("focusin", outside)
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside) }
  }, [])

  // The last answer stays while the next is on its way, so the list doesn't blink.
  const show = open && q.length >= SHORTEST && found !== null && found.count + found.categories.length > 0
  const rows = show ? [
    ...found.categories.map((c) => ({ ...c, kind: "category" as const })), ...found.products.map((p) => ({ ...p, kind: "product" as const })),
    { kind: "all" as const, name: `${t.allResults} (${found.count})`, href: `${action}?${new URLSearchParams({ q: found.q })}` },
  ] : []
  const at = rows.findIndex((r) => (r.kind === "all" ? "all" : r.href) === chosen)
  const shut = () => { setOpen(false); form.current?.closest<HTMLElement>("[popover]")?.hidePopover() }
  const go = (href: string) => { shut(); router.push(href) }
  /** Without a connection the page stays, and the bar that says so would lie behind an open menu. */
  const sent = () => (navigator.onLine ? setOpen(false) : shut())
  /** Without a connection "all results" is the search itself, which then waits (src/pwa/waiting-search.ts). */
  const pick = (r: (typeof rows)[number]) => { if (r.kind === "all" && !navigator.onLine) form.current?.requestSubmit(); else go(r.href) }
  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape" && show) { e.preventDefault(); setOpen(false) }
    if (!rows.length || e.nativeEvent.isComposing) return
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      // One place more than the rows: the box itself.
      const places = rows.length + 1
      const next = rows[(at + 1 + (e.key === "ArrowDown" ? 1 : places - 1)) % places - 1]
      setChosen(next ? (next.kind === "all" ? "all" : next.href) : null)
    }
    if (e.key === "Enter" && rows[at]) { e.preventDefault(); pick(rows[at]) }
  }
  return <form ref={form} action={action} role="search" onSubmit={sent}>
    <input type="search" name="q" aria-label={t.search} placeholder={t.searchHint} enterKeyHint="search" autoComplete="off" maxLength={100} autoFocus={ready}
      role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={`${id}list`} aria-activedescendant={rows[at] ? `${id}${at}` : undefined}
      value={typed} onChange={(e) => { setTyped(e.target.value); setChosen(null); setOpen(true) }} onFocus={() => setOpen(true)} onKeyDown={keys} />
    <button type="submit" aria-label={t.go}><Icon name="search" /></button>
    <ul id={`${id}list`} role="listbox" aria-label={t.suggestions} className="hints" hidden={!show}>
      {rows.map((r, i) => <li key={r.href} id={`${id}${i}`} role="option" aria-selected={i === at} className={r.kind}
        // The box keeps the focus.
        onPointerDown={(e) => e.preventDefault()} onClick={(e) => { if (e.metaKey || e.ctrlKey) window.open(r.href, "_blank", "noopener"); else pick(r) }}>
        {r.kind === "product" && <Picture picture={r.picture} alt="" sizes="3rem" />}
        <span>{r.kind === "category" && <span className="soft">{t.categories}: </span>}{r.name}</span>
        {r.kind === "product" && <span className="price">{r.price}</span>}
      </li>)}
    </ul>
  </form>
}
