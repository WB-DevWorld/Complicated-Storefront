import { z } from "zod"
import { menuSettings, menuTargets } from "./menus"
import { ownPicture } from "./picture"
import { TARGET } from "./target"

/** Words by language. A language left out shows the shop's default language. */
const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
export { TARGET }
const target = z.string().max(500).regex(TARGET, "an address in the shop that starts with /, or one that starts with https://")
const link = z.object({ label: words(60), to: target })

/** `alt` says what it shows, for people who can't see it. */
const picture = z.object({ src: ownPicture, alt: words(200).default({}) })

const run = z.object({ text: z.string(), bold: z.boolean().optional(), italic: z.boolean().optional(), to: target.optional() })
const paragraph = z.object({ kind: z.literal("paragraph"), text: z.array(run) })
const items = z.object({ kind: z.literal("list"), numbered: z.boolean(), items: z.array(z.array(run)) })
const handle = z.string().regex(/^[^\s/?#]+$/).max(200)
const line = (max: number) => z.string().trim().min(1).max(max)
export const MOST_PRODUCTS = 8
const products = z.array(handle).max(MOST_PRODUCTS)
const block = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), text: z.array(run) }),
  paragraph, items,
  z.object({ kind: z.literal("picture"), ...picture.shape }),
  /** What people ask, each with its answer. Always open, so that readers and search engines find the answer in the text. */
  z.object({ kind: z.literal("questions"), title: line(120).optional(), questions: z.array(z.object({ ask: line(200), answer: z.array(z.discriminatedUnion("kind", [paragraph, items])).min(1) })).min(1).max(30) }),
  /** The first row and the first column name what stands beside and below them. */
  z.object({ kind: z.literal("table"), title: line(120).optional(), head: z.array(z.string().max(200)).min(2).max(8), rows: z.array(z.array(z.string().max(500)).min(2).max(8)).min(1).max(60) }),
  z.object({ kind: z.literal("button"), label: line(60), to: target }),
  z.object({ kind: z.literal("quote"), text: line(600), by: line(120).optional() }),
  /** The answer first: what a reader in a hurry, a search result or an AI assistant takes from the text. */
  z.object({ kind: z.literal("short"), title: line(120).optional(), points: z.array(line(300)).min(1).max(8) }),
  /** Something to take care of, or a useful hint, set apart from the text around it. */
  z.object({ kind: z.literal("note"), tone: z.enum(["tip", "care"]), text: line(600) }),
  /** Where the facts in the text come from. */
  z.object({ kind: z.literal("sources"), sources: z.array(z.object({ name: line(200), to: target.optional() })).min(1).max(20) }),
  /** A row of the shop's products, by the last part of their addresses. One that isn't sold in a country is left out there. */
  z.object({ kind: z.literal("products"), title: line(80).optional(), products: products.min(1) }),
])
const body = z.partialRecord(z.enum(["en", "fr"]), z.array(block).min(1))
const banner = z.object({ title: words(80), text: words(240).default({}), picture: picture.optional(), button: link.optional() })
/** The drawings a promise can have, with the names staff see. Each is an icon in src/components/icons.tsx. */
export const PROMISE_ICONS = { delivery: "Delivery van", payment: "Bank card", returns: "Arrow back", quality: "Shield", help: "Phone", place: "Place on a map", bulk: "Boxes", brands: "Label" } as const
const promise = z.object({ icon: z.enum(Object.keys(PROMISE_ICONS) as (keyof typeof PROMISE_ICONS)[]).optional(), title: words(60), text: words(140).default({}), to: target.optional() })
/** The parts of the home page, or of a landing page, in the order staff chose. The products and categories in them are Medusa's. */
const section = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("banner"), ...banner.shape }),
  /** Several banners side by side. */
  z.object({ kind: z.literal("banners"), banners: z.array(banner).min(1).max(4) }),
  /** Short facts side by side, such as how delivery and payment work. The shop never writes any itself. */
  z.object({ kind: z.literal("promises"), promises: z.array(promise).min(1).max(6) }),
  z.object({ kind: z.literal("words"), title: words(120).default({}), body }),
  z.object({ kind: z.literal("categories") }),
  z.object({ kind: z.literal("newest") }),
  /** A row of products for each of the first categories. */
  z.object({ kind: z.literal("shelves") }),
  z.object({ kind: z.literal("category"), handle, title: words(80).default({}) }),
  z.object({ kind: z.literal("collection"), handle, title: words(80).default({}) }),
  /** The newest articles. */
  z.object({ kind: z.literal("articles"), title: words(80).default({}) }),
])
/** The name of a page or an article in its address. */
const name = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60)
const moment = z.iso.datetime()
/** What pages and articles share besides their words. */
const text = {
  name, title: words(120), description: words(300).default({}),
  /** For search results, where the title itself is too long or says too little. The page's own heading stays the title. */
  searchTitle: words(120).default({}),
  /** What a link to it shows in a chat or on social media. Left out: the title, the description and the picture. */
  share: z.object({ title: words(120).default({}), description: words(300).default({}), picture: picture.optional() }).optional(),
  /** Names it had before. Their addresses lead here. */
  former: z.array(name).max(50).default([]),
  /** Customers see it until this moment. */
  until: moment.optional(),
  /** It still works, but search engines are told to leave it out. */
  hidden: z.boolean().default(false),
}
/** No article can have this name: /articles/topics/<name> is a topic's page. */
export const TOPICS = "topics"
export const MOST_ARTICLES = 200
export type Run = z.infer<typeof run>
export type Block = z.infer<typeof block>
export type Section = z.infer<typeof section>

/** What the shop says besides its products. Every part may be left out. */
export const contentSettings = z.object({
  /** One line above every page. */
  notice: z.object({ text: words(200), to: target.optional() }).optional(),
  /** Links after the categories in the menu, and in the footer. */
  menu: z.array(link).max(12).default([]),
  footer: z.array(link).max(12).default([]),
  /** The menus staff arranged themselves. In its place, each stands for the links above and what the design shows by itself. */
  menus: menuSettings,
  /** Empty: the usual home page. */
  home: z.array(section).max(20).default([]),
  /** Staff's own picture for a category, a collection or a brand, by the last part of its address. Left out, a design shows one of its products. */
  pictures: z.array(z.object({ kind: z.enum(["category", "collection", "brand"]), handle, picture })).max(2000).default([]),
  /** The shop's own pages, at /pages/<name>. */
  pages: z.array(z.object({
    ...text,
    /** Customers see it from this moment. Left out: at once. */
    from: moment.optional(),
    /** A landing page has these, drawn like the home page's, below its text. It may have no text of its own. */
    parts: z.array(section).max(20).optional(),
    body: body.default({}),
  })).max(100).default([]),
  /** What articles are about, each with a page at /articles/topics/<name>. */
  topics: z.array(z.object({ name, title: words(80), description: words(300).default({}), searchTitle: words(120).default({}), hidden: z.boolean().default(false) })).max(50).default([]),
  /** What staff write for readers, at /articles/<name>. In any order: the shop sorts by date. */
  articles: z.array(z.object({
    ...text,
    picture: picture.optional(),
    /** The names of its topics, and of other articles to read next. One that isn't there is left out. */
    topics: z.array(name).max(5).default([]), related: z.array(name).max(3).default([]),
    /** Products it is about, shown after the text. */
    products: products.default([]),
    /** A person's name, when staff want one shown. */
    author: z.string().trim().min(1).max(80).optional(),
    /** Customers see it from this moment. */
    date: moment, updated: moment.optional(),
    body,
  })).max(MOST_ARTICLES, `A shop can show ${MOST_ARTICLES} articles. Unpublish an old one first.`).default([]),
}).prefault({}).superRefine((c, ctx) => {
  const say = (message: string) => ctx.addIssue({ code: "custom", message })
  const names = { page: c.pages.map((p) => p.name), article: c.articles.map((a) => a.name), topic: c.topics.map((t) => t.name) }
  for (const [kind, all] of Object.entries(names)) for (const n of new Set(all.filter((n, i) => all.indexOf(n) !== i))) say(`Two ${kind}s are called ${n}`)
  if (names.article.includes(TOPICS)) say(`An article can't be called ${TOPICS}: the pages of the topics are at that address`)
  // An old address leads to one text, and never away from one that is there.
  for (const [kind, all] of [["page", c.pages], ["article", c.articles]] as const) {
    const taken = new Map(all.map((x) => [x.name, x.name]))
    for (const x of all) for (const old of x.former) if (taken.has(old)) { if (taken.get(old) !== x.name) say(`The address ${old} still leads to the ${kind} ${x.name}. Take it out of its earlier names first`) } else taken.set(old, x.name)
    if (kind === "article" && all.some((x) => x.former.includes(TOPICS))) say(`An article can't have been called ${TOPICS}`)
  }
  for (const p of c.pages) if (!p.parts?.length && !Object.keys(p.body).length) say(`The page ${p.name} is empty`)
  for (const x of [...c.pages.map((p) => ({ ...p, starts: p.from })), ...c.articles.map((a) => ({ ...a, starts: a.date }))]) if (x.until && x.starts && Date.parse(x.until) <= Date.parse(x.starts)) say(`${x.name} would disappear before it appears`)
  const there = { page: [...names.page, ...c.pages.flatMap((p) => p.former)], article: [...names.article, ...c.articles.flatMap((a) => a.former), "feed.xml"], topic: names.topic }
  for (const to of [c.notice?.to, ...c.menu.map((l) => l.to), ...c.footer.map((l) => l.to), ...menuTargets(c.menus), ...[...c.home, ...c.pages.flatMap((p) => p.parts ?? [])].flatMap(linksIn), ...[...c.pages, ...c.articles].flatMap((x) => Object.values(x.body).flat().flatMap(linksOf))]) {
    const [, topic, kind, name] = to?.match(/^\/(?:articles\/(topics)|(page|article)s)\/([^/?#]+)/) ?? []
    const what = topic ? "topic" : (kind as "page" | "article" | undefined)
    if (what && !there[what].includes(name!)) say(`A link goes to the ${what} ${name}, which is not there`)
  }
})
/** Where the links in a text go. */
export function linksOf(b: Block): (string | undefined)[] {
  if (b.kind === "questions") return b.questions.flatMap((q) => q.answer.flatMap(linksOf))
  if (b.kind === "button") return [b.to]
  if (b.kind === "list") return b.items.flat().map((r) => r.to)
  if (b.kind === "sources") return b.sources.map((s) => s.to)
  return b.kind === "heading" || b.kind === "paragraph" ? b.text.map((r) => r.to) : []
}
function linksIn(x: Section): (string | undefined)[] {
  if (x.kind === "banner") return [x.button?.to]
  if (x.kind === "banners") return x.banners.map((b) => b.button?.to)
  if (x.kind === "promises") return x.promises.map((p) => p.to)
  return x.kind === "words" ? Object.values(x.body).flat().flatMap(linksOf) : []
}
