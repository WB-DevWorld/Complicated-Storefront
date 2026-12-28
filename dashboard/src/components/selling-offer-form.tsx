"use client"
import { useRouter } from "next/navigation"
import { useRef, useState, useTransition } from "react"
import { useAwake } from "./awake"
import { askWords } from "./offer-words"
import { send } from "./send"

type Version = { /** Of this page only. */ key: string; id?: string; choice?: string; barcode?: string; code?: string | null; price?: string; stock?: number | null; off?: boolean; released?: boolean }
type Now = { id: string; revision: number; state: string; currency: string; name?: string; description?: string; brand?: string; pictures?: string[]; versions: Omit<Version, "key">[] }
type Picture = { hash: string; /** One that was chosen just now shows from this computer. */ here?: string }
const MOST = 12
let made = 0

type Props = { /** Where it is sent, and the list without its last part. */ api: string; list: string; /** The store's own goods. `release`: this person puts them on sale without asking anybody. */ own?: { release: boolean }; now?: Now; /** It waits already for whoever decides. */ asked?: boolean; currencies: string[] }
/**
 * With each saved change comes a new form, so that nobody types into what is old. What was answered stays. Until the new
 * one is there the old one takes no typing, which would be lost with it.
 */
export function OfferForm(props: Props) {
  const [bad, setBad] = useState(""), [done, setDone] = useState(false), [loading, load] = useTransition()
  return <Boxes key={props.now?.revision ?? 0} {...props} bad={bad} setBad={setBad} done={done} setDone={setDone} loading={loading} load={load} />
}

/** One offer, new or being changed. The back end holds the rules and says in words what it refuses, so a draft may have gaps. */
function Boxes({ api, list, own, now, asked, currencies, bad, setBad, done, setDone, loading, load }: Props & { loading: boolean; load: (work: () => void) => void; bad: string; setBad: (x: string) => void; done: boolean; setDone: (x: boolean) => void }) {
  const router = useRouter(), awake = useAwake(), form = useRef<HTMLFormElement>(null)
  const [pictures, setPictures] = useState<Picture[]>(() => (now?.pictures ?? []).map((hash) => ({ hash })))
  const [versions, setVersions] = useState<Version[]>(() => now?.versions.map((v) => ({ ...v, key: v.id! })) ?? [{ key: "first" }])
  const [currency, setCurrency] = useState(now?.currency ?? currencies[0]!), [busy, setBusy] = useState(0), [saving, setSaving] = useState(false)
  const open = versions.filter((v) => !v.off), several = open.length > 1, off = versions.filter((v) => v.off)
  const change = () => setDone(false), set = (key: string, to: Partial<Version>) => { change(); setVersions((all) => all.map((v) => (v.key === key ? { ...v, ...to } : v))) }

  async function add(files: File[]) {
    change(); setBad("")
    for (const file of files.slice(0, MOST - pictures.length)) {
      setBusy((b) => b + 1)
      try {
        if (file.size > 15_000_000) throw new Error(`${file.name} is too large. 15 MB is the most.`)
        const answer = await fetch(`/api${api}/pictures`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file }).catch(() => { throw new Error("No connection. Please try again.") }), said = await answer.json().catch(() => null) as { hash?: string; errors?: { message?: string }[] } | null
        if (!answer.ok || !said?.hash) throw new Error(said?.errors?.[0]?.message ?? "This picture didn't come through. Please try again.")
        const hash = said.hash; setPictures((all) => (all.some((p) => p.hash === hash) ? all : [...all, { hash, here: URL.createObjectURL(file) }]))
      } catch (e) { setBad((e as Error).message) } finally { setBusy((b) => b - 1) }
    }
  }
  async function save(show: boolean) {
    const f = new FormData(form.current!), box = (name: string) => String(f.get(name) ?? "")
    const what = { name: box("name"), description: box("description"), brand: box("brand"), pictures: pictures.map((p) => p.hash), versions: versions.map((v) => (v.off ? { id: v.id, off: true } : {
      ...(v.id ? { id: v.id } : {}), off: false, choice: several || v.choice ? box(`choice ${v.key}`) : undefined, code: box(`code ${v.key}`), barcode: box(`barcode ${v.key}`), price: box(`price ${v.key}`),
      // Medusa counts what is sold. A number goes only when somebody has counted again.
      ...(box(`stock ${v.key}`).trim() ? { stock: box(`stock ${v.key}`) } : {}) })) }
    setBusy((b) => b + 1); setSaving(true); setBad("")
    try {
      const said = await send<{ offer?: string; revision?: number }>(`${api}/offers/save`, now ? { offer: now.id, revision: now.revision, what } : { currency, what })
      setDone(true); if (!now) return router.push(`${list}offer=${said.offer}`)
      // It is saved in any case, also when something is still missing.
      try { if (show) await (own?.release ? send(`${api}/offers/release`, { offer: now.id, revision: said.revision }) : send(`${api}/offers/move`, { offer: now.id, revision: said.revision, to: "ask" })) } finally { load(() => router.refresh()) }
    } catch (e) { setBad((e as Error).message) } finally { setBusy((b) => b - 1); setSaving(false) }
  }
  const at = (i: number, to: number) => { change(); setPictures((all) => { const next = [...all], [p] = next.splice(i, 1); next.splice(to, 0, p!); return next }) }

  return <form ref={form} className="people-form" inert={saving || loading} onChange={change} onSubmit={(e) => { e.preventDefault(); void save((e.nativeEvent as SubmitEvent).submitter?.getAttribute("name") === "ask") }}>
    <label>Name of the product <input name="name" maxLength={150} required defaultValue={now?.name} autoComplete="off" /><small>What it is, as a customer would call it. No price and no phone number.</small></label>
    <label>Description <textarea name="description" rows={7} maxLength={5000} defaultValue={now?.description} /><small>What it is made of, how large it is, what comes with it.</small></label>
    <label>Brand (if it has one) <input name="brand" maxLength={80} defaultValue={now?.brand} autoComplete="off" /></label>
    <fieldset><legend>Pictures</legend>
      {pictures.length > 0 && <ul className="offer-pictures">{pictures.map((p, i) => <li key={p.hash}><img src={p.here ?? `/api${api}/offers/${now?.id}/pictures/${p.hash}`} alt={`Picture ${i + 1}`} />
        <span>{i > 0 && <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => at(i, 0)} aria-label={`Show picture ${i + 1} first`}>First</button>}<button type="button" className="btn btn--style-secondary btn--size-small" aria-label={`Remove picture ${i + 1}`} onClick={() => { change(); setPictures((all) => all.filter((x) => x !== p)) }}>Remove</button></span></li>)}</ul>}
      {pictures.length < MOST ? <label>Add pictures <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/heic,image/heif" multiple disabled={!awake || busy > 0} onChange={(e) => { const files = [...e.target.files ?? []]; e.target.value = ""; void add(files) }} /><small>Your own photos, {MOST} at most. The first one shows in lists.</small></label> : <p className="soft">{MOST} pictures are the most.</p>}
    </fieldset>
    {!now && currencies.length > 1 && <label>Your prices are in <select value={currency} onChange={(e) => setCurrency(e.target.value)}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></label>}
    {open.map((v, i) => <fieldset key={v.key}><legend>{several ? `Version ${i + 1}` : "Price and pieces"}</legend>
      {(several || v.choice) && <label>What sets it apart <input name={`choice ${v.key}`} maxLength={80} defaultValue={v.choice} placeholder="Red, M" autoComplete="off" /></label>}
      <div className="offer-boxes">
        <label>Price in {currency} <input name={`price ${v.key}`} inputMode="decimal" defaultValue={v.price} autoComplete="off" /></label>
        <label>{typeof v.stock === "number" ? "Pieces, if you counted again" : "Pieces"} <input name={`stock ${v.key}`} inputMode="numeric" placeholder={typeof v.stock === "number" ? `Last time: ${v.stock}` : undefined} autoComplete="off" /></label>
        <label>Your own code <input name={`code ${v.key}`} maxLength={60} defaultValue={v.code ?? ""} autoComplete="off" /></label>
        <label>Barcode <input name={`barcode ${v.key}`} inputMode="numeric" defaultValue={v.barcode} autoComplete="off" /></label>
      </div>
      <small>Count all that lie on your shelf, also those that are sold and not yet sent.</small>
      {several && <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => (v.id ? set(v.key, { off: true }) : (change(), setVersions((all) => all.filter((x) => x.key !== v.key))))}>Take version {i + 1} away</button></span>}
    </fieldset>)}
    <span className="people-do"><button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => { change(); setVersions((all) => [...all, { key: `new-${++made}` }]) }}>Add a version, such as another size or colour</button></span>
    {off.length > 0 && <fieldset><legend>Not for sale any more</legend><ul className="plain">{off.map((v) => <li key={v.key}>{v.choice ?? "The first one"} <button type="button" className="btn btn--style-secondary btn--size-small" onClick={() => set(v.key, { off: false })}>Bring it back</button></li>)}</ul></fieldset>}
    {now?.state === "live" && <p className="soft">A new price or number of pieces counts as soon as you save. {own ? "Customers see new words, pictures and versions only after the other button." : "Customers see new words, pictures and versions after the store has looked."}</p>}
    <span className="people-do"><button className="btn" disabled={!awake || busy > 0 || loading}>{busy > 0 ? "One moment" : "Save"}</button>{now && (!asked || own?.release) && <button className="btn btn--style-secondary" name="ask" disabled={!awake || busy > 0 || loading}>{askWords(own, now.state)}</button>}{done && !saving && !loading && <span role="status">Saved.</span>}</span>{bad && !saving && !loading && <span role="alert" className="desk-bad">{bad}</span>}
  </form>
}
