"use client"
import { sure } from "./sure"
import { type FormEvent, type ReactNode, useRef } from "react"
import { REASON } from "./sold-words"
import { useDo } from "./request-actions"

/** What those who sell press about an order. The back end holds the rules and says in words what it refuses. */
type Line = { id: string; name: string; /** So many at most. */ most: number }
const typed = (form: HTMLFormElement) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]))

/** One number for each thing that is done. It stays the same while nobody knows whether it was done, so that pressing again never sends or pays twice. */
function useOnce(path: string) {
  const { go, ...rest } = useDo(path), key = useRef("")
  return { ...rest, go: async (body: object) => {
    key.current ||= crypto.randomUUID()
    const done = await go({ ...body, key: key.current }, undefined, (status) => { if (status && status < 500) key.current = "" })
    if (done) key.current = ""
    return done
  } }
}

/** Some pieces of an order's lines. `fixed`: exactly these, as with a parcel that goes out once more. */
export function PiecesForm({ path, body, lines, label, start, fixed, ask, main, about }: { path: string; body: object; lines: Line[]; label: string; /** Begins with all of them, or with none. */ start: "all" | "none"; fixed?: boolean; ask?: string; /** The one next thing on this page. */ main?: boolean; about?: "parcel" | "return" }) {
  const { go, busy, bad } = useOnce(path)
  const press = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const { carrier, tracking, reason, ...rest } = typed(e.currentTarget), pieces = fixed ? Object.fromEntries(lines.map((l) => [l.id, l.most])) : Object.fromEntries(lines.map((l) => [l.id, Number(rest[`pieces ${l.id}`])]))
    if (!ask || await sure(ask)) void go({ ...body, pieces, ...(about === "parcel" ? { carrier, tracking } : about === "return" ? { reason } : {}) })
  }
  return <form className="people-form" onSubmit={press}>
    {!fixed && <ul className="plain pieces">{lines.map((l) => <li key={l.id}><label><span>{l.name}</span><input type="number" name={`pieces ${l.id}`} min={0} max={l.most} step={1} required defaultValue={start === "all" ? l.most : 0} /><small>of {l.most}</small></label></li>)}</ul>}
    {about === "parcel" && <><label>Who takes it <input name="carrier" maxLength={200} autoComplete="off" /><small>The post, a courier or a rider. You can leave it empty.</small></label><label>Tracking number <input name="tracking" maxLength={200} autoComplete="off" /><small>If there is one.</small></label></>}
    {about === "return" && <label>Why <select name="reason" required defaultValue=""><option value="" disabled>Choose one</option>{Object.entries(REASON).map(([k, words]) => <option key={k} value={k}>{words}</option>)}</select></label>}
    <span className="people-do"><button className={`btn${main ? "" : " btn--style-secondary btn--size-small"}`} disabled={busy}>{label}</button></span>{bad}</form>
}

/** Part of the price, while the customer keeps the goods. */
export function RefundForm({ at, part, currency, goods, delivery }: { at: string; part: string; currency: string; /** What can go back still, in words. */ goods: string; delivery: string | null }) {
  const { go, busy, bad } = useOnce("/sold/refund")
  // Emptied when it is paid, and never because the page looked again: by then somebody may be typing the next amount.
  const pay = async (form: HTMLFormElement, x: object) => { if (await go({ at, part, currency, ...x })) form.reset() }
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, x = typed(form), of = [x.goods && `${currency} ${x.goods} of the price`, x.delivery && `${currency} ${x.delivery} of the delivery`].filter(Boolean).join(" and "); if (!of || await sure(`Pay back ${of}? It can’t be undone.`)) void pay(form, x) }}>
    <label>Of the price, in {currency} <input name="goods" inputMode="decimal" autoComplete="off" maxLength={14} /><small>{goods} at most.</small></label>
    {delivery && <label>Of the delivery, in {currency} <input name="delivery" inputMode="decimal" autoComplete="off" maxLength={14} /><small>{delivery} at most.</small></label>}
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>Pay it back</button></span>{bad}</form>
}

/** The goods are here again, so the money goes back. */
export function ReceivedForm({ at, id, delivery }: { at: string; id: string; delivery: boolean }) {
  const { go, busy, bad } = useDo("/sold/received")
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const all = new FormData(e.currentTarget).has("delivery"); if (await sure(`Are the goods here? Their price${all ? " and the delivery" : ""} goes back to the customer now.`)) void go({ at, return: id, delivery: all }) }}>
    {delivery && <span className="choices"><label><input type="checkbox" name="delivery" /> Also pay back the delivery</label></span>}
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>They are here, pay back</button></span>{bad}</form>
}

export function DaysForm({ at, days }: { at: string; days: number }) {
  const { go, busy, bad } = useDo("/sold/days")
  return <form className="find" onSubmit={(e) => { e.preventDefault(); void go({ at, ...typed(e.currentTarget) }) }}><label>Days after delivery <input type="number" name="days" min={0} max={365} step={1} required defaultValue={days} /></label><button className="btn btn--style-secondary" disabled={busy}>Save</button>{bad}</form>
}

export const Print = ({ children }: { children: ReactNode }) => <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => window.print()}>{children}</button>

/** The store says whose goods the Delivery Engine carries. */
export function CarrierForm({ at, sellers }: { at: string; sellers: { id: string; name: string }[] }) {
  const { go, busy, bad } = useDo("/trips/carrier")
  return <form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ at, ...typed(e.currentTarget) }) }}>
    <label>Seller <select name="seller" required defaultValue=""><option value="" disabled>Choose one</option>{sellers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <label>What the Delivery Engine calls this store <input name="channel" required maxLength={100} autoComplete="off" /><small>Its channel there, written exactly the same.</small></label>
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>Let it carry these goods</button></span>{bad}</form>
}
