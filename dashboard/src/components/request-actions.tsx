"use client"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { MESSAGE, type Stage as Step, STAGES, type WayBack, WAYS_BACK } from "@/settings/support"
import { STAGE, WAY_BACK } from "./request-words"
import { send } from "./send"

/** What staff press on the page of one request. The server decides about each (requests.ts). */
export function useDo(path: string) {
  const router = useRouter(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  const go = async (body: object, to?: string) => {
    setBusy(true); setBad("")
    try { await send(path, body); if (to) router.push(to); else router.refresh(); return true } catch (e) { setBad((e as Error).message); return false } finally { setBusy(false) }
  }
  return { go, busy, bad: bad && <span role="alert" className="desk-bad">{bad}</span> }
}
export function Button({ path, body, label, ask, to }: { path: string; body: object; label: string; /** Asked first, before something that can't be undone. */ ask?: string; /** Where to go afterwards. */ to?: string }) {
  const { go, busy, bad } = useDo(path)
  return <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy} onClick={() => { if (!ask || confirm(ask)) void go(body, to) }}>{label}</button>{bad}</span>
}
export function Answer({ path, seen, ready, email, whatsapp, language }: { path: string; /** The last message on this page. The server refuses when a newer one came in. */ seen: number; ready: { id: number; name: string; words: string }[]; email: boolean; whatsapp: string | null; language: string }) {
  const { go, busy, bad } = useDo(path), [words, setWords] = useState(""), box = useRef<HTMLTextAreaElement>(null), empty = busy || !words.trim()
  const put = (id: string) => { const a = ready.find((x) => String(x.id) === id); if (a) { setWords((w) => (w.trim() ? `${w.trimEnd()}\n\n${a.words}` : a.words)); box.current?.focus() } }
  const say = async (body: object) => { if (await go({ ...body, words })) setWords("") }
  return <div className="people-form talk__answer">
    {ready.length > 0 && <label>Put in a ready-made answer <select value="" onChange={(e) => put(e.target.value)}><option value="">Choose one</option>{ready.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
    <label>Your words. The customer reads {language}. <textarea ref={box} rows={7} maxLength={MESSAGE} value={words} onChange={(e) => setWords(e.target.value)} /></label>
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" disabled={empty} onClick={() => void say({ do: "answer", seen })}>Send answer</button>
      <button type="button" className="btn btn--style-secondary btn--size-medium" disabled={empty} onClick={() => void say({ do: "answer", seen, close: true })}>Send and close</button>
      <button type="button" className="btn btn--style-secondary btn--size-medium" disabled={empty} onClick={() => void say({ do: "note" })}>Keep as a note for staff</button></span>
    {bad}
    <p className="soft">{email ? "The customer gets the answer by email, and sees it on the private page of this question. A note is never shown to the customer." : "This customer gave no email address. The answer shows on the private page of this question, and nobody tells them: call or write to them too."}</p>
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
