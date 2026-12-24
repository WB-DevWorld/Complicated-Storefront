"use client"
import { useRef, useState, type ReactNode } from "react"
import { Icon } from "../icons"

/** The pictures come drawn from the server. Without scripts they are still a row to swipe. */
export function Gallery({ slides, thumbs, large, words }: { slides: ReactNode[]; thumbs: ReactNode[]; large: string[]; words: { pictures: string; picture: string; zoom: string; close: string } }) {
  const row = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  return <div className="gallery">
    <div className="slides" ref={row} tabIndex={slides.length > 1 ? 0 : undefined} role="group" aria-label={words.pictures}
      onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{slides.map((s, i) => <div key={i}>{s}</div>)}</div>
    {large.length > 0 && <button type="button" className="look" aria-label={words.zoom} onClick={() => { setOpen(true); setNear(false); dialog.current?.showModal() }}><Icon name="zoom" /></button>}
    {thumbs.length > 1 && <div className="thumbs">{thumbs.map((s, i) => <button key={i} type="button" aria-label={`${words.picture} ${i + 1}`} aria-current={i === at || undefined}
      onClick={() => row.current?.scrollTo({ left: i * row.current.clientWidth, behavior: "smooth" })}>{s}</button>)}</div>}
    <dialog ref={dialog} className="closer" aria-label={words.pictures} onClose={() => setOpen(false)}>
      <button type="button" className="quiet" onClick={() => dialog.current?.close()}><Icon name="close" />{words.close}</button>
      {open && <div data-near={near || undefined} onClick={() => setNear(!near)}><img className="pic" src={large[at]} alt="" /></div>}
    </dialog>
  </div>
}
