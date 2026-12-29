"use client"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { useAwake } from "./awake"
import { useDo } from "./request-actions"
import { send } from "./send"
import { dayOf } from "./when"

/** What staff press on the page of businesses that ask to join. The server decides about each (joining.ts). */
export function Takes({ path, now, sell, store }: { path: string; now: { sell: boolean; store: boolean }; /** Why it can't be used in this shop, or nothing. */ sell?: string; store?: string }) {
  // What was ticked last, and not what the page was opened with: until it is loaded again, a second tick would undo the first.
  const { go, busy, bad } = useDo(path), [is, setIs] = useState(now), change = async (next: typeof now) => { setIs(next); if (!await go(next)) setIs(is) }
  const tick = (key: "sell" | "store", name: string, not?: string) => <label><input type="checkbox" checked={is[key]} disabled={busy || (Boolean(not) && !is[key])} onChange={(e) => void change({ ...is, [key]: e.target.checked })} /> <span>{name}{not && <><br /><small className="soft">{not}</small></>}</span></label>
  return <div className="people-form"><fieldset><legend>Businesses may ask</legend>{tick("sell", "To sell in this shop", sell)}{tick("store", "To open a store of their own", store)}</fieldset>{bad}</div>
}

export function SayYes({ path, id, label, email, same = [], again }: { path: string; id: number; label: string; email: string; /** Companies that are here already under this name. */ same?: { id: number; words: string }[]; /** There was a yes before, and its link is lost. */ again?: boolean }) {
  const router = useRouter(), awake = useAwake(), [made, setMade] = useState<{ link: string; expiresAt: string } | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false)
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const brand = new FormData(e.currentTarget).get("brand"); setBusy(true); setBad("")
    try { setMade(await send(path, { id, ...(brand ? { brand: brand === "new" ? "new" : Number(brand) } : {}) })) } catch (x) { setBad((x as Error).message); if ((x as { status?: number }).status === 409) router.refresh() } finally { setBusy(false) }
  }
  if (made) return <div className="people-form" role="status">
    <label>Send this link to {email} yourself <input readOnly value={made.link} onFocus={(e) => e.currentTarget.select()} /></label>
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" onClick={() => void navigator.clipboard.writeText(made.link).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy the link"}</button><button type="button" className="btn btn--style-secondary btn--size-medium" onClick={() => { setMade(null); setCopied(false); router.refresh() }}>Done</button></span>
    <p className="soft">Nothing was emailed. The link works once, until {dayOf(made.expiresAt)}, and it shows only now.</p></div>
  return <form className="people-form" onSubmit={go}>
    {same.length > 0 && <fieldset><legend>A company with this name is here already</legend>{same.map((b) => <label key={b.id}><input type="radio" name="brand" value={b.id} required /> <span>It is this one: {b.words}</span></label>)}<label><input type="radio" name="brand" value="new" required /> <span>It is another company</span></label></fieldset>}
    <span className="people-do"><button className={`btn btn--style-${again ? "secondary" : "primary"} btn--size-medium`} disabled={busy || !awake}>{label}</button></span>{bad && <span role="alert" className="desk-bad">{bad}</span>}</form>
}
