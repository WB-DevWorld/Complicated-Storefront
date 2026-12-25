"use client"
import { useDocumentForm, useDocumentInfo, useField, useFormFields } from "@payloadcms/ui"
import { useEffect, useState } from "react"
import type { Places } from "../places"

/** One question for the whole form, however many links it has. Asked again after a minute. */
const asked = new Map<unknown, { at: number; answer: Promise<Places | null> }>()
/** The shop whose form this is, or the one a page or article belongs to. Inside a text, a table or a button has a small form of its own, so this asks the whole document's. */
export function useShop(): number | string | undefined {
  const { id, collectionSlug, savedDocumentData } = useDocumentInfo(), inside = useDocumentForm(), beside = useFormFields(([f]) => f.shop?.value)
  if (collectionSlug === "shops") return id
  const shop = (inside?.getDataByPath?.("shop") ?? beside ?? savedDocumentData?.shop) as unknown
  return (shop && typeof shop === "object" ? (shop as { id?: number }).id : (shop as number | undefined)) ?? undefined
}
export function usePlaces(shop?: number | string | null) {
  const here = useShop(), id = shop === undefined ? here : shop, [places, setPlaces] = useState<Places | null>(null)
  useEffect(() => {
    if (!id) return
    let stop = false, had = asked.get(id)
    if (!had || Date.now() - had.at > 60_000) asked.set(id, had = { at: Date.now(), answer: fetch(`/api/shops/${id}/places`).then((r) => (r.ok ? r.json() as Promise<Places> : null), () => null) })
    void had.answer.then((p) => { if (!stop) setPlaces(p) })
    return () => { stop = true }
  }, [id])
  return places
}

const FIXED = { "/products": "All products", "/categories": "All categories", "/brands": "All brands", "/articles": "All articles", "/prices": "Price lists", "/quick-order": "Quick order", "/newsletter": "Newsletter", "/order": "Follow an order", "/account": "The customer's account", "/basket": "The basket" }
const LISTS = { category: ["categories", "Categories"], collection: ["collections", "Collections"], brand: ["brands", "Brands"] } as const
type Kind = keyof typeof LISTS
const kinds = Object.keys(LISTS) as Kind[]

/** Under a link's address: choose where it goes, and a word when it goes nowhere. The address can still be typed, also one on another site. */
export function LinkPlaces({ path }: { path: string }) {
  const { value, setValue, disabled } = useField<string>({ path }), places = usePlaces()
  return <PlaceChoice places={places} value={value} choose={(to) => setValue(to)} disabled={disabled} />
}
/** `choose` is also told the name of the place, for a link that has no words yet. */
export function PlaceChoice({ places, value, choose, disabled }: { places: Places | null; value?: string | null; choose: (to: string, name: string) => void; disabled?: boolean }) {
  if (!places) return null
  const own = (list: Places["pages"], at: string) => list.map((p) => <option key={p.name} value={`/${at}/${p.name}`} data-name={p.title}>{p.title}{p.open ? "" : " (draft)"}</option>)
  const [, at, name = ""] = /^\/(pages|articles\/topics|articles)\/([^/?#]+)/.exec(value ?? "") ?? [], what = at === "pages" ? "page" : at === "articles" ? "article" : "topic", known = at && (at === "articles/topics" ? places.topics : places[at as "pages" | "articles"]).find((p) => p.name === name)
  const listed = kinds.flatMap((k) => (places.lists?.[k] ?? []).map((x) => `/${LISTS[k][0]}/${x.handle}`))
  const all = [...Object.keys(FIXED), ...places.pages.map((p) => `/pages/${p.name}`), ...places.articles.map((p) => `/articles/${p.name}`), ...places.topics.map((p) => `/articles/topics/${p.name}`), ...listed]
  return <>
    {!disabled && <select className="places" aria-label="Choose where it goes" value={value && all.includes(value) ? value : ""} onChange={(e) => { if (e.target.value) choose(e.target.value, e.target.selectedOptions[0]?.dataset.name ?? "") }}>
      <option value="">Choose from this shop…</option>
      {places.pages.length > 0 && <optgroup label="Pages">{own(places.pages, "pages")}</optgroup>}
      <optgroup label="The shop">{Object.entries(FIXED).map(([to, name]) => <option key={to} value={to} data-name={name}>{name}</option>)}</optgroup>
      {kinds.map((k) => (places.lists?.[k].length ? <optgroup key={k} label={LISTS[k][1]}>{places.lists[k].map((x) => <option key={x.handle} value={`/${LISTS[k][0]}/${x.handle}`} data-name={x.name}>{x.name}</option>)}</optgroup> : null))}
      {places.articles.length > 0 && <optgroup label="Articles">{own(places.articles, "articles")}</optgroup>}
      {places.topics.length > 0 && <optgroup label="Topics of articles">{own(places.topics, "articles/topics")}</optgroup>}
    </select>}
    {at && !known && <p className="places-word" role="status">This shop has no {what} with this address yet.</p>}
    {known && !known.open && <p className="places-word" role="status">This {what} isn’t public yet. Publish it first.</p>}
  </>
}

/** For a list of products: its name in Medusa, chosen from what the shop has. */
export function ListPlaces({ path, of }: { path: string; of?: Kind }) {
  const { value, setValue, disabled } = useField<string>({ path }), places = usePlaces()
  const beside = useFormFields(([f]) => f[path.replace(/handle$/, "kind")]?.value) as Kind | undefined, kind = of ?? beside, list = (kind && places?.lists?.[kind]) || []
  if (!list.length || !kind) return null
  const known = list.some((x) => x.handle === value)
  return <>
    {!disabled && <select className="places" aria-label="Choose the list" value={known ? value : ""} onChange={(e) => { if (e.target.value) setValue(e.target.value) }}><option value="">{`Choose from the shop’s ${LISTS[kind][0]}…`}</option>{list.map((x) => <option key={x.handle} value={x.handle}>{x.name}</option>)}</select>}
    {value && !known && <p className="places-word" role="status">The shop has none with this name now.</p>}
  </>
}
