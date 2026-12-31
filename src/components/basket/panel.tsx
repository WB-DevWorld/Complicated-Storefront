"use client"
import { useEffect, useRef, useState } from "react"
import { Picture } from "@/media/picture"
import { tellBasket } from "../basket-count"
import { Icon } from "../icons"
import { LineQuantity, LineRemove } from "./lines"
import type { Panel } from "./panel-data"

/** The basket, from the side, over the page the shopper is on. Loaded the first time it opens. When it can't be had, the basket page opens instead. */
export default function BasketPanel({ basket, first, close, words }: { basket: string; /** What is in it, where the page has just heard that. Else it is asked for. */ first?: Panel | null; close: () => void; words: { basket: string; close: string; loading: string } }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [p, setP] = useState<Panel | null>(first ?? null)
  const [refused, setRefused] = useState("")
  useEffect(() => {
    dialog.current?.showModal()
    const stop = new AbortController()
    if (!first) fetch(`${basket}/panel`, { signal: stop.signal, cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((x: Panel) => { setP(x); tellBasket(x) }, () => { if (!stop.signal.aborted) location.href = basket })
    // Coming back with the browser's button finds the page as it was before.
    const shut = (e: PageTransitionEvent) => { if (e.persisted) dialog.current?.close() }
    // The page's own message lies under this panel, so what is refused here is said here.
    const told = (e: Event) => { const { text, bad } = (e as CustomEvent<{ text: string; bad?: boolean }>).detail; setRefused(bad ? text : "") }
    addEventListener("pageshow", shut); addEventListener("said", told)
    return () => { stop.abort(); removeEventListener("pageshow", shut); removeEventListener("said", told) }
  }, [basket, first])
  // The button of a line that was taken out is gone; whoever pressed it stays in the panel.
  useEffect(() => { if (p && !dialog.current?.contains(document.activeElement)) dialog.current?.focus() }, [p])
  const t = p?.words, shut = () => dialog.current?.close()
  return <dialog ref={dialog} className="tray" tabIndex={-1} aria-label={words.basket} aria-busy={!p} onClose={close} onInput={() => setRefused("")} onClick={(e) => { setRefused(""); if (e.target === e.currentTarget) shut() }}>
    <div>
      <header><h2>{words.basket}</h2><button type="button" className="plain" onClick={shut}><Icon name="close" />{words.close}</button></header>
      {refused && <p className="refused" role="alert">{refused}</p>}
      {!p || !t ? <p className="nothing" role="status">{words.loading}</p>
        : !p.lines.length ? <div className="nothing"><Icon name="basket" /><p>{t.empty}</p><button type="button" onClick={shut}>{t.keepShopping}</button></div>
        : <>
          <ul>{p.lines.map((i) => <li key={i.id}>
            <Picture picture={i.picture} alt="" sizes="4.5rem" />
            <div><a href={i.href}>{i.title}</a>{i.kind && <p className="soft">{i.kind}</p>}
              <LineQuantity action={p.change} line={i.id} name={i.title} quantity={i.quantity} words={t} done={setP} />
              <p className="soft">{i.quantity} × <span className="price">{i.each}</span></p></div>
            <LineRemove action={p.change} line={i.id} name={i.title} words={t} done={setP} />
          </li>)}</ul>
          <footer>{p.off && <p className="cut"><span>{t.discount}:</span><span className="price">{p.off}</span></p>}<p><strong>{t.subtotal}:</strong><span className="price">{p.total}</span></p>
            <a className="button quiet" href={p.basket}>{t.seeBasket}</a><a className="button" href={p.checkout}>{t.checkout}</a></footer>
        </>}
    </div>
  </dialog>
}
