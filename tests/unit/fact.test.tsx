import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { Fact } from "@/components/catalogue/fact"

const row = (value: string) => renderToStaticMarkup(<Fact name="Fits" value={value} all="See all" />)
describe("one fact in the table", () => {
  it("keeps a short one beside its name", () => expect(row("Matt")).toBe('<tr><th scope="row">Fits</th><td>Matt</td></tr>'))
  it("gives a long one, or one on several lines, the whole width", () => {
    for (const value of ["Wheat flour, ".repeat(12), "Saloon 2014\nEstate 2015"]) { expect(row(value)).toContain('<tr class="long">'); expect(row(value)).not.toContain("<details>") }
  })
  it("folds a very long one, and says what is in it", () => {
    for (const value of ["word ".repeat(150), Array(13).fill("Saloon").join("\n")]) expect(row(value)).toContain('<details><summary>See all<span class="unseen">: Fits</span></summary>')
  })
})
