"use client"
import { useRef, useState, type ReactNode } from "react"
import { Picture } from "@/media/picture"
import { Arrows } from "../arrows"
import { Icon } from "../icons"

/** The pictures come drawn from the server. Without scripts they are still a row to swipe. */
export function Gallery({ slides, thumbs, large, words }: { slides: ReactNode[]; thumbs: ReactNode[]; large: string[]; words: { pictures: string; picture: string; zoom: string; close: string; prev: string; next: string } }) {
  const row = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState(0)
  const [open, setOpen] = useState(false)
  const [near, setNear] = useState(false)
  const enlarge = (i: number) => { setAt(i); setOpen(true); setNear(false); dialog.current?.showModal() }
  const turn = (by: number) => { setAt((at + by + large.length) % large.length); setNear(false) }
  return <div className="gallery">
    <div className="slides" ref={row} tabIndex={slides.length > 1 ? 0 : undefined} role="group" aria-label={words.pictures}
      onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>{slides.map((s, i) => <div key={i} onClick={() => { if (large[i]) enlarge(i) }}>{s}</div>)}</div>
    {slides.length > 1 && <Arrows words={{ prev: words.prev, next: words.next }} />}
    {large.length > 0 && <button type="button" className="look" aria-label={words.zoom} onClick={() => enlarge(at)}><Icon name="zoom" /></button>}
    {thumbs.length > 1 && <div className="thumbs">{thumbs.map((s, i) => <button key={i} type="button" aria-label={`${words.picture} ${i + 1}`} aria-current={i === at || undefined}
      onClick={() => row.current?.scrollTo({ left: i * row.current.clientWidth, behavior: "smooth" })}>{s}</button>)}</div>}
    <dialog ref={dialog} className="closer" aria-label={words.pictures} onClose={() => setOpen(false)}>
      <button type="button" className="quiet" onClick={() => dialog.current?.close()}><Icon name="close" />{words.close}</button>
      {large.length > 1 && <div className="turn"><button type="button" className="quiet" onClick={() => turn(-1)}>{words.prev}</button><button type="button" className="quiet" onClick={() => turn(1)}>{words.next}</button></div>}
      {open && <div className="sheet" data-near={near || undefined} onClick={() => setNear(!near)}><Picture picture={large[at]} alt="" priority /></div>}
    </dialog>
  </div>
}
