"use client"
import { useDocumentInfo, useFormFields, useLocale } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import { MARK } from "../starts"
import { usePlaces } from "./places"

const TITLE = 60, WORDS = 155
const cut = (s: string, most: number) => (s.length <= most ? s : `${s.slice(0, s.lastIndexOf(" ", most - 1) > most / 2 ? s.lastIndexOf(" ", most - 1) : most - 1)} …`)
type Upload = number | { id: number; url?: string } | null | undefined
function usePicture(value: Upload) {
  const id = typeof value === "object" ? value?.id : value, [url, setUrl] = useState<string>()
  useEffect(() => {
    setUrl(undefined)
    if (!id) return
    const stop = new AbortController()
    fetch(`/api/pictures/${id}?depth=0`, { signal: stop.signal }).then((r) => (r.ok ? r.json() : null)).then((x: { url?: string } | null) => setUrl(x?.url), () => undefined)
    return () => stop.abort()
  }, [id])
  return url
}
/** The first words of the text, as the shop takes them when nobody wrote a summary. */
type Node = { type?: string; text?: string; children?: Node[] }
const said = (n: Node): string => n.text ?? (n.children ?? []).map(said).join("")
const opening = (state: unknown) => ((state as { root?: Node } | null)?.root?.children ?? []).filter((n) => n.type === "paragraph").map(said).filter((x) => !x.startsWith(MARK)).join(" ").trim()

/** How a text shows in a search result and in a chat, while it is written. Google writes its own words now and then. */
export function SeenInSearch() {
  const article = useDocumentInfo().collectionSlug === "articles", places = usePlaces(), locale = useLocale()
  const at = useFormFields(([f]) => ({ title: f.title?.value, search: f.searchTitle?.value, about: f.description?.value, name: f.name?.value, body: f.body?.value, hidden: f.hidden?.value, shareTitle: f["share.title"]?.value, shareAbout: f["share.description"]?.value, picture: f.picture?.value, sharePicture: f["share.picture"]?.value }) as Record<string, unknown>)
  const picture = usePicture((at.sharePicture ?? at.picture) as Upload), word = (x: unknown) => (typeof x === "string" ? x.trim() : "")
  const title = word(at.search) || word(at.title), about = word(at.about) || opening(at.body)
  if (!title) return null
  const shop = places?.shop ?? "", site = (places?.address ?? "").replace(/^https?:\/\//, ""), whole = shop ? `${title} | ${shop}` : title
  const long = (what: string, now: number, most: number) => <span data-long={now > most}>{what}: {now} of about {most} letters</span>
  return <section className="seen" aria-label="How it looks in search results and when shared">
    <div><h3>In search results</h3>
      {at.hidden ? <p className="seen__none">Search engines are told to leave it out.</p> : <div className="seen__result" lang={locale?.code}><small><b>{shop}</b> {[site.split("/")[0], ...site.split("/").slice(1), article ? "articles" : "pages", word(at.name)].filter(Boolean).join(" › ")}</small><p className="seen__title">{cut(whole, TITLE)}</p><p>{cut(about || "Nothing yet: write a summary.", WORDS)}</p></div>}
      <p className="seen__count">{long("Title", title.length, TITLE)}{long("Summary", word(at.about).length, WORDS)}</p></div>
    <div><h3>When somebody shares it</h3>
      <div className="seen__card" lang={locale?.code}>{picture ? <img src={picture} alt="" /> : <span className="seen__blank">No picture</span>}<div><small>{site.split("/")[0]}</small><b>{cut(word(at.shareTitle) || word(at.title) || title, 90)}</b><p>{cut(word(at.shareAbout) || about, 120)}</p></div></div></div>
  </section>
}
