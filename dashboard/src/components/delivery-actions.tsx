"use client"
import { useState } from "react"
import { useDo } from "./request-actions"

/** `name`: what customers read, until the owner writes something else. */
const KINDS = [
  { way: "standard", say: "Brought to the door in some days", name: "Delivery" }, { way: "next-day", say: "Brought to the door the next day", name: "Next-day delivery" }, { way: "same-day", say: "Brought to the door the same day", name: "Same-day delivery" },
  { way: "station", say: "Sent to a bus station", name: "By bus, to your station" }, { way: "rider", say: "A rider brings it, and the customer pays the rider", name: "By rider, paid to the rider" }, { way: "pickup", say: "The customer picks it up", name: "Pick up at our shop" },
] as const
type Kind = (typeof KINDS)[number]["way"]
export type Typed = { id: string; name: string; words: string; way: string; regions: string[]; price: string; freeFrom: string; before: string; off: string[] }

/** One way of delivery. The amounts go as they are typed; the server reads them. */
export function WayForm({ path, lands, days, way: had, free = true }: { path: string; /** Where it can go. With one there is nothing to choose. */ lands: { id: string; name: string; currency: string; regions: string[] }[]; days: { id: string; name: string }[]; way?: Typed; /** Whether it can cost nothing from an amount on. */ free?: boolean }) {
  const { go, busy, bad } = useDo(path), [way, setWay] = useState<Kind>((had?.way as Kind | undefined) ?? "standard"), [name, setName] = useState<string | null>(had?.name ?? null), [where, setWhere] = useState(had?.regions.length ? "some" : "all"), [again, setAgain] = useState(0), rider = way === "rider"
  const [to, setTo] = useState(lands[0]!.id), { name: country, currency, regions } = lands.find((l) => l.id === to) ?? lands[0]!
  return <form key={again} className="people-form" onSubmit={async (e) => {
    e.preventDefault(); const f = new FormData(e.currentTarget)
    if (await go({ do: "save", ...(had ? { id: had.id } : { country: to }), way, name: f.get("name"), words: f.get("words"), where, regions: f.getAll("regions"), price: f.get("price"), freeFrom: f.get("freeFrom") ?? "", before: f.get("before") ?? "", off: f.getAll("off") }) && !had) { setWay("standard"); setName(null); setWhere("all"); setAgain(again + 1) }
  }}>
    <fieldset><legend>What happens?</legend>{KINDS.map((k) => <label key={k.way}><input type="radio" name="way" value={k.way} checked={way === k.way} onChange={() => { setWay(k.way); if (had) setName(k.way === had.way ? had.name : k.name) }} /> {k.say}</label>)}</fieldset>
    <label>What customers read <input name="name" value={name ?? KINDS.find((k) => k.way === way)!.name} onChange={(e) => setName(e.target.value)} required maxLength={200} autoComplete="off" />{way === "pickup" && <small>It begins with “Pick up”.</small>}{rider && <small>It says “paid to the rider”, so that nobody is surprised.</small>}</label>
    <label>More about it <input name="words" defaultValue={had?.words} maxLength={1000} autoComplete="off" /><small>Such as how long it takes. It can stay empty.</small></label>
    {lands.length > 1 && <label>Country <select value={to} onChange={(e) => { setTo(e.target.value); setWhere("all") }}>{lands.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>}
    {regions.length > 0 && <fieldset><legend>{way === "pickup" ? "Who can choose it?" : "Where to?"}</legend>
      <label><input type="radio" name="where" checked={where === "all"} onChange={() => setWhere("all")} /> All of {country}</label><label><input type="radio" name="where" checked={where === "some"} onChange={() => setWhere("some")} /> Only some regions</label>
      {where === "some" && <div className="people-regions" role="group" aria-label="Regions">{regions.map((r) => <label key={r}><input type="checkbox" name="regions" value={r} defaultChecked={had?.regions.includes(r)} /> {r}</label>)}</div>}</fieldset>}
    {!rider && <><label>Price in {currency} <input name="price" defaultValue={had?.price} inputMode="decimal" required maxLength={16} autoComplete="off" /><small>Write 0 when it costs nothing.</small></label>
      {free && <label>Free for orders from, in {currency} <input name="freeFrom" defaultValue={had?.freeFrom} inputMode="decimal" maxLength={16} autoComplete="off" /><small>Empty: every order pays the price.</small></label>}</>}
    {(way === "same-day" || way === "next-day") && <label>Order by <input type="time" name="before" defaultValue={had?.before} /><small>{way === "same-day" ? "After this hour the shop leaves the choice out, as long as next-day delivery stands beside it." : "An order after this hour arrives a day later."} Empty: any hour counts.</small></label>}
    <fieldset><legend>{way === "pickup" ? "Days when nobody can pick up" : "Days without delivery"}</legend><div className="people-regions">{days.map((d) => <label key={d.id}><input type="checkbox" name="off" value={d.id} defaultChecked={had?.off.includes(d.id)} /> {d.name}</label>)}</div></fieldset>
    <button className="btn btn--style-primary btn--size-medium" disabled={busy}>{had ? "Save" : "Add it"}</button>{bad}
  </form>
}
