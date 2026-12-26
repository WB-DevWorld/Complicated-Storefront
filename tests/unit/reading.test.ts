import { expect, it } from "vitest"
import { contentsOf, countWords, findTexts, leadingTo, minutesOf } from "@/lib/reading"
import type { Storefront } from "@/lib/config"
import { type Block, contentSettings } from "@/settings/content"

const p = (text: string, to?: string): Block => ({ kind: "paragraph", text: [{ text, to }] }), h = (text: string, level: 2 | 3 = 2): Block => ({ kind: "heading", level, text: [{ text }] })
const shop = (content: object) => ({ languages: ["en", "fr"], defaultLanguage: "en", content: contentSettings.parse(content) }) as unknown as Storefront
const article = (name: string, title: string, body: Block[], more: object = {}) => ({ name, title: { en: title }, date: "2026-01-01T00:00:00.000Z", body: { en: body }, ...more })

it("names the large parts of a text, the same words twice too", () => {
  expect(contentsOf([h("Déjà vu?"), h("Small", 3), p("x"), h("Déjà vu?"), { kind: "questions", title: "Asked", questions: [{ ask: "Q", answer: [{ kind: "paragraph", text: [{ text: "A" }] }] }] }]).map((x) => [x.id, x.name])).toEqual([["part-deja-vu", "Déjà vu?"], ["part-deja-vu-2", "Déjà vu?"], ["part-asked", "Asked"]])
})
it("counts the words people read, in tables and answers too", () => {
  expect(countWords([p("one two"), { kind: "short", points: ["three four"] }, { kind: "table", head: ["five", ""], rows: [["six", "seven"]] }, { kind: "button", label: "not this", to: "/x" }])).toBe(7)
  expect([minutesOf([p("short")]), minutesOf([p("word ".repeat(880))])]).toEqual([1, 4])
})
it("finds texts by the beginning of every word, the title first, and nothing hidden or gone", () => {
  const s = shop({ articles: [article("a", "Cleaning brushes", [p("With water")]), article("b", "Walls", [p("A clean brush helps. Routine.")]), article("c", "Clean brushes, hidden", [p("x")], { hidden: true }), article("d", "Clean brushes, over", [p("x")], { until: "2026-01-02T00:00:00.000Z" })], pages: [{ name: "care", title: { en: "Care" }, description: { en: "How to clean a brush" }, body: { en: [p("x")] } }] })
  expect(findTexts(s, "en", "clean brush").map((x) => x.name)).toEqual(["a", "care", "b"])
  expect([findTexts(s, "en", "tine"), findTexts(s, "fr", "clean"), findTexts(s, "en", "?"), findTexts(s, "en", "clean engine")]).toEqual([[], [], [], []])
})
it("knows which articles lead to a place, however the address is written", () => {
  const s = shop({ articles: [article("a", "A", [p("x", "/categories/hand%20tools?page=2")]), article("b", "B", [{ kind: "button", label: "Go", to: "/categories/hand" }]), article("c", "C", [p("x", "/categories/%E0")])] })
  expect(leadingTo(s, "/categories/hand tools", 3).map((x) => x.name)).toEqual(["a"])
})
