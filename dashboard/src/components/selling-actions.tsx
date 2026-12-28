"use client"
import { useState } from "react"
import type { Details, Offer, Terms } from "../sellers"
import { useDo } from "./request-actions"
import { TONGUES } from "./seller-words"

/** What somebody who sells presses about their place. The back end holds the rules and says in words what it refuses. */
type Box = { of: keyof Details; name: string; more?: string; area?: boolean; need?: boolean; type?: string; auto?: string }
const BOXES: Box[] = [
  { of: "name", name: "Name customers see", need: true, more: "Your shop’s name, or your own" },
  { of: "company", name: "Company, as registered", auto: "organization" },
  { of: "registration", name: "Registration number" }, { of: "tax", name: "Tax number" },
  { of: "country", name: "Country", need: true }, { of: "address", name: "Address", need: true, area: true, auto: "street-address" },
  { of: "contact", name: "Who to talk to", need: true, auto: "name" }, { of: "email", name: "Email", need: true, type: "email", auto: "email" }, { of: "phone", name: "Phone", need: true, type: "tel", auto: "tel" },
  { of: "lang", name: "The language we write to you in", need: true, more: "These pages are in English" },
  { of: "goods", name: "What you want to sell", need: true, area: true, more: "In a few sentences: what it is, where it comes from, about how many" },
]
const CHECKED = ["name", "company", "registration", "tax", "country"]
/** `checked`: the store has checked who this is, so only the rest can still change. */
export function DetailsForm({ id, now, countries, checked }: { id: string; now: Details; countries: [string, string][]; checked?: boolean }) {
  const { go, busy, bad } = useDo("/selling/save"), [done, setDone] = useState(false)
  return <form className="people-form" onChange={() => setDone(false)} onSubmit={(e) => { e.preventDefault(); void go({ id, details: Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])) }).then(setDone) }}>
    {BOXES.filter((b) => !checked || !CHECKED.includes(b.of)).map((b) => { const more = { name: b.of, defaultValue: now[b.of] ?? "", autoComplete: b.auto ?? "off" }
      return <label key={b.of}>{b.name}{!b.need && " (if you have one)"} {b.of === "country" ? <select {...more}><option value="">Choose</option>{countries.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select> : b.of === "lang" ? <select {...more}><option value="">Choose for me</option>{Object.entries(TONGUES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select> : b.area ? <textarea rows={3} {...more} /> : <input type={b.type} {...more} />}{b.more && <small>{b.more}</small>}</label> })}
    <span className="people-do"><button className="btn" disabled={busy}>Save</button>{done && <span role="status">Saved.</span>}</span>{bad}</form>
}
export function Agree({ id, terms }: { id: string; terms: Terms }) {
  const { go, busy, bad } = useDo("/selling/agree"), [read, setRead] = useState(false)
  return <div className="people-form"><span><label><input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} /> I have read these terms and may agree for this business</label></span>
    <span className="people-do"><button type="button" className="btn" disabled={busy || !read} onClick={() => void go({ id, terms: terms.id })}>Agree to the terms</button></span>{bad}</div>
}
export function SendIt({ id, offer }: { id: string; offer: Offer }) {
  const { go, busy, bad } = useDo("/selling/send")
  return <><span className="people-do"><button type="button" className="btn" disabled={busy} onClick={() => void go({ id, offer })}>Send to the store</button></span>{bad}</>
}
