"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useState, useSyncExternalStore } from "react"
import { ALL, areas, isPermission, type Permission, PERMISSIONS, whole } from "../permissions"
import { Areas } from "./areas"
import { send } from "./send"

/** A role as a page names it: `code` is `manager` for a ready-made one, `custom:12` for a shop's own. */
export type Choice = { code: string; name: string; say: string; may: readonly Permission[] }
const today = () => new Date().toISOString().slice(0, 10)
const fromCode = (code: string) => { const [role, custom] = code.split(":"); return { role: role!, ...(custom ? { custom: Number(custom) } : {}) } }
const never = () => () => {}
/** False until the page's script has taken over. Before that a click would do nothing, and a form would send itself with its words in the address. */
const useAwake = () => useSyncExternalStore(never, () => true, () => false)
/** Sends something, and keeps what a button or form needs to show about it. */
function useSend() {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), awake = useAwake()
  return { bad, setBad, busy: busy || !awake, go: async <T,>(path: string, body: object, then?: (answer: T) => void, to?: string) => {
    setBusy(true); setBad("")
    try { const answer = await send<T>(path, body); then?.(answer); if (to) router.push(to); router.refresh() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  } }
}
const Bad = ({ children }: { children: string }) => (children ? <p role="alert" className="desk-bad">{children}</p> : null)

/** A button that asks once more before it does something. */
export function Do({ path, body, label, ask, to }: { path: string; body: object; label: string; /** Asked first. Left out for something that is undone as easily. */ ask?: string; /** Where to go after it. */ to?: string }) {
  const { bad, busy, go } = useSend()
  return <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => { if (!ask || confirm(ask)) void go(path, body, undefined, to) }}>{label}</button>{bad && <span role="alert" className="desk-bad">{bad}</span>}</span>
}

const LastDay = ({ value, most, owner }: { value?: string | null; /** The last day of the person who gives it. */ most: string | null; owner: boolean }) => <label>Last day here{most ? "" : ", if there is one"} <input type="date" name="until" defaultValue={value?.slice(0, 10)} min={today()} max={most?.slice(0, 10)} disabled={owner} required={Boolean(most) && !owner} />
  <small>{owner ? "An owner has no last day." : most ? "Your own work here has a last day, so theirs can’t be later." : "For somebody who helps for a while. Their access ends by itself after that day. Leave it empty for a colleague who stays."}</small></label>

export function Invite({ shops, here, roles, most }: { shops: { id: number; name: string }[]; here: number; roles: Choice[]; most: string | null }) {
  const { bad, setBad, busy, go } = useSend(), [made, setMade] = useState<{ link: string; to: string; as: string } | null>(null), [copied, setCopied] = useState("")
  const [code, setCode] = useState((roles.find((r) => r.code === "content") ?? roles[0]!).code), role = roles.find((r) => r.code === code) ?? roles[0]!, own = code.startsWith("custom:")
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget), ids = shops.length > 1 && !own ? form.getAll("shop").map(Number) : [here]
    setMade(null); setCopied("")
    void go<{ link: string }>("/people/invite", { ...fromCode(code), note: form.get("note"), until: form.get("until") || null, shops: ids }, ({ link }) => setMade({ link, as: role.name, to: new Intl.ListFormat("en").format(shops.filter((s) => ids.includes(s.id)).map((s) => s.name)) }))
  }
  const copy = (what: string, words: string) => void navigator.clipboard.writeText(words).then(() => setCopied(what), () => setBad("Copying didn’t work. Select the link and copy it by hand."))
  return <form className="people-form" onSubmit={save}>
    <label>Whom it is for, as a note to yourself <input name="note" maxLength={80} autoComplete="off" placeholder="Ama, new in the office" /></label>
    <label>Their role <select value={code} onChange={(e) => setCode(e.target.value)}>{roles.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select></label>
    <div className="people-says"><p className="soft">{role.say}</p><Areas may={role.may} /></div>
    {shops.length > 1 && !own && <fieldset><legend>In which shops</legend>{shops.map((s) => <label key={s.id}><input type="checkbox" name="shop" value={s.id} defaultChecked={s.id === here} /> {s.name}</label>)}</fieldset>}
    <LastDay key={code === "owner" ? "owner" : "other"} most={most} owner={code === "owner"} />
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>Make an invitation link</button>
    <Bad>{bad}</Bad>
    {made && <div role="status" className="people-link">
      <p><b>Send this link to the person yourself.</b> The dashboard sends no email. The link shows only now, works once and for seven days. Whoever accepts it first gets the access, so send it to that person alone.</p>
      <input readOnly value={made.link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} />
      <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-small" onClick={() => copy("message", `You are invited to work on ${made.to} as ${made.as.toLowerCase()}. Open this link within seven days and sign in with your AccessLobby account: ${made.link}`)}>{copied === "message" ? "Copied" : "Copy with a short message"}</button>
        <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => copy("link", made.link)}>{copied === "link" ? "Copied" : "Copy only the link"}</button></span>
    </div>}
  </form>
}

/** The roles and the last day of somebody who works here. More than one role is possible: what they may do adds up. */
export function ChangeRole({ staff, shop, name, has, roles, until, most }: { staff: number; shop: number; name: string; has: string[]; roles: Choice[]; until: string | null; most: string | null }) {
  const { bad, busy, go } = useSend(), [chosen, setChosen] = useState(has), [done, setDone] = useState(false)
  // What the person has now stands on top, so that a long list never hides it.
  const list = [...roles].sort((a, b) => Number(has.includes(b.code)) - Number(has.includes(a.code)))
  const may = whole(roles.filter((r) => chosen.includes(r.code)).flatMap((r) => r.may)), gave = whole(roles.filter((r) => has.includes(r.code)).flatMap((r) => r.may))
  const more = may.filter((p) => !gave.includes(p)), less = gave.filter((p) => !may.includes(p))
  const save = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); void go("/people/role", { staff, shop, roles: chosen.map(fromCode), until: new FormData(event.currentTarget).get("until") || null }, () => setDone(true)) }
  return <form className="people-form" onSubmit={save} onChange={() => setDone(false)}>
    <fieldset className="people-roles"><legend>Roles of {name}</legend>{list.map((r) => <label key={r.code}><input type="checkbox" checked={chosen.includes(r.code)} onChange={(e) => { const on = e.currentTarget.checked; setChosen((now) => (on ? [...now, r.code] : now.filter((x) => x !== r.code))) }} /> <span><b>{r.name}</b> <small>{r.say}</small></span></label>)}</fieldset>
    <LastDay key={chosen.includes("owner") ? "owner" : "other"} value={until} most={most} owner={chosen.includes("owner")} />
    {(more.length > 0 || less.length > 0) && <div className="people-says" role="status">
      {more.length > 0 && <><b>{name} may then also:</b><ul className="gains">{more.map((p) => <li key={p}>{PERMISSIONS[p][1]}</li>)}</ul></>}
      {less.length > 0 && <><b>And no longer:</b><ul className="loses">{less.map((p) => <li key={p}>{PERMISSIONS[p][1]}</li>)}</ul></>}</div>}
    <span className="people-do"><button className="btn btn--style-primary btn--size-small" disabled={busy || !chosen.length}>Save</button>{!chosen.length ? <small>Choose at least one role. To end the access, use Remove.</small> : done && <small role="status">Saved. It counts from the next click.</small>}</span>
    <Bad>{bad}</Bad>
  </form>
}

type Edited = { /** Empty for a new role. */ code: string; name: string; may: readonly Permission[]; on: string | null }
/** Makes a role, or changes one. A box that comes along with another, or from the role below, is ticked by itself. */
export function RoleForm({ shop, able, role, below, users, back, start, without = [] }: { shop: number; /** What means nothing in this shop, so nobody is asked about it. What the role has of it stays. */ without?: readonly Permission[]; /** What this person may do here. Nobody gives more than that. */ able: Permission[]; role?: Edited; /** The roles it can build on. */ below: Choice[]; /** How many people have it, also through a role that builds on it. */ users: number; back: string; /** What a new role starts from. */ start?: string }) {
  const { bad, busy, go } = useSend(), [ticked, setTicked] = useState<Permission[]>([...(role?.may ?? [])]), [on, setOn] = useState(role?.on ?? start ?? ""), own = !role || role.code.startsWith("custom:")
  const under = below.find((r) => r.code === on), from = under?.may ?? [], all = whole([...ticked, ...from]), brought = (p: Permission) => !from.includes(p) && all.includes(p) && whole([...ticked.filter((x) => x !== p), ...from]).includes(p)
  const set = (list: Permission[], yes: boolean) => setTicked((t) => (yes ? [...new Set([...t, ...list])] : t.filter((x) => !list.includes(x))).filter(isPermission))
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // Only what comes on top goes along, so that a role below which loses something takes it from here too.
    const top = all.filter((p) => !from.includes(p)), id = role && fromCode(role.code)
    void go("/roles/save", { shop, name: new FormData(event.currentTarget).get("name"), permissions: top, ...(own ? { on: on || null } : {}), ...(id ? (id.custom ? { id: id.custom } : { base: id.role }) : {}) }, undefined, back)
  }
  return <form className="people-form role-form" onSubmit={save}>
    <div className="role-form__top"><label>Name of the role <input name="name" required maxLength={40} defaultValue={role?.name} autoComplete="off" placeholder="Weekend team" /></label>
      {own && <label>Builds on <select value={on} onChange={(e) => { setOn(e.target.value) }}><option value="">Nothing: it stands by itself</option>{below.map((r) => <option key={r.code} value={r.code}>{r.name}</option>)}</select>
        <small>{under ? `It may do all that “${under.name}” may, and follows it when that role changes. Tick what comes on top.` : "Choose a role to start from, and this one follows it when it changes."}</small></label>}</div>
    <div className="role-areas">{areas(without).map(([area, list]) => { const free = list.filter((p) => able.includes(p) && !from.includes(p)), full = free.length > 0 && free.every((p) => all.includes(p))
      return <fieldset key={area}><legend>{area}</legend>
        {free.length > 1 && <button type="button" className="role-all" onClick={() => set(free, !full)}>{full ? "None" : "All"}<span className="unseen"> of {area}</span></button>}
        {list.map((p) => { const why = from.includes(p) ? `from ${under!.name}` : !able.includes(p) ? "you may not do this yourself" : brought(p) ? "comes along with another" : ""
          return <label key={p} data-why={why ? "" : undefined}><input type="checkbox" checked={all.includes(p)} disabled={Boolean(why)} onChange={(e) => set([p], e.currentTarget.checked)} /> <span>{PERMISSIONS[p][1]}{why && <small> ({why})</small>}</span></label> })}</fieldset> })}</div>
    <Bad>{bad}</Bad>
    <div className="role-form__end"><button className="btn btn--style-primary btn--size-medium" disabled={busy || !all.length}>Save the role</button><a className="btn btn--style-secondary btn--size-medium" href={back}>Cancel</a>
      <span aria-live="polite">{all.filter((p) => !without.includes(p)).length} of {ALL.length - without.length} things{users > 0 && <>. <b>{users === 1 ? "1 person has" : `${users} people have`} this role, and the change counts for them at once.</b></>}</span></div>
  </form>
}
