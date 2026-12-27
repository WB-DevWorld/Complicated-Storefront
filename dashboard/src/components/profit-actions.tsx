"use client"
import { type FormEvent, useRef, useState } from "react"
import { useDo } from "./request-actions"

type Campaign = { source: string; medium: string | null; name: string | null; label: string }
/** Writing down what a campaign cost. The server decides about it (profit.ts). */
export function WriteSpending({ path, campaigns, currencies, written, first, last }: { path: string; /** Those that brought orders: their words must be the same here. */ campaigns: Campaign[]; currencies: string[]; /** The numbers of the entries on this page. */ written: string[]; first: string; last: string }) {
  const { go, busy, bad } = useDo(path), id = useRef(""), [now, setNow] = useState({ source: "", medium: "", name: "" }), [turn, setTurn] = useState(0), [done, setDone] = useState(false)
  const box = (key: keyof typeof now) => ({ name: key, value: now[key], maxLength: 60, onChange: (e: { target: { value: string } }) => setNow({ ...now, [key]: e.target.value }) })
  return <form key={turn} className="people-form" onChange={() => setDone(false)} onSubmit={(e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    // The same number until it is surely there, so that pressing twice, or again after a lost answer, writes it down once.
    if (!id.current || written.includes(id.current)) id.current = crypto.randomUUID()
    void go({ do: "write", id: id.current, ...Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) }).then((ok) => { if (ok) { id.current = ""; setNow({ source: "", medium: "", name: "" }); setTurn(turn + 1); setDone(true) } })
  }}>
    {campaigns.length > 0 && <label>Which campaign? <select value={campaigns.findIndex((c) => c.source === now.source && (c.medium ?? "") === now.medium && (c.name ?? "") === now.name)} onChange={(e) => { const c = campaigns[Number(e.target.value)]; setNow({ source: c?.source ?? "", medium: c?.medium ?? "", name: c?.name ?? "" }) }}>
      <option value={-1}>Another one: type it below</option>{campaigns.map((c, i) => <option key={c.label} value={i}>{c.label}</option>)}</select></label>}
    <label>Where the link stands <input {...box("source")} required placeholder="facebook" autoCapitalize="none" /><small className="soft">In the link: utm_source</small></label>
    <label>Kind of link <input {...box("medium")} placeholder="paid" autoCapitalize="none" /><small className="soft">In the link: utm_medium. Empty if the link has none</small></label>
    <label>Name of the campaign <input {...box("name")} placeholder="paint_week" autoCapitalize="none" /><small className="soft">In the link: utm_campaign. Empty if the link has none</small></label>
    <div className="spent-pair"><label>First day <input name="firstDay" type="date" required defaultValue={first} /></label><label>Last day <input name="lastDay" type="date" required defaultValue={last} /></label></div>
    <div className="spent-pair"><label>What it cost <input name="amount" required inputMode="decimal" autoComplete="off" placeholder="1250.50" /></label>
      <label>Currency {currencies.length ? <select name="currency">{currencies.map((c) => <option key={c}>{c}</option>)}</select> : <input name="currency" required maxLength={3} placeholder="USD" />}</label></div>
    <span className="people-do"><button className="btn btn--style-primary btn--size-medium" disabled={busy}>Write it down</button>{done && <span role="status">It is in the list.</span>}</span>{bad}
  </form>
}
