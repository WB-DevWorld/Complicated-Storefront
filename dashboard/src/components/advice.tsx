"use client"
import { useAllFormFields, useDocumentInfo, useFormFields, useLocale } from "@payloadcms/ui"
import { reduceFieldsToValues } from "payload/shared"
import { type Idea, linkIdeas, weakText } from "../weak-text"
import { usePlaces } from "./places"
import type { Places } from "../places"
import { MARK } from "../starts"
import { type Problem, type ShopWords, type Weak, weakWords } from "@/seo/advice"

const SAY: Record<Problem, string> = {
  title_long: "The title is long. Search engines will cut it.", title_short: "The title is short. Say what is there.", title_same: "Another page has the same title.",
  description_missing: "There is no description.", description_long: "The description is long. Search engines will cut it.", description_short: "The description is short.", description_same: "Another page has the same description.",
  intro_short: "The introduction is short.",
}
const LANGUAGES: Record<string, string> = { en: "English", fr: "French" }
const place = (where: string) => (where === "home" ? "Home page" : where.charAt(0).toUpperCase() + where.slice(1).trim())

/** Advice only: none of it stops a shop from being published. */
export function Advice({ found, open = false }: { found: Weak[]; open?: boolean }) {
  if (!found.length) return null
  return <details open={open} className="search-advice">
    <summary>{found.length === 1 ? "One thing" : `${found.length} things`} to improve for search engines</summary>
    <ul>{found.slice(0, 50).map((x, i) => <li key={i}>{place(x.where)}, {LANGUAGES[x.language] ?? x.language}: {SAY[x.problem]}</li>)}</ul>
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
  const article = useDocumentInfo().collectionSlug === "articles", places = usePlaces(), title = useFormFields(([f]) => String(f.title?.value ?? "")), name = useFormFields(([f]) => f.name?.value)
  const found = useWritten((page, said) => ({ content: { pages: [{ name: page.name ?? "", hidden: page.hidden, title: said(page.title), searchTitle: said(page.searchTitle), description: said(page.description) }] } }))
  const body = useFormFields(([f]) => f.body?.value), parts = useFormFields(([f]) => f.parts?.rows?.length ?? 0), more = parts ? weakText(body).filter((x) => x.includes(MARK)) : weakText(body, title)
  const ideas = linkIdeas(body, spots(places), name ? `/${article ? "articles" : "pages"}/${name}` : undefined)
  return <><Advice found={article ? found.map((x) => ({ ...x, where: x.where.replace(/^page/, "article") })) : found} open />{more.length > 0 && <details open className="search-advice"><summary>{more.length === 1 ? "One thing" : `${more.length} things`} to improve in the text</summary><ul>{more.map((x) => <li key={x}>{x}</li>)}</ul></details>}
    {ideas.length > 0 && <details open className="search-advice"><summary>Links you could add</summary><ul>{ideas.map((x) => <li key={x.to}>The text speaks of “{x.name}”. It could lead to <code>{x.to}</code></li>)}</ul></details>}</>
}
/** What the shop has that a text can speak of. */
const spots = (p: Places | null): Idea[] => !p ? [] : [
  ...p.pages.filter((x) => x.open).map((x) => ({ name: x.title, to: `/pages/${x.name}` })), ...p.articles.filter((x) => x.open).map((x) => ({ name: x.title, to: `/articles/${x.name}` })), ...p.topics.map((x) => ({ name: x.title, to: `/articles/topics/${x.name}` })),
  ...(p.lists ? [...p.lists.category.map((x) => ({ name: x.name, to: `/categories/${x.handle}` })), ...p.lists.collection.map((x) => ({ name: x.name, to: `/collections/${x.handle}` })), ...p.lists.brand.map((x) => ({ name: x.name, to: `/brands/${x.handle}` }))] : []),
]
