import { z } from "zod"
import { ownPicture } from "./picture"

/** Words by language. A language left out shows the shop's default language. */
const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
/** A page of the shop, such as /pages/returns or /categories/paint, or an https address elsewhere. */
export const TARGET = /^((?!\S*\/\.{1,2}(\/|$|[?#]))(?!\S*%2e)\/(?![/\\])[^\s\\]*|https:\/\/[^\s\\]+)$/i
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
])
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
  /** Empty: the usual home page. */
  home: z.array(section).max(20).default([]),
  /** Staff's own picture for a category, a collection or a brand, by the last part of its address. Left out, a design shows one of its products. */
  pictures: z.array(z.object({ kind: z.enum(["category", "collection", "brand"]), handle, picture })).max(2000).default([]),
  /** The shop's own pages, at /pages/<name>. */
  pages: z.array(z.object({
    name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
    title: words(120), description: words(300).default({}),
    /** The page still works, but search engines are told to leave it out. */
    hidden: z.boolean().default(false),
    body,
  })).max(100).default([]),
}).prefault({}).superRefine((c, ctx) => {
  const names = c.pages.map((p) => p.name)
  for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) ctx.addIssue({ code: "custom", message: `Two pages are called ${n}` })
  const texts = [...c.pages.map((p) => p.body), ...c.home.flatMap((x) => (x.kind === "words" ? [x.body] : []))].flatMap((b) => Object.values(b)).flat()
  const written = texts.flatMap((b) => (b.kind === "picture" ? [] : b.kind === "list" ? b.items.flat() : b.text)).map((r) => r.to)
  for (const to of [c.notice?.to, ...c.home.flatMap((x) => (x.kind === "banner" ? [x] : x.kind === "banners" ? x.banners : [])).map((b) => b.button?.to), ...c.home.flatMap((x) => (x.kind === "promises" ? x.promises : [])).map((p) => p.to), ...c.menu.map((l) => l.to), ...c.footer.map((l) => l.to), ...written]) {
    const name = to?.match(/^\/pages\/([^/?#]+)/)?.[1]
    if (name && !names.includes(name)) ctx.addIssue({ code: "custom", message: `A link goes to the page ${name}, which is not there` })
  }
})
