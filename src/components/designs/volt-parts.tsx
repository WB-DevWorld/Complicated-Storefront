"use client"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { useRemembered } from "../catalogue/memory"
import { Icon } from "../icons"

/** How many products are saved or beside each other. The link around it says which list. */
export function KeptCount({ shop, list }: { shop: string; list: "saved" | "compare" }) {
  const n = useRemembered(shop, list)?.length ?? 0
  return n > 0 ? <span className="badge">{n}</span> : null
}

/** A list of links that folds under its name on a phone. On a computer, and without scripts, it is always open. */
export function Fold({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false), id = useId()
  return <div className="fold" data-open={open || undefined}>
    <h2>{name}<button type="button" aria-label={name} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Icon name="next" /></button></h2>
    <div id={id}>{children}</div>
  </div>
}

/** So long the mouse may be on its way before the menu opens or closes, and so long after opening a click doesn't close it again. */
const OPEN = 120, SHUT = 300, JUST = 700

/**
 * The menu under the header. A press opens it, also without scripts (popovertarget); with them, a mouse
 * that rests on a button with the class "all" does too. `sides` names its two halves, of which a phone shows one.
 */
export function HoverMenu({ label, sides, close, search, children }: { label: string; sides?: [string, string]; close: string; search: ReactNode; children: ReactNode }) {
  const menu = useRef<HTMLElement>(null)
  const [side, setSide] = useState(0)
  useEffect(() => {
    const nav = menu.current, button = document.querySelector<HTMLElement>('.finder .all[popovertarget="menu"]')
    if (!nav || !button) return
    let timer = 0, since = 0
    const later = (ms: number, what: () => void) => { clearTimeout(timer); timer = window.setTimeout(what, ms) }
    const mouse = (what: () => void) => (e: PointerEvent) => { if (e.pointerType === "mouse") what() }
    const enter = mouse(() => later(OPEN, () => { if (!nav.matches(":popover-open")) { nav.showPopover(); since = Date.now() } }))
    const stay = mouse(() => clearTimeout(timer))
    // Somebody who types in it, or went there with the keyboard, closes it themselves.
    const leave = mouse(() => later(SHUT, () => { if (!nav.contains(document.activeElement) && nav.matches(":popover-open")) nav.hidePopover() }))
    const press = (e: MouseEvent) => { clearTimeout(timer); if (Date.now() - since < JUST) e.preventDefault() }
    button.addEventListener("pointerenter", enter); button.addEventListener("pointerleave", leave); button.addEventListener("click", press)
    nav.addEventListener("pointerenter", stay); nav.addEventListener("pointerleave", leave)
    return () => {
      clearTimeout(timer)
      button.removeEventListener("pointerenter", enter); button.removeEventListener("pointerleave", leave); button.removeEventListener("click", press)
      nav.removeEventListener("pointerenter", stay); nav.removeEventListener("pointerleave", leave)
    }
  }, [])
  return <nav id="menu" ref={menu} className="menu" popover="auto" aria-label={label} data-side={side}
    // The header is lower at the top of the page than further down.
    onBeforeToggle={(e) => { const top = document.querySelector(".top")?.getBoundingClientRect(); if (top?.height) e.currentTarget.style.setProperty("--from", `${Math.round(top.bottom)}px`) }}
    onClick={(e) => { if ((e.target as Element).closest("a")) e.currentTarget.hidePopover() }}>
    <div className="seek">{search}<button type="button" className="plain" popoverTarget="menu" popoverTargetAction="hide" aria-label={close}><Icon name="close" /></button></div>
    {sides && <div className="sides">{sides.map((name, i) => <button key={name} type="button" aria-pressed={i === side} onClick={() => setSide(i)}>{name}</button>)}</div>}
    {children}
  </nav>
}
