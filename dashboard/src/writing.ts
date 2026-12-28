import { BlocksFeature, BoldFeature, FixedToolbarFeature, HeadingFeature, ItalicFeature, lexicalEditor, LinkFeature, OrderedListFeature, ParagraphFeature, UnorderedListFeature, UploadFeature } from "@payloadcms/richtext-lexical"
import type { Block, Field, TextareaFieldValidation, TextFieldManyValidation } from "payload"
import { MOST_PRODUCTS } from "@/settings/content"
import { goes, target } from "./rules"

/** The menu of the shop's own pages stands under a link's address here too. */
const links = () => LinkFeature({ enabledCollections: [], fields: ({ defaultFields }) => defaultFields.map((f) => (f.name === "url" ? ({ ...f, admin: { ...("admin" in f ? f.admin : {}), ...goes } } as typeof f) : f)) })
/** For an answer, which is a few lines. */
const answer = () => lexicalEditor({ features: [ParagraphFeature(), BoldFeature(), ItalicFeature(), UnorderedListFeature(), OrderedListFeature(), links(), FixedToolbarFeature()] })

const COLUMNS = 8, ROWS = 60, CELL = 500
/** One line for each row. Copied from a spreadsheet, the cells stand between tabs; typed, between upright lines. */
export function cellsOf(typed: unknown): string[][] {
  const lines = String(typeof typed === "string" ? typed : "").split(/\r?\n/).filter((l) => l.trim())
  const rows = lines.map((l) => (l.includes("\t") ? l.split("\t") : l.trim().replace(/^\||\|$/g, "").split("|")).map((c) => c.trim()))
    // The line of dashes some programs put under the first row.
    .filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c)))
  const wide = Math.max(0, ...rows.map((r) => r.length))
  return rows.map((r) => [...r, ...Array.from({ length: wide - r.length }, () => "")])
}
const table: TextareaFieldValidation = (v) => {
  const rows = cellsOf(v), wide = rows[0]?.length ?? 0
  if (rows.length < 2 || wide < 2) return "A table needs two columns and a row under its headings"
  if (wide > COLUMNS || rows.length > ROWS + 1) return `At most ${COLUMNS} columns and ${ROWS} rows. A phone can't show more`
  return rows.flat().every((c) => c.length <= CELL) || `At most ${CELL} letters in one cell`
}
/** The last part of a product's address, also from a whole address that was pasted. */
export const handleOf = (typed: string) => { const last = /\/products\/([^/?#\s]+)/.exec(typed)?.[1] ?? typed.trim(); try { return decodeURIComponent(last) } catch { return last } }
const handles: TextFieldManyValidation = (v, { required }) => {
  const all = v ?? []
  if (!all.length) return required ? "Choose at least one product" : true
  return all.length > MOST_PRODUCTS ? `At most ${MOST_PRODUCTS} products` : all.every((x) => /^[^\s/?#]{1,200}$/.test(handleOf(x))) || "Only products of this shop, by the last part of their address, such as claw-hammer"
}
export const productsField = (label: string, required = false): Field => ({ name: "products", label, type: "text", hasMany: true, maxRows: MOST_PRODUCTS, required, validate: handles, admin: { description: "Search for them below, or paste a product's address. Prices and stock are always today's. One that a country doesn't sell is left out there.", components: { afterInput: ["/components/product-choice#ProductChoice"] } } })
const title = (label = "Title"): Field => ({ name: "title", label, type: "text", maxLength: 80 })

/** One point for each line that isn't empty. */
export const pointsOf = (typed: unknown) => (typeof typed === "string" ? typed : "").split(/\r?\n/).map((l) => l.replace(/^\s*[-•*]\s+/, "").trim()).filter(Boolean)
const POINTS = 8, POINT = 300
const points: TextareaFieldValidation = (v) => { const all = pointsOf(v); return !all.length ? "Write at least one line" : all.length > POINTS ? `At most ${POINTS} lines` : all.every((x) => x.length <= POINT) || `At most ${POINT} letters in one line` }

/** What a text can have besides words and pictures. Each slug is a `kind` of block in src/settings/content.ts. A function, because the forms' files name each other. */
const blocks = (): Block[] => [
  { slug: "questions", labels: { singular: "Questions and answers", plural: "Questions and answers" }, fields: [{ ...title(), maxLength: 120 } as Field, { name: "questions", label: false, type: "array", required: true, minRows: 1, maxRows: 30, labels: { singular: "Question", plural: "Questions" }, admin: { description: "Ask as customers ask. Give the answer in the first sentence: search engines and AI assistants quote that one." }, fields: [
    { name: "ask", label: "Question", type: "text", required: true, maxLength: 200 }, { name: "answer", type: "richText", required: true, editor: answer() }] }] },
  { slug: "table", labels: { singular: "Table", plural: "Tables" }, fields: [{ ...title("What the table shows"), maxLength: 120 } as Field, { name: "rows", label: "Rows", type: "textarea", required: true, validate: table, admin: { rows: 6, placeholder: "Size | Weight | For\nSmall | 2 kg | Home\nLarge | 5 kg | Workshop", description: "Copy it from a spreadsheet, or write a line for each row with | between the cells. The first line has the headings." } }] },
  { slug: "products", labels: { singular: "Products", plural: "Products" }, fields: [title(), productsField("Products", true)] },
  { slug: "button", labels: { singular: "Button", plural: "Buttons" }, fields: [{ type: "row", fields: [{ name: "label", label: "Words", type: "text", required: true, maxLength: 60 }, { name: "to", label: "Goes to", type: "text", required: true, maxLength: 500, validate: target, admin: goes }] }] },
  { slug: "short", labels: { singular: "In short", plural: "In short" }, fields: [{ ...title("Title, if not “In short”") } as Field, { name: "points", label: "The answer, a line for each point", type: "textarea", required: true, maxLength: 2000, validate: points, admin: { rows: 4, description: "Near the top of a longer text. Readers in a hurry stop here, and AI assistants quote it. Whole sentences that are true without the rest." } }] },
  { slug: "note", labels: { singular: "Hint or warning", plural: "Hints and warnings" }, fields: [{ name: "tone", label: "It is", type: "radio", required: true, defaultValue: "tip", options: [{ value: "tip", label: "Good to know" }, { value: "care", label: "Take care" }], admin: { layout: "horizontal" } }, { name: "text", type: "textarea", required: true, maxLength: 600 }] },
  { slug: "sources", labels: { singular: "Sources", plural: "Sources" }, fields: [{ name: "sources", label: false, type: "array", required: true, minRows: 1, maxRows: 20, labels: { singular: "Source", plural: "Sources" }, admin: { description: "Where the facts and figures come from, such as the maker’s data sheet. People and search engines trust a text more that says so." }, fields: [
    { type: "row", fields: [{ name: "name", label: "What it is", type: "text", required: true, maxLength: 200 }, { name: "to", label: "Address, if it has one", type: "text", maxLength: 500, validate: target, admin: { placeholder: "https://" } }] }] }] },
  { slug: "quote", labels: { singular: "Quote", plural: "Quotes" }, fields: [{ name: "text", type: "textarea", required: true, maxLength: 600, admin: { description: "Only what somebody really said or wrote, and with their yes." } }, { name: "by", label: "Who said it", type: "text", maxLength: 120 }] },
].map((b) => ({ ...b, admin: { disableBlockName: true } }) as Block)

/** The editor for a shop's texts. It offers only what the shop can show (record.ts turns it into the shop's own form). `rich`: also tables, questions, products and buttons. */
export const written = (rich = true) => lexicalEditor({ features: [ParagraphFeature(), HeadingFeature({ enabledHeadingSizes: ["h2", "h3"] }), BoldFeature(), ItalicFeature(), UnorderedListFeature(), OrderedListFeature(), links(), UploadFeature({ enabledCollections: ["pictures"] }), ...(rich ? [BlocksFeature({ blocks: blocks() })] : []), FixedToolbarFeature()] })
