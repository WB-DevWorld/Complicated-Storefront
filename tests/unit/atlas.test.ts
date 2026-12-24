import { expect, it } from "vitest"
import { pointsOf } from "@/themes/atlas/points"
import { settings } from "@/themes/atlas/settings"

it("takes the lines at a glance from the maker's own list, and leaves the rest as the description", () => {
  expect(pointsOf("<p>A regulator.</p><ul><li>Fits <b>C70</b></li><li>Two&nbsp;years</li></ul><p>More.</p>")).toEqual({ points: ["Fits C70", "Two years"], rest: "<p>A regulator.</p><p>More.</p>" })
})
it("makes no lines up", () => {
  for (const words of ["Just words", "<p>One, two, three</p>", "<ul><li>Only one</li></ul>", `<ul><li>${"long ".repeat(40)}</li><li>${"long ".repeat(40)}</li></ul>`, null]) expect(pointsOf(words)).toEqual({ points: [], rest: words ?? "" })
})
it("has a value for each setting before a shop chooses any", () => expect(settings.parse({})).toEqual({ glance: true, need: true, specs: 8 }))
