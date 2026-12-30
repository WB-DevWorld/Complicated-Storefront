"use client"
import { sure } from "./sure"
import { type ReactNode, useState } from "react"
import type { Rules } from "../money"
import { RULES } from "./money-words"
import { useDo } from "./request-actions"

/** What a store's people press about sellers' money. The back end holds the rules and says in words what it refuses. */
const typed = (form: HTMLFormElement) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v)]))

/** One step that needs words. The box opens first, so that nobody presses it by accident. */
export function WithWords({ path, body, label, say, name, more }: { path: string; body: object; label: string; say: string; name: "why" | "reference"; more?: string }) {
  const { go, busy, bad } = useDo(path)
  return <details><summary>{label}</summary><form className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ ...body, ...typed(e.currentTarget) }) }}>
    <label>{say} <input name={name} required minLength={3} maxLength={name === "why" ? 500 : 200} autoComplete="off" />{more && <small>{more}</small>}</label>
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>{label}</button></span>{bad}</form></details>
}

/** `number`: made by the page. Sent twice, it is one correction. */
export function CorrectForm({ store, seller, name, number, currencies }: { store: string; seller: string; name: string; number: string; currencies: string[] }) {
  const { go, busy, bad } = useDo("/money/correct")
  return <form key={number} className="people-form" onSubmit={(e) => { e.preventDefault(); void go({ store, seller, id: number, ...typed(e.currentTarget) }) }}>
    <fieldset className="choices"><legend>Which way</legend><label><input type="radio" name="way" value="more" required /> {name} gets it, and the store gives it</label><label><input type="radio" name="way" value="less" /> The store gets it, and {name} gives it</label></fieldset>
    <label>Currency <select name="currency">{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>
    <label>Amount <input name="amount" inputMode="decimal" autoComplete="off" required maxLength={14} /></label>
    <label>Why <input name="why" required minLength={3} maxLength={500} autoComplete="off" /><small>{name} reads this.</small></label>
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>Ask for this correction</button></span>{bad}</form>
}

/** For the platform's staff. The whole set is sent with what they were looking at, so nobody overwrites a colleague's change unseen. */
export function RulesForm({ store, now }: { store: string; now: Rules }) {
  const { go, busy, bad } = useDo("/money/rules"), [done, setDone] = useState(false), names = Object.keys(RULES) as (keyof typeof RULES)[]
  const box = (name: string, more: ReactNode, value: string | number, max: number) => <label>{name === "feeAtMost" ? "The most that Paystack’s fee can be, in percent" : "The smallest payout"} <input name={name} inputMode="decimal" autoComplete="off" required pattern={name === "feeAtMost" ? "\\d{1,2}([.,]\\d{1,2})?" : "[1-9]\\d*"} maxLength={max} defaultValue={value} /><small>{more}</small></label>
  return <form className="people-form" onChange={() => setDone(false)} onSubmit={async (e) => { e.preventDefault(); const x = typed(e.currentTarget)
    // A choice comes back as its place in the list, because some of them are yes or no.
    const rules = { ...Object.fromEntries(names.map((k) => [k, RULES[k].choices[Number(x[k])]![0]])), feeAtMost: Math.round(Number(x.feeAtMost!.replace(",", ".")) * 100), leastPayout: Number(x.leastPayout) }
    if (await sure("Change how money is handled in this store? It counts for payments from now on.")) void go({ store, rules, was: now }).then(setDone) }}>
    {/* New rules give new boxes, and not a new form: that would forget its "Saved." */}
    <div key={JSON.stringify(now)} className="people-form">{names.map((k) => <label key={k}>{RULES[k].ask} <select name={k} defaultValue={RULES[k].choices.findIndex(([v]) => v === now[k])}>{RULES[k].choices.map(([v, words], i) => <option key={String(v)} value={i}>{words}</option>)}</select>{RULES[k].more && <small>{RULES[k].more}</small>}</label>)}
      {box("feeAtMost", "Whoever pays the fee needs at least this much of the payment. Otherwise the platform’s account pays it and keeps that much.", now.feeAtMost / 100, 5)}
      {box("leastPayout", "Counted in the smallest coin, so 500 is 5.00 in cedis or dollars.", now.leastPayout, 12)}</div>
    <span className="people-do"><button className="btn btn--size-small" disabled={busy}>Save</button>{done && <span role="status">Saved.</span>}</span>{bad}</form>
}
