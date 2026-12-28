import { inTime } from "./articles"
import type { Language, Storefront } from "./config"

export type OwnPage = Storefront["content"]["pages"][number]
/** The shop's own pages whose time has come and not gone. */
export const pagesOf = (shop: Storefront, now = Date.now()): OwnPage[] => shop.content.pages.filter((p) => inTime(shop, p.from, p.until, now))
/** The languages a page is written in. A landing page without a text of its own is in the languages of its title. */
export const pageLanguages = (p: Pick<OwnPage, "body" | "title">): Language[] => { const body = Object.keys(p.body); return (body.length ? body : Object.keys(p.title)) as Language[] }
