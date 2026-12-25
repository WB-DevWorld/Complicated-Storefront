import { canFill, flat, MENU_LETTERS, MENU_LEVELS, MENU_LINKS, MENU_WIDTH, type MenuItem } from "@/settings/menus"
import { TARGET } from "@/settings/target"

/**
 * The links of a menu while staff work on them. No server code here, because the form uses it too.
 * A draft may miss words or a place to go. The shop's own rules (src/settings/menus.ts) decide what is public.
 */
const LANGUAGES = ["en", "fr"] as const
const row = (x: unknown): x is Record<string, unknown> => Boolean(x) && typeof x === "object" && !Array.isArray(x)

/** What was sent, with only what a menu knows. A sentence says why it can't be kept, not even as a draft. */
export function readItems(value: unknown): MenuItem[] | string {
  let fault = "", links = 0
  const read = (list: unknown, level: number): MenuItem[] => {
    if (list === undefined || list === null) return []
    if (!Array.isArray(list)) { fault ||= "These are not the links of a menu"; return [] }
    if (!list.length) return []
    if (level > MENU_LEVELS) { fault ||= `A menu has at most ${MENU_LEVELS} levels`; return [] }
    if (list.length > MENU_WIDTH) { fault ||= `At most ${MENU_WIDTH} links side by side`; return [] }
    return list.flatMap((x): MenuItem[] => {
      if (!row(x) || ++links > MENU_LINKS) { fault ||= links > MENU_LINKS ? `At most ${MENU_LINKS} links in one menu` : "These are not the links of a menu"; return [] }
      const said = row(x.label) ? x.label : {}, label: MenuItem["label"] = {}, to = typeof x.to === "string" ? x.to.trim() : ""
      for (const l of LANGUAGES) { const words = said[l]; if (typeof words === "string" && words.trim()) { label[l] = words.trim(); if (label[l].length > MENU_LETTERS) fault ||= `“${label[l].slice(0, 20)}…” is too long. A link has at most ${MENU_LETTERS} letters` } }
      if (to.length > 500) fault ||= "An address is too long"
      const items = read(x.items, level + 1)
      return [{ label, ...(to && { to }), ...(x.fill === true && canFill(to) && { fill: true }), ...(items.length && { items }) }]
    })
  }
  const items = read(value, 1)
  return fault || items
}

/** What a link still misses before the menu can be public. */
export const lacks = (i: MenuItem): string | null => (!Object.values(i.label).some(Boolean) ? "has no words yet"
  : i.to && !TARGET.test(i.to) ? "goes to an address that is not right. Start it with / for a page of this shop, or with https:// for another website"
  : !i.to && !i.items?.length ? "goes nowhere yet. Choose a place, or put links under it" : null)
/** The same for a whole menu, naming each link. */
export function faults(items: MenuItem[]): string[] {
  if (!items.length) return ["The menu has no links yet"]
  return flat(items).flatMap((i, n) => { const say = lacks(i); return say ? [`${Object.values(i.label).find(Boolean) ? `“${Object.values(i.label).find(Boolean)}”` : `Link ${n + 1}`} ${say}`] : [] })
}

/** For a look at a draft: only the links that are finished, and that lead somewhere. A half written one must not keep the whole shop from being shown. */
export function finished(items: MenuItem[], there: (to: string) => boolean): MenuItem[] {
  return items.flatMap((i) => {
    const under = finished(i.items ?? [], there), to = i.to && TARGET.test(i.to) && there(i.to) ? i.to : undefined
    if (!Object.values(i.label).some(Boolean) || (!to && !under.length)) return []
    return [{ label: i.label, ...(to && { to }), ...(to && i.fill && { fill: true }), ...(under.length && { items: under }) }]
  })
}

// ---- As rows, for the form ----
/** One link of the list on the screen. The links under it follow it, one level deeper. */
export type Row = { key: string; level: number; label: MenuItem["label"]; to: string; fill: boolean }
let made = 0
export const newRow = (level = 0, has: Partial<Row> = {}): Row => ({ key: `r${++made}`, level, label: {}, to: "", fill: false, ...has })
export const toRows = (items: MenuItem[] | null | undefined, level = 0): Row[] => (Array.isArray(items) ? items : []).flatMap((i) => [newRow(level, { label: i?.label ?? {}, to: i?.to ?? "", fill: Boolean(i?.fill) }), ...toRows(i?.items, level + 1)])
export function toItems(rows: Row[]): MenuItem[] {
  const top: MenuItem[] = [], open: MenuItem[] = []
  for (const r of rows) {
    const item: MenuItem = { label: r.label, ...(r.to && { to: r.to }), ...(r.fill && canFill(r.to) && { fill: true }) }, above = open[r.level - 1]
    if (r.level && above) (above.items ??= []).push(item); else top.push(item)
    open.length = r.level; open.push(item)
  }
  return top
}
/** The row and all that is under it: the first number after them. */
export const endOf = (rows: Row[], at: number) => { let end = at + 1; while (end < rows.length && rows[end]!.level > rows[at]!.level) end++; return end }
export const parentOf = (rows: Row[], at: number) => { for (let i = at - 1; i >= 0; i--) if (rows[i]!.level < rows[at]!.level) return i; return -1 }

/**
 * Where a row may go, with what is under it: `to` counts the rows without them, `level` is the level somebody asks for.
 * Null: it doesn't fit there. The rows after it never change what they are under.
 */
export function moved(rows: Row[], at: number, to: number, level: number): Row[] | null {
  const end = endOf(rows, at), block = rows.slice(at, end), rest = [...rows.slice(0, at), ...rows.slice(end)]
  if (to < 0 || to > rest.length) return null
  const deep = Math.max(...block.map((r) => r.level)) - block[0]!.level
  const least = rest[to]?.level ?? 0, most = Math.min(to ? rest[to - 1]!.level + 1 : 0, MENU_LEVELS - 1 - deep)
  if (least > most) return null
  const now = Math.min(Math.max(level, least), most), by = now - block[0]!.level
  return [...rest.slice(0, to), ...block.map((r) => ({ ...r, level: r.level + by })), ...rest.slice(to)]
}
/** The four steps, for the buttons and the arrow keys. Null: there is no such step. */
export const STEPS = {
  up(rows: Row[], at: number) {
    const level = rows[at]!.level
    for (let i = at - 1; i >= 0 && rows[i]!.level >= level; i--) if (rows[i]!.level === level) return moved(rows, at, i, level)
    return null
  },
  down(rows: Row[], at: number) {
    const end = endOf(rows, at)
    return rows[end]?.level === rows[at]!.level ? moved(rows, at, endOf(rows, end) - (end - at), rows[at]!.level) : null
  },
  /** Under the link before it. */
  in(rows: Row[], at: number) {
    const level = rows[at]!.level, next = at > 0 && rows[at - 1]!.level >= level ? moved(rows, at, at, level + 1) : null
    return next && next[at]!.level === level + 1 ? next : null
  },
  /** Beside the link it is under, after it. */
  out(rows: Row[], at: number) {
    const above = parentOf(rows, at)
    return above < 0 ? null : moved(rows, at, endOf(rows, above) - (endOf(rows, at) - at), rows[at]!.level - 1)
  },
}
export type StepName = keyof typeof STEPS
