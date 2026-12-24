"use client"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { Icon } from "./icons"

const LEAVE = 250
/**
 * Opens without scripts (popovertarget). The script closes it once a link inside is followed. With `hover` it also
 * opens under a mouse that rests on its button, and tells the stylesheet where that button's bar ends (--under).
 */
export function Menu({ label, hover, children }: { label: string; hover?: boolean; children: ReactNode }) {
  const menu = useRef<HTMLElement>(null)
  useEffect(() => {
    const box = menu.current, button = hover && document.querySelector<HTMLElement>(`button.all[popovertarget="${box?.id}"]`)
    if (!box || !button) return
    let leaving: ReturnType<typeof setTimeout> | undefined, opened = 0
    const stay = () => clearTimeout(leaving)
    const place = () => { const bar = button.closest(".finder"); if (bar) box.style.setProperty("--under", `${bar.getBoundingClientRect().bottom}px`) }
    const enter = (e: PointerEvent) => {
      stay()
      if (e.pointerType === "mouse" && !box.matches(":popover-open")) { place(); box.showPopover(); opened = e.timeStamp }
    }
    const leave = (e: PointerEvent) => { if (e.pointerType === "mouse") { stay(); leaving = setTimeout(() => box.hidePopover(), LEAVE) } }
    // Somebody who rests on the button and then presses it wants it open, not shut again.
    const press = (e: MouseEvent) => { if (e.timeStamp - opened < 600 && box.matches(":popover-open")) e.preventDefault(); else place() }
    const scrolled = () => { if (box.matches(":popover-open")) place() }
    const all = [button, box]
    button.addEventListener("pointerenter", enter); box.addEventListener("pointerenter", stay)
    all.forEach((x) => x.addEventListener("pointerleave", leave))
    button.addEventListener("click", press); addEventListener("scroll", scrolled, { passive: true })
    return () => {
      stay(); button.removeEventListener("pointerenter", enter); box.removeEventListener("pointerenter", stay)
      all.forEach((x) => x.removeEventListener("pointerleave", leave))
      button.removeEventListener("click", press); removeEventListener("scroll", scrolled)
    }
  }, [hover])
  return <nav ref={menu} id="menu" className="menu" popover="auto" aria-label={label} onClick={(e) => { if ((e.target as Element).closest("a:not([role=tab])")) e.currentTarget.hidePopover() }}>{children}</nav>
}
/** Folds what follows it in or out. The stylesheet looks at aria-expanded. */
export function Fold({ label }: { label: string }) {
  const [open, setOpen] = useState(false)
  return <button type="button" className="plain fold" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}><Icon name="next" /></button>
}
