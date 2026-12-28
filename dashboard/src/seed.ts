import { readFileSync } from "node:fs"
import type { Payload } from "payload"
import { parseStorefronts, type Storefront } from "@/lib/config"
import { MENU_PLACES } from "@/settings/menus"
import { articleDraft, pageDraft, topicDraft } from "./from-file"
import { fromRecord, tidy } from "./record"

/** Rows of a list keep their number, so the second language is added to them and not beside them. */
function sameRows(next: any, had: any): any {
  if (Array.isArray(next)) return next.map((x, i) => (x && typeof x === "object" ? { ...sameRows(x, had?.[i]), ...(had?.[i]?.id ? { id: had[i].id } : {}) } : x))
  if (next && typeof next === "object") return Object.fromEntries(Object.entries(next).map(([k, v]) => [k, sameRows(v, had?.[k])]))
  return next
}
/** The shop's topics, articles and pages. A text that is only in French is made in French, because its title is asked for. */
async function importTexts(payload: Payload, shop: number, { topics, articles, pages }: Storefront["content"]) {
  const make = async <T extends { title: Partial<Record<"en" | "fr", string>> }>(collection: "topics" | "articles" | "pages", x: T, draftOf: (x: T, lang: "en" | "fr") => object, more: object = {}) => {
    const [first, second] = x.title.en ? (["en", "fr"] as const) : (["fr", "en"] as const), draft = collection === "topics" ? {} : { draft: true }
    const doc = await payload.create({ collection, locale: first, ...draft, data: { shop, ...tidy(draftOf(x, first)), ...more } as never })
    if (x.title[second]) await payload.update({ collection, id: doc.id, locale: second, ...draft, data: sameRows(tidy(draftOf(x, second)), doc) })
    return [(doc as { name?: string | null }).name, doc.id] as const
  }
  const topicOf = new Map<unknown, number>(), articleOf = new Map<unknown, number>()
  for (const t of topics) topicOf.set(...(await make("topics", t, topicDraft)))
  for (const a of articles) articleOf.set(...(await make("articles", a, articleDraft, { topics: a.topics.flatMap((n) => topicOf.get(n) ?? []) })))
  // The articles to read next are there only now.
  for (const a of articles) if (a.related.length) await payload.update({ collection: "articles", id: articleOf.get(a.name)!, draft: true, data: { related: a.related.flatMap((n) => articleOf.get(n) ?? []) } })
  for (const p of pages) await make("pages", p, pageDraft)
}
/** The first start copies the shops from the shop's own file, as drafts. Nothing changes for customers until somebody publishes. */
export async function importFile(payload: Payload, file = process.env.IMPORT_FILE) {
  if (!file || (await payload.count({ collection: "shops" })).totalDocs) return
  for (const record of parseStorefronts(JSON.parse(readFileSync(file, "utf8")))) {
    const made = await payload.create({ collection: "shops", locale: "en", draft: true, data: tidy(fromRecord(record, "en")) as never })
    await payload.update({ collection: "shops", id: made.id, locale: "fr", draft: true, data: sameRows(tidy(fromRecord(record, "fr")), made) })
    if (record.access) await payload.create({ collection: "shop-access", data: { shop: made.id, ...record.access } })
    await importTexts(payload, made.id, record.content)
    // A file's menus become drafts of the shop's own, or the shop would lose them with its first publish here.
    for (const [i, { place, on, title, items }] of record.content.menus.entries()) {
      const menu = await payload.create({ collection: "menus", locale: "en", draft: true, data: { shop: made.id, name: `${MENU_PLACES[place]} ${i + 1}`, place, screens: on, order: 1 + record.content.menus.slice(0, i).filter((m) => m.place === place).length, title: title.en, items } as never })
      if (title.fr) await payload.update({ collection: "menus", id: menu.id, locale: "fr", draft: true, data: { title: title.fr } })
    }
    payload.logger.info(`Copied the shop ${record.id} as a draft`)
  }
}
