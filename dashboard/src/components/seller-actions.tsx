"use client"
import { sure } from "./sure"
import { useRouter } from "next/navigation"
import { type FormEvent, Fragment, useState } from "react"
import type { Settings } from "../sellers"
import { useAwake } from "./awake"
import { REFUSED } from "./seller-words"
import { useDo } from "./request-actions"
import { send } from "./send"
import { dayOf } from "./when"
import { minorFrom } from "@/lib/typed-money"

/** What staff press under Sellers. The back end holds the rules and says in words what it refuses. */
const typed = (form: HTMLFormElement, name: string) => String(new FormData(form).get(name) ?? "")
/** Percent as people write it, in hundredths. What is no number, or too fine, the back end refuses. */
const hundredths = (x: string) => Number((Number(x.replace(",", ".")) * 100).toFixed(6))

/** The link shows once: nobody can look it up again, only make a new one. */
export function Invite({ path, what, label }: { path: string; what: string; label: string }) {
  const [made, setMade] = useState<{ link: string; expiresAt: string } | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false), awake = useAwake()
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const note = typed(e.currentTarget, "note"); setBusy(true); setBad("")
    try { setMade(await send(path, { note })) } catch (x) { setBad((x as Error).message) } finally { setBusy(false) }
  }
  if (made) return <div className="people-form" role="status">
    <label>Send this link to {what} <input readOnly value={made.link} onFocus={(e) => e.currentTarget.select()} /></label>
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" onClick={() => void navigator.clipboard.writeText(made.link).then(() => setCopied(true), () => {})}>{copied ? "Copied" : "Copy the link"}</button><button type="button" className="btn btn--style-secondary btn--size-medium" onClick={() => { setMade(null); setCopied(false); location.reload() }}>Done</button></span>
    <p className="soft">It works once, until {dayOf(made.expiresAt)}, and it shows only now. Whoever has it can use it, so send it to this one person.</p></div>
  return <form className="people-form" onSubmit={go}>
    <label>For whom <input name="note" maxLength={80} placeholder="Ama from the market" /><small className="soft">Only you and your colleagues read this, to tell open invitations apart.</small></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy || !awake}>{label}</button></span>{bad && <span role="alert" className="desk-bad">{bad}</span>}</form>
}

/** One decision that needs a reason. The box opens first, so that nobody presses it by accident. */
export function WithReason({ path, body, label, say, warn }: { path: string; body: object; label: string; say: string; warn?: string }) {
  const { go, busy, bad } = useDo(path)
  return <details className="seller-why"><summary>{label}</summary><form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ ...body, reason: typed(e.currentTarget, "reason") }) }}>
    {warn && <p className="desk-bad">{warn}</p>}
    <label>{say} <textarea name="reason" rows={3} maxLength={1000} required /><small className="soft">The seller reads this.</small></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-small" disabled={busy}>{label}</button></span>{bad}</form></details>
}

/** Money as people write it, in whole minor units. What is no amount, the back end refuses. */
const minor = (x: string, digits: number) => minorFrom(x, digits) ?? NaN
type Send = { path: string; body: object }
/** One box of words, for a dispute. `label` is also the button. */
export function Say({ path, body, name, label, words = "words", first }: Send & { name: string; label: string; words?: string; first?: boolean }) {
  const { go, busy, bad } = useDo(path)
  return <form className="people-form" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; void go({ ...body, [words]: typed(form, words) }).then((ok) => { if (ok) form.reset() }) }}>
    <label>{name} <textarea name={words} rows={3} maxLength={3000} required /></label>
    <span className="people-do"><button className={`btn btn--style-${first ? "primary" : "secondary"} btn--size-medium`} disabled={busy}>{label}</button></span>{bad}</form>
}
/** Goes as soon as it is chosen. The server draws it again, which leaves out where it was taken. */
export function AddPicture({ path }: { path: string }) {
  const router = useRouter(), awake = useAwake(), [bad, setBad] = useState(""), [busy, setBusy] = useState(false)
  async function add(file: File) {
    setBusy(true); setBad("")
    try {
      if (file.size > 15_000_000) throw new Error("This picture is too large. 15 MB is the most.")
      const answer = await fetch(path, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file }).catch(() => { throw new Error("No connection. Please try again.") })
      if (!answer.ok) throw new Error((await answer.json().catch(() => null) as { errors?: { message?: string }[] } | null)?.errors?.[0]?.message ?? "This picture didn’t come through. Please try again.")
      router.refresh()
    } catch (e) { setBad((e as Error).message) } finally { setBusy(false) }
  }
  return <div className="people-form"><label>Add a picture <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif" disabled={!awake || busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void add(file) }} /><small className="soft">{busy ? "It is on its way…" : "Six at most."}</small></label>{bad && <span role="alert" className="desk-bad">{bad}</span>}</div>
}
/** An amount and why. Staff decide with it, and a seller offers. */
export function Amount({ path, body, most, digits, currency, name, why, words, label, ask, needed }: Send & { most: number; digits: number; currency: string; name: string; why: string; words: string; label: string; ask: string; needed?: boolean }) {
  const { go, busy, bad } = useDo(path)
  return <form className="people-form" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, amount = typed(form, "amount"), n = minor(amount, digits); /* Said as it was read, so that a slip shows. */ if (await sure(ask.replace("%", `${currency} ${Number.isNaN(n) ? amount : (n / 10 ** digits).toFixed(digits)}`))) void go({ ...body, amount: n, [words]: typed(form, words) }) }}>
    <label>{name}, in {currency} <input name="amount" inputMode="decimal" autoComplete="off" required /><small className="soft">At most {(most / 10 ** digits).toFixed(digits)}</small></label>
    <label>{why} <textarea name={words} rows={3} maxLength={3000} required={needed} /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>{label}</button></span>{bad}</form>
}
/** Whether everybody may read this. `text` goes along, so that nobody lets through what they haven't seen. */
export function Refuse({ path, body }: Send) {
  const { go, busy, bad } = useDo(path)
  return <div className="people-form"><label>Don’t show it, because <select value="" disabled={busy} onChange={(e) => void go({ ...body, reason: e.target.value })}><option value="" disabled>Choose why</option>{Object.entries(REFUSED).map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select></label>{bad}</div>
}

const OFFER = { commission: "Commission of the store, in percent", payout_days: "Days from delivery until the money is paid out", new_payout_days: "The same while the seller is new" } as const
const LIMITS = { new_days: "For how many days a seller is new", new_offers: "Offers at the same time while new", new_orders: "Paid orders not sent yet while new", dispute_days: "Days after delivery to open a dispute", answer_days: "Days a seller has to answer a dispute", appeal_days: "Days to ask the platform to look at a decision again" } as const
export function OfferForm({ path, now }: { path: string; now: Omit<Settings, "platform_inbox"> }) {
  const { go, busy, bad } = useDo(path), [done, setDone] = useState(false)
  const box = (key: keyof typeof OFFER | keyof typeof LIMITS, name: string) => <label key={key}>{name} <input name={key} inputMode="decimal" autoComplete="off" required defaultValue={key === "commission" ? (now.commission === null ? "" : now.commission / 100) : now[key]} /></label>
  return <form className="people-form" onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget
    void go({ commission: hundredths(typed(form, "commission")), ...Object.fromEntries([...Object.keys(OFFER).slice(1), ...Object.keys(LIMITS)].map((k) => [k, Number(typed(form, k))])) }).then(setDone) }}>
    {/* New figures give new boxes, and not a new form: that would forget its "Saved." */}
    <Fragment key={JSON.stringify(now)}>{Object.entries(OFFER).map(([k, name]) => box(k as keyof typeof OFFER, name))}{Object.entries(LIMITS).map(([k, name]) => box(k as keyof typeof LIMITS, name))}</Fragment>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Save</button>{done && <span role="status">Saved.</span>}</span>{bad}</form>
}
/** Only the platform owner sees this. */
export function PlatformForm({ path, now }: { path: string; now: Omit<Settings, "platform_inbox"> }) {
  const { go, busy, bad } = useDo(path)
  const choose = (key: "checked_by" | "judged_by", name: string) => <label>{name} <select value={now[key]} disabled={busy} onChange={(e) => void go({ [key]: e.target.value })}><option value="store">The store. The platform can overrule it</option><option value="platform">Only the platform</option></select></label>
  const tick = (key: "open" | "trial" | "emails", name: string, more: string) => <label><input type="checkbox" checked={now[key]} disabled={busy} onChange={(e) => void go({ [key]: e.target.checked })} /> <span>{name}<br /><small className="soft">{more}</small></span></label>
  return <div className="people-form"><fieldset><legend>This store</legend>{tick("open", "New sellers can be invited", "Off: whoever sells here stays, and nobody new comes in.")}{tick("trial", "A trial with sellers we know", "Terms that no lawyer has checked are then enough. Never for a store that is open to everybody.")}{tick("emails", "Sellers get emails", "About a new or cancelled order, a return and a payout. What happened before you switch this on is never told.")}</fieldset>
    {choose("checked_by", "Who checks new sellers")}{choose("judged_by", "Who judges disputes")}{bad}</div>
}
/** Where staff are told what waits for them. An empty box ends it. */
export function InboxForm({ path, which, now, name }: { path: string; which: "store_inbox" | "platform_inbox"; now: string | null; name: string }) {
  const { go, busy, bad } = useDo(path), [done, setDone] = useState(false)
  return <form className="people-form" onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); void go({ [which]: typed(e.currentTarget, which) }).then(setDone) }}>
    <label>{name} <input key={now} name={which} type="email" autoComplete="off" maxLength={254} defaultValue={now ?? ""} /><small className="soft">Nobody is told while this is empty.</small></label>
    <span className="people-do"><button className="btn btn--style-secondary btn--size-medium" disabled={busy}>Use this address</button>{done && <span role="status">Kept.</span>}</span>{bad}</form>
}
export function TermsForm({ path, words, trial, first }: { path: string; words: string; trial: boolean; first: boolean }) {
  const { go, busy, bad } = useDo(path), [lawyer, setLawyer] = useState(false), [done, setDone] = useState(false)
  return <form className="people-form seller-terms" onChange={() => setDone(false)} onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget
    if (await sure(first ? "Publish these terms?" : "Publish these terms? Every seller has to agree to them again.")) void go({ words: typed(form, "words"), lawyer, days: Number(typed(form, "days")) }).then(setDone) }}>
    <label>The terms <textarea name="words" rows={16} required defaultValue={words} /></label>
    <fieldset><legend>Checked</legend><label><input type="checkbox" checked={lawyer} onChange={(e) => setLawyer(e.target.checked)} /> <span>A lawyer has checked exactly these words<br /><small className="soft">{trial ? "This store is in a trial, so a draft can be published without it. Sellers then read that it is a draft." : "Without that they can't be published."}</small></span></label></fieldset>
    <label>Days that present sellers have to agree <input name="days" type="number" min={14} max={180} defaultValue={30} /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy || (!lawyer && !trial)}>Publish</button>{done && <span role="status">Published.</span>}</span>{bad}</form>
}
