"use client"
import { FieldLabel, useField, useFormFields, useLivePreviewContext } from "@payloadcms/ui"
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import { canFill, MARK_LETTERS, MENU_LETTERS, MENU_LINKS, type MenuItem } from "@/settings/menus"
import { allCategories, endOf, lacks, moved, newRow, parentOf, type Row, starts, type StepName, STEPS, toItems, toRows } from "../menu-items"
import type { FoundProducts } from "../places"
import { placesOf, wordOn } from "../where-to"
import { PlaceChoice, usePlaces } from "./places"

const LANGUAGE = { en: "English", fr: "French" } as const, STEP = 28 // Pixels sideways for one level.
const BUTTONS: [StepName, string, string][] = [["up", "Move up", "M12 19V5M6 11l6-6 6 6"], ["down", "Move down", "M12 5v14M6 13l6 6 6-6"], ["in", "Put under the link above", "M4 5v8h14M13 8l5 5-5 5"], ["out", "Take out one level", "M20 5v8H6M11 8l-5 5 5 5"]]
const KEYS: Record<string, StepName> = { ArrowUp: "up", ArrowDown: "down", ArrowRight: "in", ArrowLeft: "out" }
const Drawing = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const SHOWN = 60
const wordsOf = (r: Row) => r.label.en || r.label.fr || "A link without words"

/** The links of a menu: written, moved and put under each other here. The form holds them as the shop's own list, so saving, versions and publishing work as for any field. */
export function MenuTree({ path }: { path: string }) {
  const { value, setValue, disabled, showError, errorMessage } = useField<MenuItem[] | null>({ path })
  const shop = useFormFields(([f]) => f.shop?.value) as number | string | { id: number } | null | undefined, places = usePlaces((shop && typeof shop === "object" ? shop.id : shop) ?? null)
  const [rows, setRows] = useState<Row[]>(() => toRows(value)), sent = useRef(JSON.stringify(value ?? [])), [open, setOpen] = useState<string | null>(null), [said, setSaid] = useState("")
  const place = useFormFields(([f]) => f.place?.value) as string | undefined, before = useRef<Row[][]>([]), [, again] = useState(0)
  const list = useRef<HTMLOListElement>(null), [drag, setDrag] = useState<{ at: number; to: number; level: number } | null>(null)
  // Another version was brought back, or the server tidied what was sent.
  useEffect(() => { const now = JSON.stringify(value ?? []); if (now !== sent.current) { sent.current = now; setRows(toRows(value)) } }, [value])

  const keep = (next: Row[]) => { setRows(next); const items = toItems(next); sent.current = JSON.stringify(items); setValue(items) }
  /** Remembers how it was, for Undo. Not at each letter: only when links come, go or move. */
  const redo = (next: Row[]) => { before.current = [...before.current.slice(-49), rows]; keep(next) }
  const undo = () => { const was = before.current.pop(); if (!was) return; keep(was); again((n) => n + 1); setSaid("The last step is undone") }
  const change = (at: number, has: Partial<Row>) => keep(rows.map((r, i) => (i === at ? { ...r, ...has } : r)))
  const where = (all: Row[], at: number) => { const above = parentOf(all, at), beside = all.filter((_, i) => parentOf(all, i) === above); return `${wordsOf(all[at]!)}: number ${beside.indexOf(all[at]!) + 1} of ${beside.length}${above < 0 ? "" : ` under ${wordsOf(all[above]!)}`}` }
  const put = (next: Row[] | null, key: string) => { if (next) { redo(next); setSaid(where(next, next.findIndex((r) => r.key === key))) } }
  const step = (name: StepName, at: number) => put(STEPS[name](rows, at), rows[at]!.key)
  // Whoever is typing in that row already keeps their place: what they type must not land in another field.
  const focus = (key: string | undefined, what: string) => requestAnimationFrame(() => { const row = list.current?.querySelector(`[data-key="${key}"]`); if (!row?.querySelector("input:focus")) row?.querySelector<HTMLElement>(what)?.focus() })
  const add = (at: number, level: number, has?: Partial<Row>) => { const row = newRow(level, has); redo([...rows.slice(0, at), row, ...rows.slice(at)]); setOpen(row.key); focus(row.key, "input"); setSaid("A new link. Write its words and choose where it goes.") }
  const remove = (at: number) => { const end = endOf(rows, at), under = end - at - 1; redo([...rows.slice(0, at), ...rows.slice(end)]); setSaid(`Removed ${wordsOf(rows[at]!)}${under ? ` and ${under} under it` : ""}`); focus((rows[end] ?? rows[at - 1])?.key, ".tree-grip") }

  // ---- By mouse or finger: up and down for the place, sideways for the level. ----
  const target = (at: number, startX: number, e: PointerEvent) => {
    const end = endOf(rows, at), others = [...list.current!.querySelectorAll<HTMLElement>("[data-key]")].filter((_, i) => i < at || i >= end)
    const to = others.filter((el) => { const b = el.getBoundingClientRect(); return b.top + b.height / 2 < e.clientY }).length
    const level = Math.max(0, rows[at]!.level + Math.round((e.clientX - startX) / STEP)), next = moved(rows, at, to, level)
    return next ? { at, to, level: next[to]!.level } : null
  }
  const from = useRef<{ at: number; x: number; y: number; going: boolean } | null>(null)
  const down = (at: number) => (e: PointerEvent<HTMLButtonElement>) => { if (disabled || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); from.current = { at, x: e.clientX, y: e.clientY, going: false } }
  const move = (e: PointerEvent) => {
    const f = from.current
    if (!f || (!f.going && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 5)) return
    if (!f.going) { f.going = true; setOpen(null) }
    if (e.clientY < 90) scrollBy(0, -14); else if (e.clientY > innerHeight - 60) scrollBy(0, 14)
    setDrag(target(f.at, f.x, e) ?? { at: f.at, to: -1, level: 0 })
  }
  const drop = () => { if (from.current?.going && drag && drag.to >= 0) put(moved(rows, drag.at, drag.to, drag.level), rows[drag.at]!.key); from.current = null; setDrag(null) }
  const cancel = () => { from.current = null; setDrag(null) }
  const press = (at: number) => (e: KeyboardEvent) => {
    if (e.key === "Escape" && drag) return cancel()
    const name = KEYS[e.key]
    if (!name || disabled) return
    e.preventDefault(); step(name, at); focus(rows[at]!.key, ".tree-grip")
  }
  // The line that shows where it would land: before this row, or after the last one.
  const gone = drag ? endOf(rows, drag.at) : 0, line = !drag || drag.to < 0 ? -1 : drag.to >= drag.at ? drag.to + gone - drag.at : drag.to
  const languages = places?.languages ?? ["en"], full = rows.length >= MENU_LINKS, begin = places && !rows.length ? starts(place ?? "header", places) : []
  const named = (called: string, titles?: Row["label"]): Row["label"] => { const has = Object.fromEntries(languages.flatMap((l) => (titles?.[l] ? [[l, titles[l].slice(0, MENU_LETTERS)]] : []))); return Object.keys(has).length ? has : { [languages[0]!]: called.slice(0, MENU_LETTERS) } }

  useFittingPreview(useFormFields(([f]) => f.screens?.value) as string | undefined)

  return <div className="field-type tree">
    <FieldLabel label="Links" required path={path} />
    <p className="tree-help" id="tree-help">Drag a link by its handle: up or down to move it, to the right to put it under the one above. With the handle chosen, the arrow keys do the same. A menu has three levels.</p>
    {showError && errorMessage && <p className="tree-bad" role="alert">{errorMessage}</p>}
    {!shop && <p className="tree-bad" role="status">Choose the shop first, under “Shop”. Then its pages, categories and products can be chosen here.</p>}
    {rows.length > 0 && <ol ref={list} className="tree-rows" data-moving={Boolean(drag)}>
      {rows.map((r, at) => {
        const lack = lacks({ label: r.label, to: r.to || undefined, items: endOf(rows, at) > at + 1 ? [{ label: {} }] : undefined }), isOpen = open === r.key, name = wordsOf(r), missing = languages.filter((l) => !r.label[l]), nowhere = places && r.to ? wordOn(places, r.to) : null
        return <li key={r.key} data-key={r.key} data-moved={drag ? at >= drag.at && at < gone : undefined} data-line={line === at ? "before" : line === rows.length && at === rows.length - 1 ? "after" : undefined} style={{ "--level": r.level, "--to": drag?.level ?? 0 } as never}>
          <div className="tree-row">
            <button type="button" className="tree-grip" aria-label={`Move ${name}`} aria-describedby="tree-help" disabled={disabled} onPointerDown={down(at)} onPointerMove={move} onPointerUp={drop} onPointerCancel={cancel} onKeyDown={press(at)}><Drawing d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" /></button>
            <button type="button" className="tree-name" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.key)}><span className="hide">Level {r.level + 1}. </span><b>{name}{Object.values(r.mark).find(Boolean) && <> <em className="tree-mark">{r.mark.en || r.mark.fr}</em></>}</b><small>{r.to || (lack ? "" : "Only a heading")}{r.fill && " and the categories below it"}</small>{lack || nowhere ? <small className="tree-lack">{lack || nowhere}</small> : missing.length > 0 && <small className="tree-lack">No {missing.map((l) => LANGUAGE[l]).join(" or ")} yet</small>}</button>
            {!disabled && <span className="tree-do">
              {BUTTONS.map(([step_, say, d]) => <button key={step_} type="button" title={say} aria-label={`${say}: ${name}`} disabled={!STEPS[step_](rows, at)} onClick={() => step(step_, at)}><Drawing d={d} /></button>)}
              <button type="button" title="Remove" aria-label={`Remove ${name}${endOf(rows, at) > at + 1 ? " and what is under it" : ""}`} onClick={() => remove(at)}><Drawing d="M6 6l12 12M18 6L6 18" /></button>
            </span>}
          </div>
          {isOpen && <fieldset className="tree-form" disabled={disabled}><legend className="hide">{name}</legend>
            <div className="tree-words">{languages.map((l) => <label key={l}>{languages.length > 1 ? `Words in ${LANGUAGE[l]}` : "Words"}<input type="text" lang={l} maxLength={MENU_LETTERS} value={r.label[l] ?? ""} placeholder={languages.length > 1 ? Object.values(r.label).find(Boolean) : undefined} onChange={(e) => { const { [l]: _, ...rest } = r.label; change(at, { label: e.target.value ? { ...rest, [l]: e.target.value } : rest }) }} /></label>)}</div>
            <div className="tree-goes"><label>Goes to<input type="text" maxLength={500} value={r.to} placeholder="/products or https://…" onChange={(e) => change(at, { to: e.target.value.trim(), fill: r.fill && canFill(e.target.value.trim()) })} /></label>
              <PlaceChoice places={places} value={r.to} disabled={disabled} choose={(to, called, titles) => change(at, { to, fill: r.fill && canFill(to), ...(!Object.values(r.label).some(Boolean) && called ? { label: named(called, titles) } : {}) })} />
              {shop && <ProductFinder shop={typeof shop === "object" ? shop.id : shop} choose={(to, called) => change(at, { to, fill: false, ...(!Object.values(r.label).some(Boolean) ? { label: { [languages[0]!]: called.slice(0, MENU_LETTERS) } } : {}) })} />}
              <p className="tree-help">Leave it empty for a heading that only opens what is under it.</p></div>
            <div className="tree-words">{languages.map((l) => <label key={l}>{languages.length > 1 ? `A word after it, in ${LANGUAGE[l]}` : "A word after it"}<input type="text" lang={l} maxLength={MARK_LETTERS} value={r.mark[l] ?? ""} placeholder={l === "fr" ? "Nouveau" : "New"} onChange={(e) => { const { [l]: _, ...rest } = r.mark; change(at, { mark: e.target.value ? { ...rest, [l]: e.target.value } : rest }) }} /></label>)}</div>
            {canFill(r.to) && r.level < 2 && <label className="tree-tick"><input type="checkbox" checked={r.fill} onChange={(e) => change(at, { fill: e.target.checked })} />{r.to === "/categories" ? "Show all categories under it. New ones appear by themselves" : "Show the categories below this one under it. New ones appear by themselves"}</label>}
            {r.level < 2 && <button type="button" className="tree-add" disabled={full} onClick={() => add(endOf(rows, at), r.level + 1)}>Add a link under {name}</button>}
          </fieldset>}
        </li>
      })}
    </ol>}
    {!rows.length && <div className="tree-none"><p>This menu has no links yet.</p>{!disabled && begin.length > 0 && <><p className="tree-help">Start with one of these and change it, or add links one by one.</p><p className="tree-more">{begin.map((s) => <button key={s.name} type="button" className="tree-add" onClick={() => { redo(s.rows); setSaid(`${s.rows.length} links added`) }}>{s.name}<small>{s.rows.length === 1 ? "1 link" : `${s.rows.length} links`}</small></button>)}</p></>}</div>}
    {!disabled && <p className="tree-more">
      <button type="button" className="tree-add" disabled={full} onClick={() => add(rows.length, 0)}>Add a link</button>
      {!begin.length && !rows.some((r) => r.to === "/categories") && <button type="button" className="tree-add" disabled={full} onClick={() => { const { key: _, level: _l, ...has } = allCategories(languages); add(rows.length, 0, has) }}>Add all categories</button>}
      {before.current.length > 0 && <button type="button" className="tree-add" onClick={undo}>Undo</button>}
    </p>}
    {!disabled && full && <p className="tree-help" role="status">This menu is full: it can have {MENU_LINKS} links. Take one away to add another.</p>}
    {!disabled && places && <Several key={rows.length} groups={placesOf(places)} room={MENU_LINKS - rows.length} add={(chosen) => { redo([...rows, ...chosen.map((c) => newRow(0, { to: c.to, label: named(c.name, c.titles) }))]); setSaid(`${chosen.length} links added at the end`) }} />}
    <p className="hide" aria-live="polite">{said}</p>
  </div>
}

/** Ticks for everything the shop has, so that a whole menu doesn't take one form for each link. */
function Several({ groups, room, add }: { groups: ReturnType<typeof placesOf>; room: number; add: (chosen: ReturnType<typeof placesOf>[number]["places"]) => void }) {
  const [words, setWords] = useState(""), [ticked, setTicked] = useState<string[]>([]), all = groups.flatMap((g) => g.places)
  const fits = groups.map((g) => ({ ...g, places: g.places.filter((p) => `${p.name} ${p.to}`.toLowerCase().includes(words.trim().toLowerCase())) })).filter((g) => g.places.length)
  return <details className="tree-several"><summary>Add several at once</summary>
    <label>Look for<input type="search" value={words} placeholder="Pages, categories, articles" onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} /></label>
    <div className="tree-lists">{fits.map((g) => <fieldset key={g.name}><legend>{g.name}</legend>{g.places.slice(0, SHOWN).map((p) => <label key={p.to} className="tree-tick"><input type="checkbox" checked={ticked.includes(p.to)} disabled={!ticked.includes(p.to) && ticked.length >= room} onChange={(e) => setTicked(e.target.checked ? [...ticked, p.to] : ticked.filter((x) => x !== p.to))} /><span>{p.name}{!p.open && <small> (draft)</small>}</span></label>)}{g.places.length > SHOWN && <p className="tree-help">And {g.places.length - SHOWN} more. Type a word to find them.</p>}</fieldset>)}
      {!fits.length && <p className="tree-help" role="status">Nothing fits.</p>}</div>
    <button type="button" className="tree-add" disabled={!ticked.length} onClick={() => add(ticked.flatMap((to) => all.find((p) => p.to === to) ?? []))}>{ticked.length ? `Add ${ticked.length === 1 ? "1 link" : `${ticked.length} links`}` : "Add the ticked ones"}</button>
  </details>
}

/** Products are too many for a list, so somebody types a word and the shop's own search answers. */
function ProductFinder({ shop, choose }: { shop: number | string; choose: (to: string, name: string) => void }) {
  const [words, setWords] = useState(""), [found, setFound] = useState<FoundProducts["products"] | undefined>()
  useEffect(() => {
    if (words.trim().length < 2) { setFound(undefined); return }
    const stop = new AbortController(), wait = setTimeout(() => { fetch(`/api/shops/${shop}/find?q=${encodeURIComponent(words.trim())}`, { signal: stop.signal }).then((r) => (r.ok ? r.json() as Promise<FoundProducts> : { products: null })).then((a) => setFound(a.products), () => { if (!stop.signal.aborted) setFound(null) }) }, 300)
    return () => { clearTimeout(wait); stop.abort() }
  }, [words, shop])
  return <div className="tree-find"><label>Or find a product<input type="search" value={words} placeholder="Such as drill" onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }} /></label>
    <div role="status">{found === null ? <p className="tree-help">The shop didn’t answer. Copy the product’s address from the shop instead, from /products on.</p> : found?.length === 0 && <p className="tree-help">No product fits.</p>}</div>
    {found && found.length > 0 && <ul>{found.map((p) => <li key={p.to}><button type="button" onClick={() => { choose(p.to, p.name); setWords("") }}>{p.name}</button></li>)}</ul>}</div>
}

const WIDE = 1280
/** The preview beside the form is narrower than a computer, and there the shop shows a phone's menus. So it opens as the screen this menu is for: a computer's page is drawn smaller until it fits. Somebody who then chooses another size keeps it. */
function useFittingPreview(screens: string | undefined) {
  const { isLivePreviewing, setBreakpoint, setZoom } = useLivePreviewContext(), phone = screens === "phone"
  useEffect(() => {
    if (!isLivePreviewing) return
    // The pane has its width only once it stands there.
    const look = setInterval(() => {
      const room = document.querySelector(".live-preview-window")?.clientWidth
      if (!room) return
      clearInterval(look)
      setBreakpoint(phone ? "phone" : "responsive"); setZoom(phone ? 1 : Math.min(1, Math.floor((room / WIDE) * 100) / 100))
    }, 50)
    return () => clearInterval(look)
  }, [isLivePreviewing, phone, setBreakpoint, setZoom])
}
