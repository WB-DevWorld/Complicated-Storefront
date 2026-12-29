import { expect, it } from "vitest"
import { askedIn, pointsOf } from "@/commerce/points"
import settings from "@/themes/atlas/settings"

it("takes the lines at a glance from the maker's own list, and leaves the rest as the description", () => {
  expect(pointsOf("<p>A regulator.</p><ul><li>Fits <b>C70</b></li><li>Two&nbsp;years</li></ul><p>More.</p>")).toEqual({ points: ["Fits C70", "Two years"], rest: "<p>A regulator.</p><p>More.</p>" })
})
it("makes no lines up", () => {
  for (const words of ["Just words", "<p>One, two, three</p>", "<ul><li>Only one</li></ul>", `<ul><li>${"long ".repeat(40)}</li><li>${"long ".repeat(40)}</li></ul>`, null]) expect(pointsOf(words)).toEqual({ points: [], rest: words ?? "" })
})
it("has a value for each setting before a shop chooses any", () => expect(settings.parse({})).toEqual({ glance: true, need: true, specs: 8, rows: false, quick: true }))
it("opens the questions of a help page, and only those", () => {
  const heading = (text: string) => ({ kind: "heading" as const, level: 2 as const, text: [{ text }] }), says = (text: string) => ({ kind: "paragraph" as const, text: [{ text }] })
  expect(askedIn([says("Welcome."), heading("Can I collect it?"), says("Yes."), says("It is free."), heading("Write to us"), says("Any time."), heading("Nothing here?")]))
    .toEqual([{ question: "Can I collect it?", answer: [says("Yes."), says("It is free.")] }])
})
