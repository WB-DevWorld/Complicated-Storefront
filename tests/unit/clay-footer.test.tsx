// The pottery design's footer says how to reach the shop: only with what the shop gave, and with no empty column.
import { readFileSync } from "node:fs"
import { renderToStaticMarkup } from "react-dom/server"
import { expect, it, vi } from "vitest"
import { parseStorefronts } from "@/lib/config"
import { place } from "@/lib/page"

vi.mock("next/font/google", () => { const font = () => ({ variable: "f" }); return { Albert_Sans: font, Inter: font, Cabin: font, Figtree: font, IBM_Plex_Sans: font, Instrument_Sans: font, Mulish: font, Urbanist: font, Work_Sans: font } })
const { frameFacts } = await import("@/commerce/frame")
const { default: frame } = await import("@/themes/clay/frame")

const raw = JSON.parse(readFileSync("config/test.json", "utf8"))[0], none = { phone: undefined, whatsapp: undefined, email: undefined }
function footer(brand: object, signals = {}) {
  const [shop] = parseStorefronts([{ ...raw, signals, brand: { ...raw.brand, ...none, ...brand, design: "clay" } }]), Footer = frame.Footer!
  return renderToStaticMarkup(<Footer facts={frameFacts(place(shop!, "gh", "en"), [])} settings={{} as never} />)
}
const spot = { address: "1 Test Road, Accra", hours: [{ days: ["mon"], from: "08:00", to: "17:30" }] }

it("leads to the shop's address and to its pages on other sites", () => {
  const html = footer({ sameAs: ["https://www.instagram.com/north", "https://en.wikipedia.org/wiki/North"] }, { place: spot })
  expect(html).toContain(">1 Test Road, Accra</a>"); expect(html).toContain('<a href="https://www.instagram.com/north" rel="noopener">Instagram</a>')
  expect(html).not.toContain("wikipedia")
})
it("has no such column in a shop that gave none of it", () => {
  expect(footer({})).not.toContain("<h2>Contact</h2>"); expect(footer({ phone: "+233 20 000 0000" })).toMatch(/<h2>Contact<\/h2>.*href="tel:\+233200000000"/)
})
