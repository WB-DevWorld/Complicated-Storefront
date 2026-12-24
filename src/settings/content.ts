import { z } from "zod"

/** Words by language. A language left out shows the shop's default language. */
const words = (max: number) => z.partialRecord(z.enum(["en", "fr"]), z.string().trim().min(1).max(max))
/** A page of the shop, such as /pages/returns or /categories/paint, or an https address elsewhere. */
export const TARGET = /^((?!\S*\/\.{1,2}(\/|$|[?#]))(?!\S*%2e)\/(?![/\\])[^\s\\]*|https:\/\/[^\s\\]+)$/i
const target = z.string().max(500).regex(TARGET, "an address in the shop that starts with /, or one that starts with https://")
const link = z.object({ label: words(60), to: target })

const run = z.object({ text: z.string(), bold: z.boolean().optional(), italic: z.boolean().optional(), to: target.optional() })
const block = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("heading"), level: z.union([z.literal(2), z.literal(3)]), text: z.array(run) }),
  z.object({ kind: z.literal("paragraph"), text: z.array(run) }),
  z.object({ kind: z.literal("list"), numbered: z.boolean(), items: z.array(z.array(run)) }),
])
export type Run = z.infer<typeof run>
export type Block = z.infer<typeof block>

/** What the shop says besides its products. Every part may be left out. */
export const contentSettings = z.object({
  /** One line above every page. */
  notice: z.object({ text: words(200), to: target.optional() }).optional(),
  /** Links after the categories in the menu, and in the footer. */
  menu: z.array(link).max(12).default([]),
  footer: z.array(link).max(12).default([]),
  /** The shop's own pages, at /pages/<name>. */
  pages: z.array(z.object({
    name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60),
    title: words(120), description: words(300).default({}),
    body: z.partialRecord(z.enum(["en", "fr"]), z.array(block).min(1)),
  })).max(100).default([]),
}).prefault({}).superRefine((c, ctx) => {
  const names = c.pages.map((p) => p.name)
  for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) ctx.addIssue({ code: "custom", message: `Two pages are called ${n}` })
  const written = c.pages.flatMap((p) => Object.values(p.body)).flat().flatMap((b) => (b.kind === "list" ? b.items.flat() : b.text)).map((r) => r.to)
  for (const to of [c.notice?.to, ...c.menu.map((l) => l.to), ...c.footer.map((l) => l.to), ...written]) {
    const name = to?.match(/^\/pages\/([^/?#]+)/)?.[1]
    if (name && !names.includes(name)) ctx.addIssue({ code: "custom", message: `A link goes to the page ${name}, which is not there` })
  }
})
