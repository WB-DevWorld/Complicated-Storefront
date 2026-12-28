import type { Language, Storefront } from "./config"

export type Article = Storefront["content"]["articles"][number]
export type Topic = Storefront["content"]["topics"][number]
/** Whether customers see it at this moment. A preview shows it before and after its time too, so staff can look at it. */
export const inTime = (shop: Storefront, from: string | undefined, until: string | undefined, now: number) =>
  shop.preview || ((!from || Date.parse(from) <= now) && (!until || Date.parse(until) > now))
/** The articles whose time has come and not gone, newest first. */
export const articlesOf = (shop: Storefront, now = Date.now()): Article[] =>
  shop.content.articles.filter((a) => inTime(shop, a.date, a.until, now)).sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || a.name.localeCompare(b.name))
export const articleTail = (a: Pick<Article, "name">) => `/articles/${a.name}`
/** When its words last changed, as staff say. A day before it came out is not a change readers saw. */
export const changedOn = (a: Article) => (a.updated && Date.parse(a.updated) > Date.parse(a.date) ? a.updated : a.date)
/** Languages somebody can read articles in. */
export const articleLanguages = (shop: Storefront): Language[] => { const all = articlesOf(shop); return shop.languages.filter((l) => all.some((a) => a.body[l])) }

/** Where a text went that had this name before. Only when people can see it now. */
export const renamed = <T extends { name: string; former: string[] }>(seen: T[], name: string) => seen.find((x) => x.former.includes(name))?.name

/** What an article leads on to: those staff chose, then those about the same things, then the newest. */
export function readNext(shop: Storefront, article: Article, most: number): Article[] {
  const others = articlesOf(shop).filter((a) => a.name !== article.name)
  const chosen = article.related.flatMap((n) => others.find((a) => a.name === n) ?? [])
  const shared = (a: Article) => a.topics.filter((t) => article.topics.includes(t)).length
  return [...new Set([...chosen, ...others.filter(shared).sort((a, b) => shared(b) - shared(a)), ...others])].slice(0, most)
}
/** The newest articles that staff wrote about this product. */
export const aboutProduct = (shop: Storefront, handle: string, most: number) => articlesOf(shop).filter((a) => !a.hidden && a.products.includes(handle)).slice(0, most)

export const topicTail = (t: Pick<Topic, "name">) => `/articles/topics/${t.name}`
export const articlesAbout = (shop: Storefront, topic: Pick<Topic, "name">) => articlesOf(shop).filter((a) => a.topics.includes(topic.name))
/** The topics somebody can read about now, in the order staff gave them. */
export const topicsOf = (shop: Storefront) => { const used = new Set(articlesOf(shop).flatMap((a) => a.topics)); return shop.content.topics.filter((t) => used.has(t.name)) }
/** From so many articles a topic is worth finding in a search. */
const ENOUGH = 2
/**
 * The languages in which search engines may list a topic's page: it has a title there and enough
 * articles, and it isn't the same list as /articles.
 */
export function topicLanguages(shop: Storefront, topic: Topic): Language[] {
  const all = articlesOf(shop).filter((a) => !a.hidden), mine = all.filter((a) => a.topics.includes(topic.name))
  return topic.hidden ? [] : shop.languages.filter((l) => { const here = mine.filter((a) => a.body[l]).length; return topic.title[l] && here >= ENOUGH && here < all.filter((a) => a.body[l]).length })
}
