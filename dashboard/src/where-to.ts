import type { Places } from "./places"

/** Where a link in a shop can go, as the forms offer it. No server code and no form here, so both can use it. */
export const FIXED = { "/products": "All products", "/categories": "All categories", "/brands": "All brands", "/articles": "All articles", "/prices": "Price lists, from 8 products with a price", "/quick-order": "Quick order", "/newsletter": "Newsletter", "/sell-with-us": "Businesses ask to join, once it is switched on", "/order": "Follow an order", "/account": "The customer's account", "/basket": "The basket" }
/** The words such a link starts with. */
const WORDS: Partial<Record<string, Titles>> = {
  "/products": { en: "All products", fr: "Tous les produits" }, "/categories": { en: "All categories", fr: "Toutes les catégories" }, "/brands": { en: "All brands", fr: "Toutes les marques" }, "/articles": { en: "All articles", fr: "Tous les articles" },
  "/prices": { en: "Price lists", fr: "Listes de prix" }, "/quick-order": { en: "Quick order", fr: "Commande rapide" }, "/newsletter": { en: "Newsletter", fr: "Lettre d’information" }, "/sell-with-us": { en: "Sell with us", fr: "Vendre avec nous" }, "/order": { en: "Follow an order", fr: "Suivre une commande" }, "/account": { en: "My account", fr: "Mon compte" }, "/basket": { en: "Basket", fr: "Panier" },
}
export const LISTS = { category: ["categories", "Categories"], collection: ["collections", "Collections"], brand: ["brands", "Brands"] } as const
export type Kind = keyof typeof LISTS
export type Titles = Partial<Record<"en" | "fr", string>>
export const kinds = Object.keys(LISTS) as Kind[]

const textAt = (places: Places, to: string | null | undefined) => {
  const [, at, name = ""] = /^\/(pages|articles\/topics|articles)\/([^/?#]+)/.exec(to ?? "") ?? []
  return at ? { what: at === "pages" ? "page" : at === "articles" ? "article" : "topic", known: (at === "articles/topics" ? places.topics : places[at as "pages" | "articles"]).find((p) => p.name === name) } : null
}
export const titlesAt = (places: Places, to: string) => WORDS[to] ?? textAt(places, to)?.known?.titles
/** What is wrong with where a link goes, when the shop's own lists can tell. */
export function wordOn(places: Places, to: string | null | undefined): string | null {
  const text = textAt(places, to)
  if (text) return !text.known ? `This shop has no ${text.what} with this address yet.` : text.known.open ? null : `This ${text.what} isn’t public yet. Publish it first.`
  const [, list, handle = ""] = /^\/(categories|collections|brands)\/([^/?#]+)$/.exec(to ?? "") ?? [], kind = kinds.find((k) => LISTS[k][0] === list), had = kind && places.lists?.[kind]
  return had && !had.some((x) => x.handle === decoded(handle)) ? `The shop has no ${kind} with this address now.` : null
}
const decoded = (x: string) => { try { return decodeURIComponent(x) } catch { return x } }
/** Everything of the shop a link can go to, in groups, to choose several at once. */
export const placesOf = (places: Places): { name: string; places: { to: string; name: string; titles?: Titles; open: boolean }[] }[] => [
  { name: "Pages", places: places.pages.map((p) => ({ to: `/pages/${p.name}`, name: p.title, titles: p.titles, open: p.open })) },
  ...kinds.map((k) => ({ name: LISTS[k][1] as string, places: (places.lists?.[k] ?? []).map((x) => ({ to: `/${LISTS[k][0]}/${x.handle}`, name: x.name, open: true })) })),
  { name: "Articles", places: places.articles.map((p) => ({ to: `/articles/${p.name}`, name: p.title, titles: p.titles, open: p.open })) },
  { name: "Topics of articles", places: places.topics.map((p) => ({ to: `/articles/topics/${p.name}`, name: p.title, titles: p.titles, open: true })) },
  { name: "The shop", places: Object.entries(FIXED).map(([to, name]) => ({ to, name, titles: WORDS[to], open: true })) },
].filter((g) => g.places.length)
