"use client"
import { sure } from "./sure"
import { type FormEvent, useState } from "react"
import type { Erased, Found, Held } from "../privacy"
import { useAwake } from "./awake"
import { send } from "./send"

type Of = Record<"shop" | "email" | "phone" | "person", string>
/** Facts as lines that people can read. */
function linesOf(x: unknown, name = "", deep = 0): string[] {
  const gap = "  ".repeat(deep)
  if (x === null || x === undefined || x === "" || (Array.isArray(x) && !x.length)) return []
  if (Array.isArray(x) && x.every((v) => typeof v !== "object")) return [`${gap}${name}: ${x.join(", ")}`]
  if (typeof x === "object") return [...(name ? [`${gap}${name}:`] : []), ...Object.entries(x).flatMap(([k, v]) => linesOf(v, Array.isArray(x) ? String(Number(k) + 1) : k, name ? deep + 1 : deep))]
  return [`${gap}${name}: ${typeof x === "boolean" ? (x ? "yes" : "no") : String(x)}`]
}
const Things = ({ list, names }: { list: Held[]; names: Map<string, string> }) => <ul className="held">{list.map((h, i) => <li key={i}><details><summary>{h.what}{h.shop ? ` in ${names.get(h.shop) ?? h.shop}` : ""}</summary><pre>{linesOf(h.facts).join("\n")}</pre></details>{h.stays && <span className="soft">{h.stays.why}</span>}</li>)}</ul>

export function AskPerson({ shops }: { shops: { key: string; name: string }[] }) {
  const [found, setFound] = useState<{ of: Of; is: Found } | null>(null), [done, setDone] = useState<Erased | null>(null), [bad, setBad] = useState(""), [busy, setBusy] = useState(false), awake = useAwake(), names = new Map(shops.map((s) => [s.key, s.name]))
  const run = async (work: () => Promise<void>) => { setBusy(true); setBad(""); try { await work() } catch (e) { setBad((e as Error).message) } finally { setBusy(false) } }
  const look = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget), of = Object.fromEntries(["shop", "email", "phone", "person"].map((k) => [k, String(form.get(k) ?? "")])) as Of
    setFound(null); setDone(null); void run(async () => setFound({ of, is: await send<Found>("/privacy/find", of) }))
  }
  const all = found ? Object.values(found.is.areas).flatMap((a) => a.held) : [], goes = all.filter((h) => !h.stays), later = all.filter((h) => h.stays?.again), stays = all.filter((h) => h.stays && !h.stays.again)
  const copy = () => {
    // Made here in the browser, so that no file of it lies on a server.
    const file = { about: "What this platform keeps of you. Payment, delivery and sign-in services keep data of their own.", made: new Date().toISOString(), kept: all.map(({ what, shop, facts }) => ({ what, shop: shop && (names.get(shop) ?? shop), ...facts })), orders: found!.is.orders }
    const at = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" })), link = Object.assign(document.createElement("a"), { href: at, download: "personal-data.json" })
    link.click(); URL.revokeObjectURL(at)
  }
  const erase = async () => {
    if (!(await sure(`Erase ${goes.length === 1 ? "this 1 thing" : `these ${goes.length} things`} for good? Nobody can bring it back.`))) return
    void run(async () => { const { of, is } = found!; setDone((await send<{ areas: Erased }>("/privacy/erase", { ...of, prints: Object.fromEntries(Object.entries(is.areas).map(([k, a]) => [k, a.print])) })).areas); setFound(null) })
  }
  const parts = Object.values(done ?? {}), gone = parts.reduce((n, p) => n + ("gone" in p ? p.gone : 0), 0), left = parts.flatMap((p) => ("stays" in p ? p.stays : [])), failed = [...new Set(parts.flatMap((p) => ("failed" in p ? [p.failed] : [])))]
  return <>
    <section className="panel"><h2>Whose data?</h2><form className="people-form" autoComplete="off" onSubmit={look}>
      <label>Email address <input name="email" type="email" maxLength={254} autoCapitalize="none" /></label>
      <label>Phone number <input name="phone" type="tel" maxLength={40} /><small>Compared whole. A number in Ghana may begin with 0 or +233.</small></label>
      <label>Their number at AccessLobby <input name="person" maxLength={36} autoCapitalize="none" /><small>Only for somebody who works or sells here. It stands on their Identity page.</small></label>
      <label>Where <select name="shop"><option value="">Every shop</option>{shops.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}</select></label>
      <button className="btn btn--style-primary btn--size-medium" disabled={busy || !awake}>Look</button>{bad && <p role="alert" className="desk-bad">{bad}</p>}</form></section>
    {found && <section className="panel" aria-live="polite"><h2>What is kept</h2>
      {all.length === 0 ? <p>Nothing here under what you typed. Look below for the other systems.</p> : <>
        {goes.length > 0 && <><h3>Can go now</h3><Things list={goes} names={names} /></>}
        {later.length > 0 && <><h3>Can go later</h3><Things list={later} names={names} /></>}
        {stays.length > 0 && <><h3>Stays for the books</h3><Things list={stays} names={names} /></>}</>}
      {found.is.orders.length > 0 && <p>Medusa has {found.is.orders.length === 1 ? "1 order" : `${found.is.orders.length} orders`} with this email: {found.is.orders.map((o) => (o.number ? `#${o.number}` : "one without a number")).join(", ")}. An order holds name, phone and address, and stays there.</p>}
      <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-medium" disabled={busy} onClick={copy}>Download a copy for them</button>{goes.length > 0 && <button type="button" className="btn btn--style-secondary btn--size-medium" disabled={busy || !awake} onClick={erase}>Erase what can go now</button>}</span>
      <p className="soft">Read the copy before you send it: notes and answers can name somebody else.</p></section>}
    {done && <section className="panel" role="status"><h2>{failed.length ? "Not everything went" : "Done"}</h2><p>{gone === 1 ? "1 thing was erased." : `${gone} things were erased.`}</p>
      {failed.map((f) => <p key={f} role="alert" className="desk-bad">{f}</p>)}
      {left.some((h) => h.stays?.again) && <><h3>Not finished: look again later</h3><Things list={left.filter((h) => h.stays?.again)} names={names} /></>}
      {left.some((h) => !h.stays?.again) && <><h3>Stays for the books</h3><Things list={left.filter((h) => !h.stays?.again)} names={names} /></>}</section>}
  </>
}
