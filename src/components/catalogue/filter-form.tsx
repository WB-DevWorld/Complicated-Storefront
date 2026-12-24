"use client"
import { useRouter } from "next/navigation"
import { createContext, useContext, useTransition, type ReactNode } from "react"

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
  return <Going value={{ busy, go }}><div className={className} aria-busy={busy}>{children}</div></Going>
}
/**
 * A plain GET form that also works without scripts. With them, a wide screen applies each change at
 * once; a phone waits for the button, because the list is hidden behind the filters.
 */
export function FilterForm({ action, eager, children }: { action: string; eager?: boolean; children: ReactNode }) {
  const { go } = useContext(Going)
  return <form action={action} onSubmit={(e) => { e.preventDefault(); e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover(); go(e.currentTarget) }}
    onChange={(e) => { if ((eager || matchMedia("(min-width: 900px)").matches) && !(e.target instanceof HTMLInputElement && e.target.type === "number")) go(e.currentTarget) }}>{children}</form>
}
