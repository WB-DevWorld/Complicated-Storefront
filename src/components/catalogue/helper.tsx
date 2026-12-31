"use client"
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { tellBasket } from "../basket-count"
import type { Panel } from "../basket/panel-data"
import { Icon } from "../icons"

const QuickView = dynamic(() => import("./quick"), { ssr: false })
const panelCode = () => import("../basket/panel")
const BasketPanel = dynamic(panelCode, { ssr: false })
type Words = Record<"basket" | "close" | "quickView" | "loading" | "failed" | "most", string>
type Said = { text: string; bad?: boolean; href?: string; link?: string; /** The window that lies over the page. Behind it nobody could read or close what is said. */ over?: Element | null }
const SHOWN = 8000

/**
 * One helper for every list on the page, so a card needs no script of its own.
 * - A form with `data-add` puts a product in the basket and shows the basket at the side.
 * - The basket's own link, in the header and the bar of a phone, opens it there too.
 * - A link with `data-quick` shows its product over the page.
 * Without scripts the form goes to the basket and the link to the product.
 */
export function ShopHelper({ basket, words }: { basket: string; words: Words }) {
  const [said, setSaid] = useState<Said | null>(null)
  const [page, setPage] = useState<string | null>(null)
  /** Open, and what is in it where that is known already. */
  const [side, setSide] = useState<Panel | boolean>(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => {
    const say = (s: Said) => { clearTimeout(timer.current); setSaid({ ...s, over: document.querySelector("dialog:modal") }); if (!s.bad) timer.current = setTimeout(() => setSaid(null), SHOWN) }
    // A + that does nothing says why.
    const most = (n: number) => say({ text: words.most.replace("{n}", String(n)) }), full = (e: Event) => most((e as CustomEvent<number>).detail)
    const submitted = async (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement, button = e.submitter
      if (e.defaultPrevented || !form.matches("form[data-add]") || button?.getAttribute("name") === "now") return
      e.preventDefault()
      if (button?.ariaBusy === "true") return
      button?.setAttribute("aria-busy", "true")
      // On its way while the basket is being filled. A failure shows when the panel opens.
      panelCode().catch(() => null)
      try {
        const answer = await fetch(form.action, { method: "POST", headers: { accept: "application/json" }, body: new URLSearchParams(new FormData(form) as never) })
        const got = (await answer.json()) as { panel?: Panel | null; words?: string }
        if (!answer.ok || got.words) return say({ text: got.words ?? words.failed, bad: true })
        if (got.panel) tellBasket(got.panel)
        form.closest("dialog")?.close()
        setSaid(null); setSide(got.panel ?? true)
      } catch { say({ text: words.failed, bad: true }) } finally { button?.removeAttribute("aria-busy") }
    }
    const clicked = (e: MouseEvent) => {
      const step = (e.target as Element).closest?.<HTMLElement>("button[data-step]")
      if (step) { const box = step.parentElement!.querySelector("input")!; if (step.dataset.step !== "1") return box.stepDown(); if (Number(box.value) >= Number(box.max)) most(Number(box.max)); return box.stepUp() }
      const link = (e.target as Element).closest?.<HTMLAnchorElement>("a[data-quick]")
      if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      setPage(link.pathname)
    }
    // Before React's own listener, or the link would leave the page. On the basket and in the checkout it stays a link.
    const toBasket = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.<HTMLAnchorElement>("header a, .dock a")
      if (!link || link.pathname !== basket || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      if (location.pathname === basket || location.pathname.startsWith(basket.replace(/basket$/, "checkout"))) return
      e.preventDefault()
      setSide(true)
    }
    // A card's second picture is fetched when a mouse first reaches the card, and shown once it is there.
    const shown = (img: HTMLImageElement) => { if (img.complete && img.naturalWidth) img.parentElement!.dataset.ready = "" }
    const over = (e: Event) => {
      const img = (e.target as Element).closest?.(".card")?.querySelector<HTMLImageElement>(".pics > img + img")
      if (img && !img.parentElement!.dataset.ready) { img.onload = () => shown(img); shown(img) }
    }
    // A key that stays down is one press. Without this, two seconds of Enter on "Add to basket" sent it 47 times.
    const held = (e: KeyboardEvent) => { if (e.repeat && e.key === "Enter" && (e.target as Element).closest?.("a, button:not([data-step]), input, summary")) e.preventDefault() }
    const told = (e: Event) => say((e as CustomEvent<Said>).detail)
    addEventListener("said", told); addEventListener("most", full); addEventListener("click", toBasket, true); addEventListener("keydown", held, true)
    document.addEventListener("submit", submitted); document.addEventListener("click", clicked); document.addEventListener("pointerover", over)
    return () => { removeEventListener("said", told); removeEventListener("most", full); removeEventListener("click", toBasket, true); removeEventListener("keydown", held, true); document.removeEventListener("submit", submitted); document.removeEventListener("click", clicked); document.removeEventListener("pointerover", over); clearTimeout(timer.current) }
  }, [basket, words])
  const line = said && !side && <p data-bad={said.bad || undefined}><span>{said.text}</span>{said.href && <a href={said.href}>{said.link}</a>}
    <button type="button" className="plain" aria-label={words.close} onClick={() => setSaid(null)}><Icon name="close" /></button></p>
  return <>
    <div className="said" role="status">{!said?.over && line}</div>
    {said?.over?.isConnected && line && createPortal(<div className="said" role="alert">{line}</div>, said.over)}
    {side && <BasketPanel basket={basket} first={side === true ? null : side} words={words} close={() => setSide(false)} />}
    {page && <QuickView key={page} page={page} words={words} close={() => setPage(null)} />}
  </>
}
