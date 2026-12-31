"use client"
import { sure } from "./sure"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"
import { BUYERS, CHANNELS, MESSAGE, MOST_WANTED, SHORT, type Step, STEPS } from "@/settings/support"
import { useDo, useDraft, Why } from "./request-actions"
import { BUYER, CHANNEL, STEP_WORDS } from "./request-words"

/** What staff press under "Asked for". The server decides about each (wants.ts). */
const valuesOf = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) }

export function Far({ path, now }: { path: string; now: { step: Step; title: string; code: string | null; material: string | null; expected: string | null } }) {
  const { go, busy, bad } = useDo(path), [saved, setSaved] = useState(false)
  return <form className="people-form" onChange={() => setSaved(false)} onSubmit={(e) => { const values = valuesOf(e); void go({ do: "set", ...values }).then(setSaved) }}>
    <label>How far it is <select name="step" defaultValue={now.step}>{STEPS.map((s) => <option key={s} value={s}>{STEP_WORDS[s]}</option>)}</select></label>
    <label>Material Request in ERPNext <input name="material" defaultValue={now.material ?? ""} maxLength={SHORT} placeholder="MAT-MR-2026-00001" /></label>
    <label>Expected on <input name="expected" type="date" defaultValue={now.expected ?? ""} /></label>
    <label>Item number in ERPNext <input name="code" defaultValue={now.code ?? ""} maxLength={SHORT} /></label>
    <label>What it is <input name="title" defaultValue={now.title} maxLength={300} required /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Save</button>{saved && <span role="status">Saved.</span>}</span>{bad}
    <p className="soft">Customers see how far it is, and the day while it is being bought, on their own page. They don't see the numbers.</p>
  </form>
}
type Part = "material" | "expected" | "code" | "theirs"
const ASK: Record<Part, React.ReactNode> = {
  material: <label key="m">Material Request in ERPNext, if you made one <input name="material" maxLength={SHORT} placeholder="MAT-MR-2026-00001" /></label>,
  expected: <label key="e">Expected on, if you know it <input name="expected" type="date" /></label>,
  code: <label key="c">Item number in ERPNext <input name="code" maxLength={SHORT} required /></label>,
  theirs: <label key="c">The seller’s own number for it <input name="code" maxLength={SHORT} required /></label>,
}
/** The one step that comes now: only its own questions, and its answers as buttons. Each says where it leads: on to the next wish, or on with this one. */
export function Next({ path, ask, ways, next }: { path: string; ask: Part[]; ways: { to: Step; label: string; /** Something more follows here. */ stay?: boolean }[]; next: string }) {
  const { go, busy, bad } = useDo(path), router = useRouter()
  return <form className="people-form" onSubmit={(e) => {
    const to = ways[Number(((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value ?? 0)] ?? ways[0]!
    void go({ do: "set", ...Object.fromEntries(Object.entries(valuesOf(e)).filter(([, v]) => v.trim())), step: to.to }).then((ok) => { if (ok && !to.stay) router.push(next) })
  }}>{ask.map((a) => ASK[a])}
    <span className="people-do">{ways.map((w, i) => <button key={w.label} value={i} className={`btn btn--style-${i ? "secondary" : "primary"} btn--size-medium`} disabled={busy}>{w.label}</button>)}</span>{bad}</form>
}
export function TellAll({ path, seen, people, me, next }: { path: string; me: number; next: string; /** The last message this page counts on. */ seen: number; people: number }) {
  const { go, busy, bad } = useDo(path), [words, setWords] = useDraft(`tell|${me}|${path}`)
  return <div className="people-form talk__answer"><label>Your words, the same for everybody <textarea rows={5} maxLength={MESSAGE} value={words} onChange={(e) => setWords(e.target.value)} /></label>
    <span className="people-do"><button type="button" className="btn btn--style-primary btn--size-medium" disabled={busy || !words.trim()} onClick={async () => { if (await sure(`Write this to ${people === 1 ? "1 customer" : `${people} customers`}? An email can't be taken back.`)) void go({ do: "tell", words, seen }, next).then((ok) => { if (ok) setWords("") }) }}>Write to everybody who waits</button><Why when={!words.trim()}>Write your words first.</Why></span>{bad}
    <p className="soft">Each gets it by email and on their private page. Whoever gave only a phone number has to be called.</p></div>
}
export function Join({ path, others, to }: { path: string; others: { id: number; title: string }[]; /** The page of a wish, without its number. */ to: string }) {
  const { go, busy, bad } = useDo(path), [into, setInto] = useState("")
  return <div className="people-form"><label>It is the same as <select value={into} onChange={(e) => setInto(e.target.value)}><option value="">Choose one</option>{others.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</select></label>
    <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" disabled={busy || !into} onClick={() => void go({ do: "join", into: Number(into) }, `${to}${into}`)}>Put them together</button><Why when={!into}>Choose the other one first.</Why></span>{bad}</div>
}
export function WriteDown({ path, countries, into }: { path: string; /** Where this shop sells, the first one chosen. */ countries: { code: string; name: string }[]; /** The wish it belongs to. Without it, it is a new one. */ into?: number }) {
  const { go, busy, bad } = useDo(path), [turn, setTurn] = useState(0)
  return <details open={turn > 0}><summary>Write it down</summary><form key={turn} className="people-form" onSubmit={(e) => { const { quantity, ...values } = valuesOf(e); void go({ ...values, quantity: Number(quantity), ...(into ? { into } : {}) }).then((ok) => { if (ok) setTurn(turn + 1) }) }}>
    {!into && <label>What do they want? <input name="title" required maxLength={300} /></label>}
    <label>How many <input name="quantity" type="number" min={1} max={MOST_WANTED} defaultValue={1} required /></label>
    <label>Where did they ask? <select name="channel" defaultValue="store">{CHANNELS.filter((c) => c !== "web").map((c) => <option key={c} value={c}>{CHANNEL[c]}</option>)}</select></label>
    <label>Their name <input name="name" required maxLength={SHORT} /></label>
    <label>Email <input name="email" type="email" maxLength={SHORT} /></label>
    <label>Phone, if there is no email <input name="phone" type="tel" maxLength={SHORT} /></label>
    <label>For <select name="buyer" defaultValue="retail">{BUYERS.map((b) => <option key={b} value={b}>{BUYER[b]}</option>)}</select></label>
    <label>Town, or store to collect at <input name="place" maxLength={SHORT} /></label>
    {countries.length > 1 && <label>Country <select name="country" defaultValue={countries[0]!.code}>{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
    <label>Needed by <input name="by" type="date" /></label>
    <label>They read <select name="lang" defaultValue="en"><option value="en">English</option><option value="fr">French</option></select></label>
    <label>Anything else <textarea name="words" rows={3} maxLength={MESSAGE} /></label>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Write it down</button></span>{bad}{turn > 0 && !bad && <p role="status">It is in the list.</p>}
  </form></details>
}
