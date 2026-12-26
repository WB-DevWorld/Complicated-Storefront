"use client"
import { usePathname } from "next/navigation"
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react"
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
  return <nav ref={menu} id="menu" className="menu" popover="auto" aria-label={label} onClick={(e) => { if ((e.target as Element).closest("a[href]:not([role=tab])")) e.currentTarget.hidePopover() }}>{children}</nav>
}
/** Folds what follows it in or out. The stylesheet looks at aria-expanded. */
export function Fold({ label }: { label: string }) {
  const [open, setOpen] = useState(false)
  return <button type="button" className="plain fold" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}><Icon name="next" /></button>
}

/** So long the mouse may be on its way to what opened, and so long after opening a press doesn't close it again. */
const JUST = 600
/** One row of a menu in the header, with what is under it. It opens under a mouse, and by its button for a finger or the keyboard. Escape closes it. */
export function Opens({ name, lang, label, link, children }: { name: ReactNode; lang?: string; label: string; /** None: the name itself is the button. */ link?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false), row = useRef<HTMLLIElement>(null), button = useRef<HTMLButtonElement>(null), leaving = useRef<ReturnType<typeof setTimeout>>(undefined), since = useRef(0)
  useEffect(() => () => clearTimeout(leaving.current), [])
  useLayoutEffect(() => {
    const box = row.current, under = box?.querySelector<HTMLElement>(":scope > .under")
    if (!open || !box || !under) return
    // It never leaves the screen on the right, where the last rows stand.
    under.style.setProperty("--shift", "0px")
    under.style.setProperty("--shift", `${Math.min(0, document.documentElement.clientWidth - 12 - under.getBoundingClientRect().right)}px`)
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); if (box.contains(document.activeElement)) button.current?.focus() } }
    const outside = (e: Event) => { if (!box.contains(e.target as Node)) setOpen(false) }
    document.addEventListener("keydown", key); document.addEventListener("pointerdown", outside); document.addEventListener("focusin", outside)
    return () => { document.removeEventListener("keydown", key); document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside) }
  }, [open])
  const press = () => { if (!open) setOpen(true); else if (Date.now() - since.current > JUST) setOpen(false) }
  return <li ref={row} className="opens" data-open={open || undefined}
    onPointerEnter={(e) => { if (e.pointerType !== "mouse") return; clearTimeout(leaving.current); if (!open) { since.current = Date.now(); setOpen(true) } }}
    onPointerLeave={(e) => { if (e.pointerType === "mouse") leaving.current = setTimeout(() => setOpen(false), LEAVE) }}
    onClick={(e) => { if ((e.target as Element).closest("a[href]")) setOpen(false) }}>
    {link}<button ref={button} type="button" className="plain" lang={link ? undefined : lang} aria-expanded={open} aria-label={link ? label : undefined} onClick={press}>{!link && name}<Icon name="next" /></button>{children}</li>
}

/** Tells which links of the menu around it lead to the page that is open, and marks the row that has it under it. The header stays between pages, so the server can't say it. */
export function Here() {
  const at = usePathname(), spot = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const links = [...(spot.current?.parentElement?.querySelectorAll<HTMLAnchorElement>("a[href]") ?? [])]
    for (const a of links) {
      if (a.origin === location.origin && a.pathname === location.pathname && a.search === location.search) a.setAttribute("aria-current", "page")
      else a.removeAttribute("aria-current")
    }
    for (const row of spot.current?.parentElement?.querySelectorAll<HTMLElement>(".opens") ?? []) {
      const own = row.querySelector<HTMLElement>(":scope > a[href], :scope > button")
      if (own && !own.hasAttribute("aria-current")) { if (row.querySelector(".under [aria-current]")) own.dataset.within = "true"; else delete own.dataset.within }
    }
  }, [at])
  return <span ref={spot} hidden />
}
