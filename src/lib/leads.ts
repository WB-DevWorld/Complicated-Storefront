import type { Storefront } from "./config"
import { articlesOf, topicsOf } from "./articles"
import { pagesOf } from "./pages"

/** A page or an article that has another name now is linked by that one, so nobody goes round by the old address. */
export function today({ content }: Storefront, to: string) {
  const [, kind, name] = /^\/(pages|articles)\/([^/?#]+)/.exec(to) ?? [], now = name && content[kind as "pages" | "articles"].find((x) => x.name === name || x.former.includes(name))?.name
  return now ? to.replace(name!, now) : to
}
/** Whether a link leads somewhere now. A page or an article outside its time answers 404, and so does a topic without articles. */
export function leads(shop: Storefront, to: string) {
  const [, path, name] = /^\/(pages|articles\/topics|articles)\/([^/?#.]+)(?=[?#]|$)/.exec(to) ?? []
  if (!name) return true
  if (path === "articles/topics") return topicsOf(shop).some((x) => x.name === name)
  return (path === "pages" ? pagesOf(shop) : articlesOf(shop)).some((x) => x.name === name || x.former.includes(name))
}
