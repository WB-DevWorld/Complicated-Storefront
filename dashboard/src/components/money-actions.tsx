"use client"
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
