import { readLines } from "@/components/catalogue/lines"
import { offered } from "@/components/catalogue/offer"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { choices, pick, type Choosable } from "@/components/catalogue/choices"
import { readDescription } from "@/components/catalogue/description"
import { attachments, piecesIn, specifications } from "@/components/catalogue/facts"
import { inUse, pageNumbers, readQuery, writeQuery } from "@/components/catalogue/query"
import { isColour, plainColour } from "@/components/catalogue/swatch"
import { trail, tree } from "@/components/catalogue/tree"
import { asWords, contrast, wordsOn } from "@/components/look"
import type { Product } from "@/lib/medusa"
import { readAnswer } from "@/lib/signs"

describe("a shop's colours", () => {
  it.each(["#1246AB", "#0FABBB", "#5FAB12", "#C77700", "#FFE600", "#ffffff", "#000000", "#808080"])("keeps words readable with %s", (c) => {
    expect(contrast(c, wordsOn(c))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(asWords(c), "#f4f5f7")).toBeGreaterThanOrEqual(4.5)
  })
  it("leaves a colour that already reads well alone", () => expect(asWords("#1246AB")).toBe("#1246AB"))
})

describe("a product's description", () => {
  const html = (s: string) => renderToStaticMarkup(readDescription(s) as never)
  it("keeps headings, lists and paragraphs, and drops every attribute", () =>
    expect(html('<h1 onclick="x()">Paint</h1><p style="color:red">Two <b>coats</b><p>Dry<ul><li>4L<li>20L</ul>')).toBe("<h3>Paint</h3><p>Two <strong>coats</strong></p><p>Dry</p><ul><li>4L</li><li>20L</li></ul>"))
  it("never lets code through", () => {
    const out = html('<p>a</p><script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:x">link</a>&lt;script&gt;')
    expect(out).not.toMatch(/<script|<img|<a|onerror|javascript/)
    expect(out).toContain("&lt;script&gt;")
  })
  it("keeps raised and lowered figures, so 10 to the sixth is not 106", () =>
    expect(html("<p>10<sup>6</sup> m<sup>2</sup>, H<sub>2</sub>O, <u>new</u></p>")).toBe("<p>10<sup>6</sup> m<sup>2</sup>, H<sub>2</sub>O, <u>new</u></p>"))
  it("keeps a table whole, in a box that moves sideways", () =>
    expect(html('<table><caption>Sizes</caption><thead><tr><th colspan="2" style="text-align: center">Size</th></tr></thead><tbody><tr><td>S</td><td style="color:red;text-align:right">4</td></tr></tbody><tfoot><tr><td>All</td><td>4</td></tr></tfoot></table>'))
      .toBe('<div class="table-box" tabindex="0"><table><caption>Sizes</caption><thead><tr><th class="to-center" colSpan="2">Size</th></tr></thead><tbody><tr><td>S</td><td class="to-right">4</td></tr></tbody><tfoot><tr><td>All</td><td>4</td></tr></tfoot></table></div>'))
  it("keeps empty cells, so a figure stays under its own heading", () =>
    expect(html("<table><tr><th></th><th>kg</th></tr><tr><td>All</td><td> </td><td>4</td></tr></table>")).toContain("<tr><th></th><th>kg</th></tr><tr><td>All</td><td></td><td>4</td></tr>"))
  it("keeps links of four kinds and pictures with a safe address, and only the words of any other", () => {
    expect(html('<p><a href="https://a.test/x?a=1&amp;b=2" onclick="x()">Guide</a> <a href="tel:+233200000000">Call</a></p>')).toBe('<p><a href="https://a.test/x?a=1&amp;b=2">Guide</a> <a href="tel:+233200000000">Call</a></p>')
    for (const bad of ["javascript:alert(1)", "java&#115;cript:alert(1)", "&#9;javascript:alert(1)", "data:text/html,x", "/basket", "//a.test"]) expect(html(`<p><a href="${bad}">Guide</a></p>`)).toBe("<p>Guide</p>")
    expect(html('<p><a href="mailto:help@a.test">Write to us</a></p>')).toMatch(/<!--email_off--><a class="email" href="mailto:help@a.test"><span>Write to us<\/span><\/a>/)
    expect(html('<p><img src="http://a.test/a.jpg"><img src="https://a.test/a.jpg" alt="Drill" onerror="x()"></p>')).toBe('<p><img src="https://a.test/a.jpg" alt="Drill" loading="lazy" decoding="async" referrerPolicy="no-referrer"/></p>')
  })
  it("ends a paragraph, with what is open in it, at the next block", () => expect(html("<p><strong>Dry<ul><li>4L</ul><blockquote>Good</blockquote>")).toBe("<p><strong>Dry</strong></p><ul><li>4L</li></ul><blockquote>Good</blockquote>"))
  it("makes paragraphs of plain words", () => expect(html("One &amp; two\n\nThree </script> four")).toBe("<p>One &amp; two</p><p>Three   four</p>"))
})

describe("names from Medusa", () => {
  it("have signs in place of codes, and descriptions stay as they are", () => {
    const sent = { products: [{ title: "Kitchen &amp; Bathroom 1&quot;", description: "<p>5 &lt; 6 &amp; more</p>", metadata: { cetech_brand: "H&#038;B" }, categories: [{ name: "Bed &amp; Bath" }], handle: "a&amp;b" }] }
    expect(readAnswer(JSON.stringify(sent))).toEqual({ products: [{ ...sent.products[0], title: 'Kitchen & Bathroom 1"', metadata: { cetech_brand: "H&B" }, categories: [{ name: "Bed & Bath" }] }] })
    expect(readAnswer('{"title":"A & B; C"}')).toEqual({ title: "A & B; C" })
  })
})
describe("what the PIM adds", () => {
  const p = (metadata: Record<string, unknown>) => ({ id: "p", title: "Paint", handle: "paint", description: "Own", thumbnail: null, variants: [], metadata }) as Product
  it("groups specifications and leaves out broken ones", () => expect(specifications(p({ cetech_specifications: [{ group: "Size", name: "Volume", value: 4, unit: "L" }, { name: "Finish", value: "Matt" }, { name: "Empty", value: "" }, null, "x"] }), { yes: "Yes", no: "No" }))
    .toEqual([{ group: "Size", specs: [{ name: "Volume", value: "4 L" }] }, { group: "", specs: [{ name: "Finish", value: "Matt" }] }]))
  it("says what the only version is, since there is nothing to choose", () => {
    const one = (title: string, more = {}) => ({ ...p({}), options: [{ id: "o", title }], variants: [{ id: "v", options: [{ option_id: "o", value: "20 inch" }] }], ...more }) as unknown as Product
    const t = { yes: "Yes", no: "No" }
    expect(specifications(one("Length"), t)).toEqual([{ group: "", specs: [{ name: "Length", value: "20 inch" }] }])
    expect(specifications(one("Length", { metadata: { cetech_specifications: [{ name: "Length", value: "51 cm" }] } }), t)[0]?.specs).toEqual([{ name: "Length", value: "51 cm" }])
    for (const none of ["Default option", "Pack size"]) expect(specifications(one(none), t)).toEqual([])
  })
  it("offers only https files", () => expect(attachments(p({ cetech_documents: [{ title: "Sheet", url: "https://a.test/s.pdf" }, { title: "Bad", url: "javascript:x" }] }), "documents")).toEqual([{ title: "Sheet", url: "https://a.test/s.pdf" }]))
})

describe("choosing a variant", () => {
  const v = (id: string, size: string, colour: string, stock = 5) => ({ id, title: `${size} ${colour}`, sku: null, manage_inventory: true, allow_backorder: false, inventory_quantity: stock,
    calculated_price: { calculated_amount: 1, currency_code: "ghs" }, options: [{ option_id: "s", value: size }, { option_id: "c", value: colour }] })
  const p: Choosable = { options: [{ id: "s", title: "Size" }, { id: "c", title: "Colour" }], variants: [v("a", "4L", "White", 0), v("b", "4L", "Blue"), v("d", "20L", "Blue")] }
  it("opens on one that can be bought", () => { expect(pick(p.variants)?.id).toBe("b"); expect(pick(p.variants, "a")?.id).toBe("a") })
  it("keeps the other choice when it can, and never leads nowhere", () => {
    const [size, colour] = choices(p, p.variants[1])
    expect(size).toMatchObject({ title: "Size", chosen: "4L", values: [{ value: "4L", variant: "b", selected: true }, { value: "20L", variant: "d", selected: false, available: true }] })
    expect(colour!.values).toMatchObject([{ value: "White", variant: "a", available: false }, { value: "Blue", variant: "b", selected: true }])
    expect(choices(p, p.variants[2])[1]!.values[0]).toMatchObject({ value: "White", variant: "a" })
  })
  it("lists variants by name when options can't tell them apart", () => expect(choices({ ...p, options: [] }, p.variants[0])).toMatchObject([{ title: null, values: [{ value: "4L White" }, { value: "4L Blue" }, { value: "20L Blue" }] }]))
  it("says what else changes when a pack is only sold in another size", () => {
    const v = (id: string, size: string, pack: string) => ({ id, title: `${size}, ${pack}`, sku: id, manage_inventory: false, allow_backorder: false, calculated_price: { calculated_amount: 1, currency_code: "ghs" }, options: [{ option_id: "s", value: size }, { option_id: "k", value: pack }] })
    const packs = { options: [{ id: "s", title: "Size" }, { id: "k", title: "Pack size" }], variants: [v("6", "6 mm", "Single"), v("8", "8 mm", "Single"), v("6x50", "6 mm", "Box of 50")] }
    expect(choices(packs, packs.variants[1])[1]!.values).toEqual([{ value: "Single", variant: "8", selected: true, available: true }, { value: "Box of 50", variant: "6x50", selected: false, available: true, instead: "6 mm" }])
    expect(choices(packs, packs.variants[0])[1]!.values[1]).not.toHaveProperty("instead")
  })
  it("counts the pieces in a pack, and never guesses", () => {
    expect(piecesIn({ metadata: { cetech_units_in_pack: 50 } })).toBe(50)
    for (const n of [1, 0, 2.5, "50", null]) expect(piecesIn({ metadata: { cetech_units_in_pack: n } })).toBeUndefined()
  })
  it("offers no choice of one", () => expect(choices({ variants: [p.variants[0]!] }, p.variants[0])).toEqual([]))
})

describe("a list's address", () => {
  it("reads back what it wrote", () => {
    const text = "?q=paint&sort=price-asc&brand=A&brand=B&stock=1&min=10&max=50&s.Finish=Matt&page=3"
    const raw: Record<string, string | string[]> = {}
    for (const [k, x] of new URLSearchParams(text)) raw[k] = raw[k] === undefined ? x : [raw[k], x].flat()
    expect(writeQuery(readQuery(raw))).toBe(text)
  })
  it("ignores what it doesn't know", () => expect(writeQuery(readQuery({ page: "-4", sort: "evil", min: "x", utm_source: "y", q: "  " }))).toBe(""))
  it("takes one filter off and goes to the first page", () => expect(inUse(readQuery({ brand: ["A", "B"], page: "3", "s.Size": "4" })).map((f) => writeQuery(f.without))).toEqual(["?brand=B&s.Size=4", "?brand=A&s.Size=4", "?brand=A&brand=B"]))
  it("offers the pages near this one", () => { expect(pageNumbers(6, 20)).toEqual([1, null, 5, 6, 7, null, 20]); expect(pageNumbers(1, 1)).toEqual([1]); expect(pageNumbers(3, 5)).toEqual([1, 2, 3, 4, 5]) })
})

describe("categories", () => {
  const c = (id: string, parent: string | null, rank = 0) => ({ id, name: id, handle: `h-${id}`, parent_category_id: parent, rank })
  const t = tree([c("b", null, 1), c("a", null, 0), c("a1", "a"), c("a11", "a1"), c("lost", "gone", 9)])
  it("builds the tree in order", () => expect(t.map((x) => x.id)).toEqual(["a", "b", "lost"]))
  it("finds the way to a category", () => { expect(trail(t, "h-a11").map((x) => x.id)).toEqual(["a", "a1", "a11"]); expect(trail(t, "none")).toEqual([]); })
})

describe("what a list offers", () => {
  const shop = { medusa: { salesChannelId: "sc_a", shipsFrom: "gh" } } as never
  const kind = (id: string, more = {}) => ({ id, title: id, sku: null, manage_inventory: true, allow_backorder: false, inventory_quantity: 2, calculated_price: { calculated_amount: 5, currency_code: "ghs" }, ...more })
  const ids = (country: string, metadata: object | null, variants: object[]) => offered(shop, country, "ghs", { metadata, variants } as never).map((v) => v.id)
  it("leaves out what has no price, no stock or no seller here", () => {
    expect(ids("gh", null, [kind("a"), kind("b", { inventory_quantity: 0 }), kind("c", { calculated_price: undefined }), kind("d", { metadata: { cetech_sellers: { sc_b: { ghs: { company: "x" } } } } })])).toEqual(["a"])
  })
  it("offers abroad only what may be sent", () => {
    expect(ids("us", null, [kind("a")])).toEqual([]); expect(ids("us", { cetech_handling: { sent_abroad: "yes" } }, [kind("a")])).toEqual(["a"])
  })
})

it("gives a dot to plain colours only, never to a maker's own shade", () => {
  expect(plainColour(" White ")).toBe("#ffffff"); expect(plainColour("Bleu")).toBeDefined(); expect(plainColour("Sand Dune")).toBeUndefined(); expect(plainColour("Off White")).toBeUndefined()
  expect([isColour("Color"), isColour("Emulsion Paint Colour"), isColour("Couleur"), isColour("Size"), isColour(null)]).toEqual([true, true, true, false, false])
})

it("reads an order as people write it, or paste it from a spreadsheet", () => {
  const read = (s: string) => readLines(s).map((l) => [l.text, l.quantity])
  expect(read("ABC-12, 5\r\n\nABC-13\t20\nABC-14 x 3\n ABC-15;2 ")).toEqual([["ABC-12", 5], ["ABC-13", 20], ["ABC-14", 3], ["ABC-15", 2]])
  // Only the catalogue can tell whether this number is part of the name.
  expect(readLines("white paint 3")).toEqual([{ text: "white paint 3", quantity: null, loose: { text: "white paint", quantity: 3 } }])
  expect(read("ABC-12, 0\nPaint 20L")).toEqual([["ABC-12, 0", null], ["Paint 20L", null]])
  expect(readLines(Array(80).fill("a").join("\n"))).toHaveLength(50)
})
