import { type Block, linksOf, type Section } from "@/settings/content"
import { type Weak, weakWords } from "@/seo/advice"
import { idOf } from "./access"
import { weakText } from "./weak-text"

/** All texts of one shop at a glance: where each stands, what comes when, what is weak, and what search engines may list. Reads only, and only what it is given. */
type Doc = Record<string, any>
export type Kind = "pages" | "articles"
export type State = "draft" | "coming" | "open" | "over"
export type Row = {
  kind: Kind; id: number; name: string; title: string
  /** What customers see now, whatever the draft says. */ state: State
  /** The public text is different from the newest draft. */ changed: boolean
  ready: boolean; from?: string; until?: string; updatedAt: string
  /** Kept out of search engines by staff. */ hidden: boolean
  /** Languages of the shop it isn't written in. */ missing: string[]
  /** What could be better, in plain words. */ weak: string[]
  /** How many other texts, menus and home page parts lead to it. */ links: number
  /** An article nobody has looked at for a year. */ old: boolean
}
const YEAR = 365 * 86_400_000
const SAY: Record<Weak["problem"], string> = {
  title_long: "The title is too long for a search result", title_short: "The title is short", title_same: "Another text has the same title",
  description_missing: "No summary", description_long: "The summary is too long for a search result", description_short: "The summary is short", description_same: "Another text has the same summary", intro_short: "The introduction is short",
}
const LANGUAGES: Record<string, string> = { en: "English", fr: "French" }
const starts = (kind: Kind, d: Doc): string | undefined => (kind === "pages" ? d.from : d.date) ?? undefined
const first = (words: Doc | null | undefined, main: string) => words?.[main] || Object.values(words ?? {}).find(Boolean)

/** `drafts` and `open` were read in all languages: the newest version of each text, and the public one. `record`: the shop's latest draft in the shop's own form. */
export function rowsOf({ drafts, open, record, now = Date.now() }: { drafts: Record<Kind, Doc[]>; open: Record<Kind, Doc[]>; record: Doc; now?: number }): Row[] {
  const main = record.defaultLanguage ?? "en", spoken = (record.languages ?? [main]) as string[], content = record.content ?? {}, words = weakWords(record)
  // Every link of the shop's own, with the text it stands in, so that a text's link to itself counts for nothing.
  const links: { in: string; to: string }[] = [], add = (at: string, all: (string | undefined)[]) => { for (const to of all) if (to) links.push({ in: at, to: to.split(/[?#]/)[0]! }) }
  const inParts = (parts: Section[] = []) => parts.flatMap((p): (string | undefined)[] => (p.kind === "banner" ? [p.button?.to] : p.kind === "banners" ? p.banners.map((b) => b.button?.to) : p.kind === "promises" ? p.promises.map((x) => x.to) : p.kind === "words" ? Object.values(p.body).flat().flatMap((b) => linksOf(b as Block)) : []))
  const inMenu = (items: Doc[] = []): (string | undefined)[] => items.flatMap((i) => [i.to, ...inMenu(i.items)])
  add("", [content.notice?.to, ...[...(content.menu ?? []), ...(content.footer ?? []), ...(content.menus ?? []).flatMap((m: Doc) => m.items)].flatMap((i: Doc) => inMenu([i])), ...inParts(content.home)])
  for (const kind of ["pages", "articles"] as const) for (const x of (content[kind] ?? []) as Doc[]) add(`/${kind}/${x.name}`, [...Object.values((x.body ?? {}) as Record<string, Block[]>).flat().flatMap(linksOf), ...inParts(x.parts), ...(x.related ?? []).map((n: string) => `/articles/${n}`)])

  return (["pages", "articles"] as const).flatMap((kind) => drafts[kind].map((d): Row => {
    const shown = open[kind].find((x) => x.id === d.id && x._status === "published"), time = shown ?? d, from = starts(kind, time), until = time.until ?? undefined
    const state: State = !shown ? "draft" : until && Date.parse(until) <= now ? "over" : from && Date.parse(from) > now ? "coming" : "open"
    const at = `${kind === "pages" ? "page" : "article"} ${d.name}`, names = [d.name, ...((d.former ?? []) as Doc[]).map((f) => f.name)].map((n) => `/${kind}/${n}`), written = Object.keys(d.body ?? {}).filter((l) => d.body[l])
    const many = spoken.length > 1, inWords = (l: string, x: string) => (many ? `${x} (${LANGUAGES[l] ?? l})` : x)
    const weak = [
      ...(d.name ? words.filter((w) => w.where === at).map((w) => inWords(w.language, SAY[w.problem])) : ["It has no address yet"]),
      ...written.flatMap((l) => weakText(d.body[l], d.title?.[l]).filter((x) => !d.parts?.length || !/leads to another/.test(x)).map((x) => inWords(l, x.replace(/\.$/, "")))),
      ...(kind === "articles" && !idOf(d.picture) ? ["No picture"] : []),
    ]
    return { kind, id: d.id, name: d.name ?? "", title: first(d.title, main) ?? d.name ?? "No title yet", state, changed: Boolean(shown) && d._status !== "published", ready: d.ready === true, from, until, updatedAt: String(d.updatedAt), hidden: Boolean(time.hidden),
      missing: spoken.filter((l) => (written.length || kind === "articles" ? !written.includes(l) : !d.title?.[l])), weak, links: d.name ? new Set(links.filter((x) => names.includes(x.to) && x.in !== names[0]).map((x) => x.in || "menu")).size : 0,
      old: kind === "articles" && state === "open" && now - Date.parse(d.updated ?? d.date) > YEAR }
  }))
}
export type Moment = { at: string; what: "appears" | "goes"; row: Row }
/** What happens by itself in the days to come, the next one first. */
export const comingUp = (rows: Row[], now = Date.now()): Moment[] => rows.filter((r) => r.state === "coming" || r.state === "open").flatMap((row): Moment[] => [...(row.from && Date.parse(row.from) > now ? [{ at: row.from, what: "appears" as const, row }] : []), ...(row.until && Date.parse(row.until) > now ? [{ at: row.until, what: "goes" as const, row }] : [])]).sort((a, b) => a.at.localeCompare(b.at))
/** Whether search engines are offered a text: open, not hidden, and the shop has a country they may list. */
export const listed = (r: Row, countries: string[]) => r.state === "open" && !r.hidden && countries.length > 0
