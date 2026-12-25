"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import type { Role } from "../access"
import { send } from "./send"

const ROLES: [Role, string][] = [["editor", "Editor: saves drafts"], ["publisher", "Publisher: also publishes"], ["orders", "Order staff: sees orders and customers only"], ["owner", "Brand owner: runs the shop"]]

/** A button that asks once more before it does something. */
export function Do({ path, body, label, ask }: { path: string; body: object; label: string; ask: string }) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  const go = async () => {
    if (!confirm(ask)) return
    setBusy(true); setBad("")
    try { await send(path, body); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  return <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={go}>{label}</button>{bad && <span role="alert" className="desk-bad">{bad}</span>}</span>
}

export function Invite({ shops, here }: { shops: { id: number; name: string }[]; here: number }) {
  const router = useRouter(), [link, setLink] = useState(""), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false)
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setBad(""); setLink(""); setCopied(false)
    try {
      const made = await send<{ link: string }>("/people/invite", { role: form.get("role"), note: form.get("note"), shops: shops.length > 1 ? form.getAll("shop").map(Number) : [here] })
      setLink(made.link); router.refresh()
    } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  return <form className="people-form" onSubmit={go}>
    <label>What the person may do <select name="role" defaultValue="editor">{ROLES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
    {shops.length > 1 && <fieldset><legend>In which shops</legend>{shops.map((s) => <label key={s.id}><input type="checkbox" name="shop" value={s.id} defaultChecked={s.id === here} /> {s.name}</label>)}</fieldset>}
    <label>Whom it is for, as a note to yourself <input name="note" maxLength={80} autoComplete="off" /></label>
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>Make an invitation link</button>
    {bad && <p role="alert" className="desk-bad">{bad}</p>}
    {link && <div role="status" className="people-link">
      <p><b>Send this link to the person yourself.</b> The dashboard sends no email. The link shows only now, works once and for seven days. Whoever opens it first gets the access, so send it to that person alone.</p>
      <p><input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} /> <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => { void navigator.clipboard.writeText(link).then(() => setCopied(true), () => setBad("Copy it by hand, please.")) }}>{copied ? "Copied" : "Copy"}</button></p>
    </div>}
  </form>
}
