"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { areas, isPermission, type Permission, PERMISSIONS, whole } from "../permissions"
import { send } from "./send"

/** A role as a page names it: ready-made ones by their name, a shop's own by its number. */
export type Choice = { role: string; custom: number | null; name: string }
const codeOf = (r: Choice) => (r.custom ? `custom:${r.custom}` : r.role), fromCode = (code: string) => { const [role, custom] = code.split(":"); return { role: role!, ...(custom ? { custom: Number(custom) } : {}) } }

/** A button that asks once more before it does something. */
export function Do({ path, body, label, ask }: { path: string; body: object; label: string; /** Asked first. Left out for something that is undone as easily. */ ask?: string }) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  const go = async () => {
    if (ask && !confirm(ask)) return
    setBusy(true); setBad("")
    try { await send(path, body); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  return <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={go}>{label}</button>{bad && <span role="alert" className="desk-bad">{bad}</span>}</span>
}

export function Invite({ shops, here, roles }: { shops: { id: number; name: string }[]; here: number; roles: Choice[] }) {
  const router = useRouter(), [link, setLink] = useState(""), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false), [code, setCode] = useState(codeOf(roles.find((r) => r.role === "content") ?? roles[0]!)), own = code.startsWith("custom:")
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setBad(""); setLink(""); setCopied(false)
    try {
      const made = await send<{ link: string }>("/people/invite", { ...fromCode(code), note: form.get("note"), shops: shops.length > 1 && !own ? form.getAll("shop").map(Number) : [here] })
      setLink(made.link); router.refresh()
    } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  return <form className="people-form" onSubmit={go}>
    <label>What the person may do <select value={code} onChange={(e) => setCode(e.target.value)}>{roles.map((r) => <option key={codeOf(r)} value={codeOf(r)}>{r.name}</option>)}</select></label>
    {shops.length > 1 && !own && <fieldset><legend>In which shops</legend>{shops.map((s) => <label key={s.id}><input type="checkbox" name="shop" value={s.id} defaultChecked={s.id === here} /> {s.name}</label>)}</fieldset>}
    <label>Whom it is for, as a note to yourself <input name="note" maxLength={80} autoComplete="off" /></label>
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>Make an invitation link</button>
    {bad && <p role="alert" className="desk-bad">{bad}</p>}
    {link && <div role="status" className="people-link">
      <p><b>Send this link to the person yourself.</b> The dashboard sends no email. The link shows only now, works once and for seven days. Whoever opens it first gets the access, so send it to that person alone.</p>
      <p><input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} /> <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => { void navigator.clipboard.writeText(link).then(() => setCopied(true), () => setBad("Copy it by hand, please.")) }}>{copied ? "Copied" : "Copy"}</button></p>
    </div>}
  </form>
}

/** Another role for somebody who works here. More than one is possible: what they may do adds up. */
export function ChangeRole({ staff, shop, name, has, roles }: { staff: number; shop: number; name: string; has: Choice[]; roles: Choice[] }) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [open, setOpen] = useState(false)
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const chosen = new FormData(event.currentTarget).getAll("role").map((x) => fromCode(String(x)))
    setBusy(true); setBad("")
    try { await send("/people/role", { staff, shop, roles: chosen }); setOpen(false); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  if (!open) return <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => setOpen(true)}>Change role</button>
  return <form className="people-form" onSubmit={go}>
    <fieldset><legend>What {name} may do</legend>{roles.map((r) => <label key={codeOf(r)}><input type="checkbox" name="role" value={codeOf(r)} defaultChecked={has.some((h) => codeOf(h) === codeOf(r))} /> {r.name}</label>)}</fieldset>
    <span className="people-do"><button className="btn btn--style-primary btn--size-small" disabled={busy}>Save</button><button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => setOpen(false)}>Cancel</button></span>
    {bad && <p role="alert" className="desk-bad">{bad}</p>}
  </form>
}

/** Makes a role, or changes one. A box that comes along with another is ticked by itself. */
export function RoleForm({ shop, able, role, label }: { shop: number; /** What this person may do here. Nobody gives more than that. */ able: Permission[]; role?: Choice & { may: readonly Permission[] }; label: string }) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [open, setOpen] = useState(false), [ticked, setTicked] = useState<Permission[]>([...(role?.may ?? [])])
  const all = whole(ticked), brought = (p: Permission) => all.includes(p) && whole(ticked.filter((x) => x !== p)).includes(p)
  const go = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const name = new FormData(event.currentTarget).get("name")
    setBusy(true); setBad("")
    try { await send("/roles/save", { shop, name, permissions: all, ...(role ? (role.custom ? { id: role.custom } : { base: role.role }) : {}) }); setOpen(false); if (!role) setTicked([]); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  if (!open) return <button type="button" className={`btn btn--style-${role ? "secondary btn--size-small" : "primary btn--size-medium"}`} onClick={() => setOpen(true)}>{label}</button>
  return <form className="people-form role-form" onSubmit={go}>
    <label>Name of the role <input name="name" required maxLength={40} defaultValue={role?.name} autoComplete="off" /></label>
    {areas().map(([area, list]) => <fieldset key={area}><legend>{area}</legend>{list.map((p) => <label key={p}><input type="checkbox" checked={all.includes(p)} disabled={!able.includes(p) || brought(p)} onChange={(e) => { const on = e.currentTarget.checked; setTicked((t) => (on ? [...t, p] : t.filter((x) => x !== p)).filter(isPermission)) }} /> {PERMISSIONS[p][1]}</label>)}</fieldset>)}
    <p className="soft">A grey box comes along with another one, or is something you may not do yourself.</p>
    <span className="people-do"><button className="btn btn--style-primary btn--size-small" disabled={busy || !all.length}>Save the role</button><button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => setOpen(false)}>Cancel</button></span>
    {bad && <p role="alert" className="desk-bad">{bad}</p>}
  </form>
}
