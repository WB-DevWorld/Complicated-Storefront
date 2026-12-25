import { readFileSync } from "node:fs"
import type { Payload } from "payload"
import { parseStorefronts } from "@/lib/config"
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
    payload.logger.info(`Copied the shop ${record.id} as a draft`)
  }
}
