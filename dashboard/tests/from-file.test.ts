// Every kind of block and part goes into the editor's form and comes back the same.
import { expect, it } from "vitest"
import type { Block, Section } from "@/settings/content"
import { articleDraft, partsDraft } from "../src/from-file"
import { blocks, pictureBook } from "../src/record"

const run = (text: string, more: object = {}) => ({ text, ...more })
const all: Block[] = [
  { kind: "heading", level: 2, text: [run("Choose")] }, { kind: "heading", level: 3, text: [run("By size")] },
  { kind: "paragraph", text: [run("Bold", { bold: true }), run(" and "), run("both", { bold: true, italic: true }), run(" with "), run("a link", { to: "/products" }), run("."), run("\n"), run("Next line")] },
  { kind: "list", numbered: true, items: [[run("One")], [run("Two", { to: "https://a.test/x" })]] }, { kind: "list", numbered: false, items: [[run("Dot")]] },
  { kind: "questions", title: "Asked often", questions: [{ ask: "How?", answer: [{ kind: "paragraph", text: [run("Like this.")] }, { kind: "list", numbered: false, items: [[run("So")]] }] }] },
  { kind: "table", title: "Sizes", head: ["", "Small", "Large"], rows: [["Weight", "2 kg", ""], ["", "a", "b"]] },
  { kind: "table", head: ["Pipe", "Use"], rows: [["a|b", "Home"]] },
  { kind: "products", title: "These", products: ["drill", "claw-hammer"] }, { kind: "button", label: "Go", to: "/products" }, { kind: "quote", text: "Good.", by: "Somebody" },
]
const article = (body: object) => ({ name: "x", title: { en: "X" }, description: {}, searchTitle: {}, former: [], hidden: false, topics: [], related: [], products: [], date: "2026-01-01T00:00:00.000Z", body }) as never

it("a text", () => expect(blocks(articleDraft(article({ en: all }), "en").body as never, pictureBook([]))).toEqual(all))
it("nothing for a language it isn't in, and no picture", () => {
  expect(articleDraft(article({ en: all }), "fr").body).toBeUndefined()
  expect(articleDraft(article({ en: [{ kind: "picture", src: "own:///x", alt: {} }] }), "en").body).toBeUndefined()
})
it("the parts of a page keep their order and what they point to", () => {
  const parts = [{ kind: "banner", title: { en: "Look" }, text: {}, button: { label: { en: "Go" }, to: "/products" } }, { kind: "newest" }, { kind: "category", handle: "paint", title: { en: "Paint" } }] as Section[]
  expect(partsDraft(parts, "en")).toEqual([{ blockType: "banner", title: "Look", text: undefined, label: "Go", to: "/products" }, { blockType: "newest" }, { blockType: "category", handle: "paint", title: "Paint" }])
})
