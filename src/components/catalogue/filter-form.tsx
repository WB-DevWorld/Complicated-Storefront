"use client"
import { useRouter } from "next/navigation"
import { createContext, useContext, useEffect, useRef, useTransition, type ReactNode } from "react"

const Going = createContext<{ busy: boolean; go: (form: HTMLFormElement) => void }>({ busy: false, go: () => {} })

/** The address a form leads to, without its empty boxes, so one list keeps one address. */
function address(form: HTMLFormElement) {
  const q = new URLSearchParams()
  for (const [k, v] of new FormData(form)) if (typeof v === "string" && v.trim()) q.append(k, v.trim())
  const s = q.toString()
  return new URL(form.action).pathname + (s && `?${s}`)
}
/** Around the filters and the products, so the products can show that new ones are coming. */
export function ListFrame({ className, children }: { className: string; children: ReactNode }) {
  const router = useRouter()
  const [busy, start] = useTransition()
  const go = (form: HTMLFormElement) => start(() => router.push(address(form), { scroll: false }))
  const list = useRef<HTMLDivElement>(null)
  // Filters above the list open over it, so a click anywhere else closes them.
  useEffect(() => {
    const away = (e: MouseEvent) => { if (list.current?.classList.contains("above") && matchMedia("(min-width: 900px)").matches) list.current.querySelectorAll<HTMLDetailsElement>(".part[open]").forEach((x) => { if (!x.contains(e.target as Node)) x.open = false }) }
    document.addEventListener("click", away)
    return () => document.removeEventListener("click", away)
  }, [])
  return <Going value={{ busy, go }}><div ref={list} className={className} aria-busy={busy}>{children}</div></Going>
}
/**
 * A plain GET form that also works without scripts. With them, a wide screen applies each change at
 * once; a phone waits for the button, because the list is hidden behind the filters.
 */
export function FilterForm({ action, eager, children }: { action: string; eager?: boolean; children: ReactNode }) {
  const { go } = useContext(Going)
  return <form action={action} onSubmit={(e) => { e.preventDefault(); e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); go(e.currentTarget) }}
    onInput={(e) => {
      const box = e.target as HTMLInputElement, typed = box.value.trim().toLowerCase()
      if ("narrow" in box.dataset) box.parentElement!.querySelectorAll<HTMLElement>(".tick").forEach((x) => { x.hidden = !x.textContent!.toLowerCase().includes(typed) && !x.querySelector("input")!.checked })
    }}
    onChange={(e) => {
      // A price waits for its button, and looking for a value isn't choosing one.
      if ((eager || matchMedia("(min-width: 900px)").matches) && !(e.target instanceof HTMLInputElement && ["number", "search"].includes(e.target.type))) go(e.currentTarget)
    }}>{children}</form>
}
