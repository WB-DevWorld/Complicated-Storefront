"use client"
import { useRowLabel } from "@payloadcms/ui"

/** What a row of a list is called while it is closed: its own words, not "Link 01". */
type Any = Record<string, any>
const cut = (s: unknown) => { const t = String(s ?? "").trim(); return t.length > 60 ? `${t.slice(0, 57)}…` : t }
export function RowName({ what }: { what: string }) {
  const { data = {}, rowNumber } = useRowLabel<Any>(), d = data ?? {}
  const name = cut(d.title || d.label || d.words || d.host || d.url || d.from || (d.kind && d.handle ? d.handle : d.handle) || (d.country && String(d.country).toUpperCase())), to = cut(d.to)
  return <span className="row-name"><b>{name || `${what} ${(rowNumber ?? 0) + 1}`}</b>{!name && <small>nothing written yet</small>}{to && <small>→ {to}</small>}{d.kind && <small>{d.kind}</small>}</span>
}
/** A part of the home page: what it is, and its title. */
export function PartName({ what }: { what: string }) {
  const { data = {} } = useRowLabel<Any>(), d = data ?? {}
  const rows = (Array.isArray(d.promises) ? d.promises : Array.isArray(d.banners) ? d.banners : []) as Any[]
  const name = cut(d.title || rows.map((r) => r?.title).filter(Boolean).join(", ") || d.handle)
  return <span className="row-name"><b>{what}</b>{name && <small>{name}</small>}</span>
}
