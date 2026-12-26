import { type CollectionSlug, type Field, isolateObjectProperty, type PayloadRequest } from "payload"
import { TOPICS } from "@/settings/content"
import { idOf, refuse } from "./access"
import { NAME } from "./pages"

/** What pages and articles have in common besides their words: the fields, and what happens to them before a save. */
type Kind = "pages" | "articles"
type Doc = Record<string, any>
const picture: Field = { name: "picture", label: "Picture", type: "upload", relationTo: "pictures", filterOptions: ({ data }) => { const shop = idOf(data?.shop); return shop ? { shop: { equals: shop } } : false } }

/** Kinds of text to begin with, while there is none. */
export const starts: Field = { name: "starts", type: "ui", admin: { disableListColumn: true, components: { Field: "/components/starts#Starts" } } }
/** Before the fields it shows. */
export const seenInSearch: Field = { name: "seenInSearch", type: "ui", admin: { disableListColumn: true, components: { Field: "/components/seen-in-search#SeenInSearch" } } }
export const searchTitle: Field = { name: "searchTitle", label: "Title in search results", type: "text", localized: true, maxLength: 120, admin: { description: "Only when the title is too long or says too little there. About 60 letters show. Empty: the title." } }
export const sharing: Field = { type: "collapsible", label: "Search results and sharing", admin: { initCollapsed: true }, fields: [
  searchTitle,
  { name: "share", label: "When somebody shares the link", type: "group", admin: { description: "What a chat or a social network shows. Left empty, it shows the title, the description and the picture." }, fields: [
    { name: "title", type: "text", localized: true, maxLength: 120 }, { name: "description", type: "textarea", localized: true, maxLength: 300 }, picture] },
] }
/** Two people work on a text: one writes, one publishes. */
export const checking: Field[] = [
  { name: "ready", label: "Ready to be checked", type: "checkbox", defaultValue: false, index: true, admin: { position: "sidebar", description: "Then it stands on the first page of everybody who may publish. Publishing takes the tick away." } },
  { name: "remark", label: "Note for the others", type: "textarea", maxLength: 1000, admin: { position: "sidebar", description: "Only staff see it, such as what still has to change." } },
]
export const until: Field = { name: "until", label: "Customers see it until", type: "date", admin: { position: "sidebar", date: { pickerAppearance: "dayAndTime" }, description: "Empty: for as long as it is published." } }
export const former = (kind: Kind): Field => ({ name: "former", label: "Earlier names", type: "array", maxRows: 50, labels: { singular: "Name", plural: "Names" }, admin: { position: "sidebar", initCollapsed: true, description: `Added by itself when you publish a new name. Their addresses lead to this ${kind === "pages" ? "page" : "article"}, so no link breaks.` }, fields: [{ name: "name", type: "text", required: true, maxLength: 60, validate: NAME }] })

/** Changes to a text before it is saved. It refuses what would keep the shop's whole draft from being shown. */
export async function prepared(req: PayloadRequest, slug: Kind, shop: unknown, data: Doc, was: Doc | undefined): Promise<Doc> {
  const now = { ...was, ...data }, own = { overrideAccess: true, depth: 0, req: isolateObjectProperty(req, ["locale", "fallbackLocale", "context"]) } as const, what = slug === "pages" ? "page" : "article"
  if (slug === "articles" && now.name === TOPICS) refuse(`Choose another name in the address: “${TOPICS}” belongs to the pages of the topics.`, 400)
  const starts = slug === "pages" ? now.from : now.date
  if (starts && now.until && Date.parse(now.until) <= Date.parse(starts)) refuse(`This ${what} would disappear before it appears. Look at the two times again.`, 400)
  if (now.name) {
    const [other] = (await req.payload.find({ ...own, collection: slug as CollectionSlug, draft: true, limit: 1, where: { and: [{ shop: { equals: shop } }, { "former.name": { equals: now.name } }, ...(was?.id ? [{ id: { not_equals: was.id } }] : [])] } })).docs as Doc[]
    if (other) refuse(`The address of “${other.title || other.name}” was “${now.name}” before, and still leads there. Choose another name, or take it out of the earlier names of that ${what}.`, 400)
  }
  const next: Doc = { ...data }
  if (data._status === "published") {
    next.ready = false
    const open = was?.id ? await req.payload.findByID({ ...own, collection: slug, id: was.id, draft: false, disableErrors: true }) as Doc | null : null
    const rows = ((now.former ?? []) as Doc[]).filter((r) => r.name && r.name !== now.name)
    // The name that customers know until this moment.
    if (open?._status === "published" && open.name && open.name !== now.name && !rows.some((r) => r.name === open.name)) rows.push({ name: open.name })
    next.former = rows
  }
  return next
}
