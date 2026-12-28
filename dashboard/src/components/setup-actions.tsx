"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useEffect, useRef, useState } from "react"
import type { Begin } from "../setup"
import type { Waiting } from "../setup-steps"
import { REMEMBERS } from "./way-back"
import { send } from "./send"

const Bad = ({ children }: { children: string }) => (children ? <p role="alert" className="desk-bad">{children}</p> : null)

/** Keeps the way back in this tab, for the forms that the set-up leads to. */
export function Remember({ to }: { to: string }) {
  useEffect(() => { try { sessionStorage.setItem(REMEMBERS, to) } catch { /* no way back, then */ } }, [to])
  return null
}
/** Makes a page or menu with its first lines, and opens it. */
export function BeginIt({ shop, what, label, main }: { shop: number; what: Begin; label: string; /** The one next thing. */ main: boolean }) {
  const [busy, setBusy] = useState(false), [bad, setBad] = useState("")
  return <><button type="button" className={`btn btn--size-small btn--style-${main ? "primary" : "secondary"}`} disabled={busy} onClick={async () => { setBusy(true); setBad(""); try { location.assign((await send<{ to: string }>(`/shops/${shop}/begin`, { what })).to) } catch (e) { setBad((e as Error).message); setBusy(false) } }}>{busy ? "One moment…" : label}</button><Bad>{bad}</Bad></>
}
export function AskToOpen({ shop }: { shop: number }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [bad, setBad] = useState("")
  return <><button type="button" className="btn btn--style-primary btn--size-medium" disabled={busy} onClick={async () => { setBusy(true); setBad(""); try { await send(`/shops/${shop}/ask-to-open`, {}); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) } }}>Ask the platform owner to open it</button><Bad>{bad}</Bad></>
}
export function StartShop({ like }: { like: { id: number; name: string }[] }) {
  const [busy, setBusy] = useState(false), [bad, setBad] = useState("")
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const form = new FormData(event.currentTarget), from = Number(form.get("like"))
    setBusy(true); setBad("")
    try { location.assign((await send<{ to: string }>("/setup/start", { name: form.get("name"), ...(from ? { like: from } : {}) })).to) } catch (e) { setBad((e as Error).message); setBusy(false) }
  }
  return <form className="people-form" onSubmit={go}>
    <label>The name customers see <input name="name" required maxLength={80} autoComplete="off" /></label>
    {like.length > 0 && <label>Begin with <select name="like" defaultValue=""><option value="">an empty shop</option>{like.map((s) => <option key={s.id} value={s.id}>{`the look and home page of ${s.name}`}</option>)}</select></label>}
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>{busy ? "One moment…" : "Make the shop"}</button><Bad>{bad}</Bad>
  </form>
}

/** What becomes public, ticked, and one button. Before it is pressed the server has already tried the same and undone it. */
export function PublishAll({ shop, name, at, first, list, done }: { shop: number; name: string; /** When the shop's own draft was changed; null when customers see it already, or it isn't this person's to publish. */ at: string | null; first: boolean; list: Waiting[]; /** Where to go after it. */ done: string }) {
  const can = list.filter((w) => w.may && !w.unfinished), idOf = (w: Waiting) => `${w.kind}${w.id}`
  const [on, setOn] = useState(() => new Set(can.map(idOf))), [own, setOwn] = useState(at !== null), [busy, setBusy] = useState(false), [bad, setBad] = useState(""), [tried, setTried] = useState<{ of: string; bad: string } | null>(null), round = useRef(0)
  const texts = can.filter((w) => on.has(idOf(w))).map(({ kind, id, at }) => ({ kind, id, at })), body = { texts, shop: own ? at : null }, now = JSON.stringify(body), nothing = !texts.length && !body.shop
  useEffect(() => {
    if (nothing) return
    const mine = ++round.current
    const timer = setTimeout(() => void send(`/shops/${shop}/publish-all`, { ...JSON.parse(now), trial: true }).then(() => "", (e: Error) => e.message).then((bad) => { if (round.current === mine) setTried({ of: now, bad }) }), 250)
    return () => clearTimeout(timer)
  }, [now, nothing, shop])
  const knows = tried?.of === now, stops = knows ? tried.bad : ""
  const go = async () => { setBusy(true); setBad(""); try { await send(`/shops/${shop}/publish-all`, body); location.assign(done) } catch (e) { setBad((e as Error).message); setBusy(false) } }
  const tick = (id: string) => setOn((was) => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next })
  return <div className="goes-out">
    <fieldset disabled={busy}><legend>{first ? "This becomes public" : "Choose what becomes public"}</legend><ul>
      {at !== null && <li><label><input type="checkbox" checked={own} disabled={first} onChange={() => setOwn(!own)} /> <span><b>{name}</b> <small>{first ? "The shop itself: its look, words and home page" : "The shop itself: changes to its look, words or settings"}</small></span></label></li>}
      {list.map((w) => { const ok = w.may && !w.unfinished; return <li key={idOf(w)}><label><input type="checkbox" checked={ok && on.has(idOf(w))} disabled={!ok} onChange={() => tick(idOf(w))} /> <span><b>{w.name}</b> <small>{w.what}{w.changed ? ", customers see an older one" : ""}</small></span></label>
        {(w.unfinished || !w.may) && <p className="desk-shop__note">{w.unfinished ?? "Somebody else has to publish this."}</p>} <a href={`/admin/collections/${w.kind}/${w.id}`}>Open<span className="hide"> {w.name}</span></a></li> })}
    </ul></fieldset>
    <p role="status" className={stops ? "desk-bad" : "soft"}>{nothing ? "Tick at least one thing." : !knows ? "Checking whether anything stands in the way…" : stops || "Checked: nothing stands in the way."}</p>
    <button type="button" className="btn btn--style-primary btn--size-medium" disabled={busy || nothing || !knows || Boolean(stops)} onClick={() => void go()}>{busy ? "Publishing…" : first ? "Publish the shop" : `Publish ${texts.length + (body.shop ? 1 : 0) === 1 ? "this" : `these ${texts.length + (body.shop ? 1 : 0)}`}`}</button>
    {bad && bad !== stops && <Bad>{bad}</Bad>}
  </div>
}
