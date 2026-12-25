import { readFileSync } from "node:fs"
import type { Payload } from "payload"
import { parseStorefronts } from "@/lib/config"
import { MENU_PLACES } from "@/settings/menus"
import { fromRecord, tidy } from "./record"

/** Rows of a list keep their number, so the second language is added to them and not beside them. */
function sameRows(next: any, had: any): any {
  if (Array.isArray(next)) return next.map((x, i) => (x && typeof x === "object" ? { ...sameRows(x, had?.[i]), ...(had?.[i]?.id ? { id: had[i].id } : {}) } : x))
  if (next && typeof next === "object") return Object.fromEntries(Object.entries(next).map(([k, v]) => [k, sameRows(v, had?.[k])]))
  return next
}
/** The first start copies the shops from the shop's own file, as drafts. Nothing changes for customers until somebody publishes. */
export async function importFile(payload: Payload, file = process.env.IMPORT_FILE) {
  if (!file || (await payload.count({ collection: "shops" })).totalDocs) return
  for (const record of parseStorefronts(JSON.parse(readFileSync(file, "utf8")))) {
    const made = await payload.create({ collection: "shops", locale: "en", draft: true, data: tidy(fromRecord(record, "en")) as never })
    await payload.update({ collection: "shops", id: made.id, locale: "fr", draft: true, data: sameRows(tidy(fromRecord(record, "fr")), made) })
    if (record.access) await payload.create({ collection: "shop-access", data: { shop: made.id, ...record.access } })
    // A file's menus become drafts of the shop's own, or the shop would lose them with its first publish here.
    for (const [i, { place, on, title, items }] of record.content.menus.entries()) {
      const menu = await payload.create({ collection: "menus", locale: "en", draft: true, data: { shop: made.id, name: `${MENU_PLACES[place]} ${i + 1}`, place, screens: on, order: 1 + record.content.menus.slice(0, i).filter((m) => m.place === place).length, title: title.en, items } as never })
      if (title.fr) await payload.update({ collection: "menus", id: menu.id, locale: "fr", draft: true, data: { title: title.fr } })
    }
    payload.logger.info(`Copied the shop ${record.id} as a draft`)
  }
}
