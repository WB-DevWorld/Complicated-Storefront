import type { Language, Storefront } from "./config"

export type Article = Storefront["content"]["articles"][number]
/** The articles whose time has come, newest first. A preview shows later ones too, so staff can look at them. */
export const articlesOf = (shop: Storefront, now = Date.now()): Article[] =>
  shop.content.articles.filter((a) => shop.preview || Date.parse(a.date) <= now).sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || a.name.localeCompare(b.name))
export const articleTail = (a: Pick<Article, "name">) => `/articles/${a.name}`
/** When its words last changed, as staff say. A day before it came out is not a change readers saw. */
export const changedOn = (a: Article) => (a.updated && Date.parse(a.updated) > Date.parse(a.date) ? a.updated : a.date)
/** Languages somebody can read articles in. */
export const articleLanguages = (shop: Storefront): Language[] => { const all = articlesOf(shop); return shop.languages.filter((l) => all.some((a) => a.body[l])) }
