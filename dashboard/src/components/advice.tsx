"use client"
import { useAllFormFields, useLocale } from "@payloadcms/ui"
import { reduceFieldsToValues } from "payload/shared"
import { type Problem, type ShopWords, type Weak, weakWords } from "@/seo/advice"

const SAY: Record<Problem, string> = {
  title_long: "The title is long. Search engines will cut it.", title_short: "The title is short. Say what is there.", title_same: "Another page has the same title.",
  description_missing: "There is no description.", description_long: "The description is long. Search engines will cut it.", description_short: "The description is short.", description_same: "Another page has the same description.",
  intro_short: "The introduction is short.",
}
const LANGUAGES: Record<string, string> = { en: "English", fr: "French" }
const place = (where: string) => (where === "home" ? "Home page" : where.charAt(0).toUpperCase() + where.slice(1))

/** Advice only: none of it stops a shop from being published. */
export function Advice({ found, open = false }: { found: Weak[]; open?: boolean }) {
  if (!found.length) return null
  return <details open={open} className="search-advice" style={{ marginBlock: 8 }}>
    <summary>{found.length === 1 ? "One thing" : `${found.length} things`} to improve for search engines</summary>
    <ul style={{ margin: "4px 0 16px", paddingLeft: 20 }}>{found.slice(0, 50).map((x, i) => <li key={i}>{place(x.where)}, {LANGUAGES[x.language] ?? x.language}: {SAY[x.problem]}</li>)}</ul>
  </details>
}

/** What the form holds now, before it is saved, in the language that is open. */
function useWritten(record: (form: any, said: (words?: string) => Record<string, string | undefined>) => ShopWords) {
  const [fields] = useAllFormFields(), locale = useLocale()
  return weakWords(record(reduceFieldsToValues(fields, true), (words) => (words && locale ? { [locale.code]: words } : {})))
}
export function ShopAdvice() {
  const found = useWritten(({ search }, said) => ({ seo: {
    home: Object.fromEntries(Object.keys(said("x")).map((l) => [l, { title: search?.homeTitle, description: search?.homeDescription }])),
    // An empty list is the number 0 in the form.
    lists: (Array.isArray(search?.lists) ? search.lists : []).map((x: any) => ({ kind: x.kind, handle: x.handle, hidden: x.hidden, title: said(x.title), description: said(x.description), intro: said(x.intro) })),
  } }))
  return <Advice found={found} open />
}
export function PageAdvice() {
  const found = useWritten((page, said) => ({ content: { pages: [{ name: page.name ?? "", hidden: page.hidden, title: said(page.title), description: said(page.description) }] } }))
  return <Advice found={found} open />
}
