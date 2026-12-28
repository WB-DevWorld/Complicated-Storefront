"use client"
import { type FormEvent, useState } from "react"
import type { Give } from "../businesses"
import { useDo } from "./request-actions"
import { inGroups, wordOf } from "./right-words"
import { send } from "./send"
import { dayOf } from "./when"

/** What somebody who decides about people presses. The back end holds the rules and says in words what it refuses. */
type Now = { owner: boolean; rights: string[]; lastDay: string | null }
const today = () => new Date().toISOString().slice(0, 10)
const chosen = (form: HTMLFormElement) => { const x = new FormData(form); return x.get("as") === "owner" ? { owner: true } : { rights: x.getAll("right").map(String), lastDay: String(x.get("until") ?? "") || null } }

/** Everything, as an owner, or only what is ticked. */
function Choices({ give, now }: { give: Give; now?: Now }) {
  const [owner, setOwner] = useState(now?.owner ?? false)
  return <>
    {give.owner && <fieldset className="choices"><legend>What they may do</legend>
      <label><input type="radio" name="as" value="some" checked={!owner} onChange={() => setOwner(false)} /> Only what I tick</label>
      <label><input type="radio" name="as" value="owner" checked={owner} onChange={() => setOwner(true)} /> <span>Everything, as an owner <small>Also decide about you and the other owners.</small></span></label></fieldset>}
    {!owner && <>{inGroups(give.rights).map((g, _, all) => <fieldset key={g.title} className="choices"><legend>{all.length > 1 || give.owner ? g.title : "What they may do"}</legend>{g.rights.map((r) => <label key={r}><input type="checkbox" name="right" value={r} defaultChecked={now?.rights.includes(r)} /> {wordOf(r)}</label>)}</fieldset>)}
      <label>Last day, if there is one <input type="date" name="until" min={today()} defaultValue={now?.lastDay ?? ""} /><small>Their access ends by itself after that day. Leave it empty for somebody who stays.</small></label></>}
  </>
}

export function ChangeForm({ id, person, give, now }: { id: string; person: string; give: Give; now: Now }) {
  const { go, busy, bad } = useDo("/business/give"), [done, setDone] = useState(false)
  return <form className="people-form" onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); void go({ id, person, holds: chosen(e.currentTarget) }).then(setDone) }}>
    {/* A change gives new boxes, and not a new form: that would forget its "Saved." */}
    <Choices key={`${now.owner} ${now.rights} ${now.lastDay}`} give={give} now={now} /><span className="people-do"><button className="btn btn--size-small" disabled={busy}>Save</button>{done && <span role="status">Saved. It counts at once.</span>}</span>{bad}</form>
}

/** The link shows once: nobody can look it up again, only make a new one. */
export function InviteForm({ id, give, to }: { id: string; give: Give; to: string }) {
  const [made, setMade] = useState<{ link: string; expiresAt: string } | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState("")
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const form = e.currentTarget; setBusy(true); setBad("")
    try { setMade(await send("/business/invite", { id, note: new FormData(form).get("note"), holds: chosen(form) })) } catch (x) { setBad((x as Error).message) } finally { setBusy(false) }
  }
  const copy = (what: string, words: string) => void navigator.clipboard.writeText(words).then(() => setCopied(what), () => setBad("Copying didn’t work. Select the link and copy it by hand."))
  const problem = bad && <span role="alert" className="desk-bad">{bad}</span>
  if (made) return <div className="people-form" role="status">
    <p><b>Send this link to the person yourself.</b> We send no email. It works once, until {dayOf(made.expiresAt)}, and it shows only now. Whoever opens it first gets the access, so send it to that person alone.</p>
    <label>The link <input readOnly value={made.link} onFocus={(e) => e.currentTarget.select()} /></label>
    <span className="people-do"><button type="button" className="btn" onClick={() => copy("message", `You are invited to work for ${to}. Open this link within seven days and sign in with your AccessLobby account: ${made.link}`)}>{copied === "message" ? "Copied" : "Copy with a short message"}</button>
      <button type="button" className="btn btn--style-secondary" onClick={() => copy("link", made.link)}>{copied === "link" ? "Copied" : "Copy only the link"}</button><button type="button" className="btn btn--style-secondary" onClick={() => location.reload()}>Done</button></span>{problem}</div>
  return <form className="people-form" onSubmit={go}>
    <label>Whom it is for <input name="note" maxLength={80} autoComplete="off" placeholder="Ama, new in the office" /><small>Only those who decide about the people here read this.</small></label>
    <Choices give={give} /><span className="people-do"><button className="btn" disabled={busy}>Make an invitation link</button></span>{problem}</form>
}
