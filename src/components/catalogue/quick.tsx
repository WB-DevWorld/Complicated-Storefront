"use client"
import { useEffect, useRef, useState } from "react"
import { Picture } from "@/media/picture"
import type { Quick } from "@/app/s/[storefront]/[country]/[lang]/products/[handle]/quick/route"
import { Arrows } from "../arrows"
import { Icon } from "../icons"
import { Quantity } from "./quantity"

const SIZES = "(min-width: 700px) 26rem, 60vw"
/** A product at a glance, over the list. Loaded the first time somebody asks. Without scripts, or when it can't be had, the product page opens instead. */
export default function QuickView({ page, close, words }: { page: string; close: () => void; words: { quickView: string; close: string; loading: string } }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [p, setP] = useState<Quick | null>(null)
  const [chosen, setChosen] = useState("")
  const [quantity, setQuantity] = useState("1")
  useEffect(() => {
    dialog.current?.showModal()
    const stop = new AbortController()
    fetch(`${page}/quick`, { signal: stop.signal, cache: "no-store" }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((x: Quick) => { setP(x); setChosen(x.first) }, () => { if (!stop.signal.aborted) location.href = page })
    return () => stop.abort()
  }, [page])
  const v = p?.kinds.find((k) => k.id === chosen)
  const t = p?.words
  // The chosen kind's own picture first, then the rest.
  const views = [v?.picture, ...(p?.pictures ?? [])].filter((x, i, all) => x && all.findIndex((y) => y?.src === x.src) === i)
  return <dialog ref={dialog} className="quick" aria-label={p?.title ?? words.quickView} aria-busy={!p} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
    <div>
      <button type="button" className="quiet shut" aria-label={words.close} onClick={() => dialog.current?.close()}><Icon name="close" /></button>
      {!p || !t ? <><span className="pic wait" /><p role="status">{words.loading}</p></> : <>
        <div className="seen" key={v?.picture?.src}>
          {views.length < 2 ? <Picture picture={views[0]} alt="" sizes={SIZES} /> : <>
            <div className="views" tabIndex={0} role="group" aria-label={t.pictures}>{views.map((x) => <Picture key={x!.src} picture={x} alt="" sizes={SIZES} />)}</div>
            <Arrows words={t} />
          </>}
        </div>
        <div className="told">
          {p.brand && <p className="soft maker">{p.brand}</p>}
          <h2>{p.title}</h2>
          <p>{v?.was && <><s className="was"><span className="unseen">{t.priceBefore}: </span>{v.was}</s> </>}<span className="price">{v?.price ?? t.noPrice}</span>{v?.local && <span className="soft"> {t.about} {v.local}</span>}</p>
          {v && <p className={`stock ${v.able ? "yes" : "no"}`}>{v.able ? t.inStock : t.outOfStock}</p>}
          {p.text && <p className="soft">{p.text}</p>}
          <form method="post" action={p.action} data-add="">
            <input type="hidden" name="handle" value={p.handle} />
            {p.kinds.length > 1 ? <fieldset><legend>{t.choices}</legend>{p.kinds.map((k) => <label className="tick" key={k.id}>
              <input type="radio" name="variant" value={k.id} checked={k.id === chosen} disabled={!k.able} onChange={() => { setChosen(k.id); setQuantity("1") }} /><span>{k.name}</span><span className="soft">{k.able ? k.price : t.outOfStock}</span>
            </label>)}</fieldset> : <input type="hidden" name="variant" value={chosen} />}
            {v && v.steps.length > 0 && <ul className="soft bulks">{v.steps.map((s) => <li key={s}>{s}</li>)}</ul>}
            {p.canPay && v?.able && <div className="row"><Quantity value={quantity} max={v.max} set={setQuantity} words={t} /><button>{t.add}</button><button name="now" value="1" className="quiet">{t.buyNow}</button></div>}
          </form>
          {(v?.code || p.kind) && <ul className="tags">{v?.code && <li><b>{t.code}:</b> {v.code}</li>}{p.kind && <li><b>{t.category}:</b> {p.kind}</li>}</ul>}
          {p.note && <p className="panel">{p.note}</p>}
          <p><a className="button quiet" href={v ? `${page}?v=${encodeURIComponent(v.id)}` : page}>{t.wholePage}</a></p>
        </div>
      </>}
    </div>
  </dialog>
}
