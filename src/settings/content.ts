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
const block = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), text: z.array(run) }),
  z.object({ kind: z.literal("paragraph"), text: z.array(run) }),
  z.object({ kind: z.literal("list"), numbered: z.boolean(), items: z.array(z.array(run)) }),
  z.object({ kind: z.literal("picture"), ...picture.shape }),
])
const body = z.partialRecord(z.enum(["en", "fr"]), z.array(block).min(1))
const handle = z.string().regex(/^[^\s/?#]+$/).max(200)
const banner = z.object({ title: words(80), text: words(240).default({}), picture: picture.optional(), button: link.optional() })
/** The drawings a promise can have, with the names staff see. Each is an icon in src/components/icons.tsx. */
export const PROMISE_ICONS = { delivery: "Delivery van", payment: "Bank card", returns: "Arrow back", quality: "Shield", help: "Phone", place: "Place on a map", bulk: "Boxes", brands: "Label" } as const
const promise = z.object({ icon: z.enum(Object.keys(PROMISE_ICONS) as (keyof typeof PROMISE_ICONS)[]).optional(), title: words(60), text: words(140).default({}), to: target.optional() })
/** The parts of the home page, in the order staff chose. The products and categories in them are Medusa's. */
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
    name,
    title: words(120), description: words(300).default({}),
    /** The page still works, but search engines are told to leave it out. */
    hidden: z.boolean().default(false),
    body,
  })).max(100).default([]),
  /** What staff write for readers, at /articles/<name>. In any order: the shop sorts by date. */
  articles: z.array(z.object({
    name, title: words(120), description: words(300).default({}),
    picture: picture.optional(),
    /** A person's name, when staff want one shown. */
    author: z.string().trim().min(1).max(80).optional(),
    /** Customers see it from this moment. */
    date: moment, updated: moment.optional(),
    /** It still works, but search engines are told to leave it out. */
    hidden: z.boolean().default(false),
    body,
  })).max(MOST_ARTICLES, `A shop can show ${MOST_ARTICLES} articles. Unpublish an old one first.`).default([]),
}).prefault({}).superRefine((c, ctx) => {
  const names = { page: c.pages.map((p) => p.name), article: c.articles.map((a) => a.name) }
  for (const [kind, all] of Object.entries(names)) for (const n of new Set(all.filter((n, i) => all.indexOf(n) !== i))) ctx.addIssue({ code: "custom", message: `Two ${kind}s are called ${n}` })
  const texts = [...c.pages.map((p) => p.body), ...c.articles.map((a) => a.body), ...c.home.flatMap((x) => (x.kind === "words" ? [x.body] : []))].flatMap((b) => Object.values(b)).flat()
  const written = texts.flatMap((b) => (b.kind === "picture" ? [] : b.kind === "list" ? b.items.flat() : b.text)).map((r) => r.to)
  for (const to of [c.notice?.to, ...c.home.flatMap((x) => (x.kind === "banner" ? [x] : x.kind === "banners" ? x.banners : [])).map((b) => b.button?.to), ...c.home.flatMap((x) => (x.kind === "promises" ? x.promises : [])).map((p) => p.to), ...c.menu.map((l) => l.to), ...c.footer.map((l) => l.to), ...menuTargets(c.menus), ...written]) {
    const [, kind, name] = to?.match(/^\/(page|article)s\/([^/?#]+)/) ?? []
    if (name && !names[kind as keyof typeof names].includes(name)) ctx.addIssue({ code: "custom", message: `A link goes to the ${kind} ${name}, which is not there` })
  }
})
