"use client"
import { sure } from "./sure"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { MESSAGE, type Stage as Step, STAGES, type WayBack, WAYS_BACK } from "@/settings/support"
import { useAwake } from "./awake"
import { STAGE, WAY_BACK } from "./request-words"
import { send } from "./send"

/** What staff press on the page of one request. The server decides about each (requests.ts). */
export function useDo(path: string) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), awake = useAwake()
  const go = async (body: object, to?: string, /** What was answered instead, or nothing when no answer came. */ failed?: (status?: number) => void) => {
    setBusy(true); setBad("")
    try { await send(path, body); if (to) router.push(to); else router.refresh(); return true } catch (e) {
      setBad((e as Error).message); failed?.((e as { status?: number }).status)
      // Somebody else was faster. What they did shows at once, and what was typed here stays.
      if ((e as { status?: number }).status === 409) router.refresh()
      return false
    } finally { setBusy(false) }
  }
  return { go, busy: busy || !awake, bad: bad && <span role="alert" className="desk-bad">{bad}</span> }
}
/** Why the buttons before it are grey. It keeps its room when it goes, so that nothing moves under a finger. */
export const Why = ({ when, children }: { when: boolean; children: string }) => <small className="soft" style={when ? undefined : { visibility: "hidden" }}>{children}</small>
export function Button({ path, body, label, ask, to, first }: { path: string; body: object; label: string; /** The one next thing on this page. */ first?: boolean; /** Asked first, before something that can't be undone. */ ask?: string; /** Where to go afterwards. */ to?: string }) {
  const { go, busy, bad } = useDo(path)
  return <span className="people-do"><button type="button" className={`btn btn--style-${first ? "primary btn--size-medium" : "secondary btn--size-small"}`} disabled={busy} onClick={async () => { if (!ask || await sure(ask)) void go(body, to) }}>{label}</button>{bad}</span>
}
/**
 * What somebody is writing, kept in this tab of the browser until it is sent, so that going to look at the
 * order, or loading the page again, loses nothing. Only this tab, and only for this person.
 */
export function useDraft(key: string) {
  const [words, setWords] = useState("")
  useEffect(() => { try { const kept = sessionStorage.getItem(key); if (kept) setWords(kept) } catch { /* A browser that keeps nothing. */ } }, [key])
  return [words, (next: string) => { setWords(next); try { if (next) sessionStorage.setItem(key, next); else sessionStorage.removeItem(key) } catch { /* the same */ } }] as const
}
export function Answer({ path, seen, ready, email, whatsapp, language, me, next, last, side }: { path: string; me: number; /** Where to go once it is sent. */ next: string; /** This is the last word: closing comes first. */ last?: boolean; /** Writing isn't the next step here, so its buttons stand back. */ side?: boolean; /** The last message on this page. The server refuses when a newer one came in. */ seen: number; ready: { id: number; name: string; words: string }[]; email: boolean; whatsapp: string | null; language: string }) {
  const { go, busy, bad } = useDo(path), [words, setWords] = useDraft(`answer|${me}|${path}`), box = useRef<HTMLTextAreaElement>(null), empty = busy || !words.trim()
  const put = (id: string) => { const a = ready.find((x) => String(x.id) === id); if (a) { setWords(words.trim() ? `${words.trimEnd()}\n\n${a.words}` : a.words); box.current?.focus() } }
  const say = async (body: object, to?: string) => { if (await go({ ...body, words }, to)) setWords("") }
  return <div className="people-form talk__answer">
    {ready.length > 0 && <label>Put in a ready-made answer <select value="" onChange={(e) => put(e.target.value)}><option value="">Choose one</option>{ready.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    <label>Your words. The customer reads {language}. <textarea ref={box} rows={7} maxLength={MESSAGE} value={words} onChange={(e) => setWords(e.target.value)} /></label>
    <span className="people-do">{(last ? [true, false] : [false, true]).map((close, i) => <button key={String(close)} type="button" className={`btn btn--style-${i || side ? "secondary" : "primary"} btn--size-medium`} disabled={empty} onClick={() => void say({ do: "answer", seen, ...(close ? { close } : {}) }, next)}>{close ? "Send and close" : "Send answer"}</button>)}
      <button type="button" className="btn btn--style-secondary btn--size-medium" disabled={empty} onClick={() => void say({ do: "note" })}>Keep as a note for staff</button><Why when={!words.trim()}>Write your words first.</Why></span>
    {bad}
    <p className="soft">{email ? "The customer gets the answer by email, and sees it on the private page of this question. A note is never shown to the customer. What you write here is kept in this tab until you send it." : "This customer gave no email address. The answer shows on the private page of this question, and nobody tells them: call or write to them too."}</p>
    {!email && whatsapp && words.trim() && <p><a href={`https://wa.me/${whatsapp}?${new URLSearchParams({ text: words.trim() })}`} target="_blank" rel="noreferrer">Open WhatsApp with these words</a></p>}
  </div>
}
export function Give({ path, now, staff, me }: { path: string; now: number | null; staff: { id: number; name: string }[]; me: number }) {
  const { go, busy, bad } = useDo(path)
  return <div className="people-form"><label>Answered by <select value={now ?? ""} disabled={busy} onChange={(e) => void go({ do: "give", to: e.target.value ? Number(e.target.value) : null })}><option value="">Nobody yet</option>
    {now !== null && !staff.some((s) => s.id === now) && <option value={now}>Somebody else</option>}{staff.map((s) => <option key={s.id} value={s.id}>{s.name}{s.id === me ? " (you)" : ""}</option>)}</select></label>{bad}</div>
}
export function Stage({ path, now, agreed, back, may }: { path: string; now: Step; /** Whether staff said yes, now or on the way here. */ agreed: boolean; back: WayBack | null; may: boolean }) {
  const { go, busy, bad } = useDo(path)
  return <div className="people-form"><label>How far it is <select value={now} disabled={busy || !may} onChange={(e) => void go({ do: "stage", to: e.target.value })}>{STAGES.map((s) => <option key={s} value={s}>{STAGE[s]}</option>)}</select></label>
    {agreed && <label>How the goods come back <select value={back ?? ""} disabled={busy || !may} onChange={(e) => void go({ do: "back", by: e.target.value })}><option value="" disabled>Not said yet</option>{WAYS_BACK.map((b) => <option key={b} value={b}>{WAY_BACK[b]}</option>)}</select></label>}{bad}</div>
}
/** Yes or no to a return. With a yes, also how the goods come back, so that nobody has to ask again. */
export function Decide({ path }: { path: string }) {
  const { go, busy, bad } = useDo(path), button = (label: string, body: object, first?: boolean) => <button type="button" className={`btn btn--style-${first ? "primary" : "secondary"} btn--size-medium`} disabled={busy} onClick={() => void go({ do: "stage", ...body })}>{label}</button>
  return <span className="people-do">{button("Agree: the customer brings it", { to: "agreed", by: "brought" }, true)}{button("Agree: we collect it", { to: "agreed", by: "collected" })}{button("Refuse", { to: "refused" })}{bad}</span>
}
