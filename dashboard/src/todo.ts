import { type ShopWords, type Weak, weakWords } from "@/seo/advice"

/** What a shop still misses before it is worth showing. Advice for the first page: none of it stops a shop from being published. */
type Doc = Record<string, any>
export type Step = { say: string; done: boolean; tab?: Tab; field?: string; to?: string; locale?: string; /** It counts for opening the shop too (ready.ts), under this name. */ opening?: string }
/** The parts of a shop's form, by the word in a link such as /admin/collections/shops/3#words. */
export const TABS = { look: "Look and contact", words: "Words and links", trust: "Trust and service", help: "Help", search: "Search engines", address: "Address", selling: "Countries and payment", connections: "Connections" } as const
export type Tab = keyof typeof TABS
export const stepLink = (shop: number | string, s: Pick<Step, "tab" | "field" | "to" | "locale">) =>
  s.to ?? `/admin/collections/shops/${shop}${s.locale ? `?locale=${s.locale}` : ""}${s.tab ? `#${s.tab}${s.field ? `:${s.field}` : ""}` : ""}`

const LANGUAGES: Record<string, string> = { en: "English", fr: "French" }
/** How many texts of a record are written in one of the shop's languages and not in the other. */
export function untranslated(value: unknown, language: string, all: string[]): number {
  if (!value || typeof value !== "object") return 0
  if (Array.isArray(value)) return value.reduce<number>((n, v) => n + untranslated(v, language, all), 0)
  const keys = Object.keys(value)
  if (keys.length && keys.every((k) => k in LANGUAGES)) return !keys.includes(language) && keys.some((k) => all.includes(k)) ? 1 : 0
  return Object.values(value).reduce<number>((n, v) => n + untranslated(v, language, all), 0)
}

/** `record` is the shop's latest draft in the shop's own form (record.ts), with its pages and articles. */
export function stepsOf(record: Doc, owner: boolean): Step[] {
  const { brand = {}, content = {}, seo = {} } = record, pages = (content.pages ?? []) as Doc[], languages = (record.languages ?? []) as string[]
  const linked = JSON.stringify([content.menu, content.footer, content.menus ?? [], content.home ?? []])
  const page = (name: string, say: string, ...names: string[]): Step => ({ say, done: pages.some((p) => [name, ...names].includes(p.name)), to: `/admin/collections/pages/create`, opening: name })
  const main = record.defaultLanguage ?? "en", said = main === "en" ? "" : `, in ${LANGUAGES[main]}`
  return [
    { say: "Add the logo", done: Boolean(brand.logoUrl), tab: "look", field: "look__logo", opening: "logo" },
    { say: "Add the picture for a phone's home screen", done: Boolean(brand.icon ?? brand.icons), tab: "look", field: "look__icon" },
    { say: "Give a phone number, a WhatsApp number or an email", done: Boolean(brand.phone || brand.whatsapp || brand.email), tab: "look", field: "look__phone", opening: "contactDetails" },
    { say: `Write one line that says what the shop sells${said}`, done: Boolean(brand.tagline?.[main]), tab: "look", field: "look__tagline", locale: main, opening: "tagline" },
    { say: "Arrange the home page", done: Boolean(content.home?.length), tab: "words", field: "content__home" },
    page("delivery", "Write the page about delivery"), page("returns", "Write the page about returns"), page("privacy", "Write the page about privacy", "privacy-policy"), page("contact", "Write the page about contacting the shop"),
    { say: "Link the pages at the bottom of the shop", done: pages.length > 0 && pages.some((p) => linked.includes(`/pages/${p.name}"`)), tab: "words", field: "content__footer" },
    { say: `Write the home page's title and description for search engines${said}`, done: Boolean(seo.home?.[main]?.title && seo.home?.[main]?.description), tab: "search", field: "search__homeTitle", locale: main },
    ...languages.filter((l) => l !== main).map((l): Step => {
      const n = untranslated({ tagline: brand.tagline, content, lists: seo.lists, payments: record.payments }, l, languages)
      return { say: n ? `Write the ${LANGUAGES[l]} for ${n === 1 ? "one text" : `${n} texts`}` : `Everything is written in ${LANGUAGES[l]} too`, done: !n, tab: "words", locale: l }
    }),
    ...(owner ? [{ say: "Put in the shop's Medusa key", done: Boolean(record.medusa?.publishableKeyEnv), to: "/admin/collections/keys/create" }, { say: "Choose the countries where customers may pay", done: Boolean(record.checkoutCountries?.length), tab: "selling" as const, field: "selling__checkoutCountries" }] : []),
  ]
}
export const weakIn = (record: Doc): Weak[] => weakWords(record as ShopWords)
