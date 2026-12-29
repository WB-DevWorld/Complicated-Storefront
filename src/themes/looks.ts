import type { Design, Fonts } from "@/settings/brand"
import type { Changed } from "./settings"

/**
 * A ready-made beginning for a shop: colours, letters and, where it helps, some of the design's own settings. Choosing one
 * fills those boxes in the dashboard's form and nothing else, so staff change what they like afterwards, and a look that
 * changes here later never changes a shop.
 */
export type Look = { name: string; about: string; primary: string; accent: string; header: string; fonts: Fonts; /** What differs from how the design comes. */ settings?: Changed }

/**
 * Three for each design. The words say only what customers see: Studio, Volt, Folio and Clay have a header of their own and don't
 * use its colour, and Clay and Atlas hardly use the second one. Every pair of colours stays readable by itself (src/components/look.ts); `LOOKS=1` tries them all in a browser (tests/access/looks.test.ts).
 */
export const looks: Record<Design, readonly Look[]> = {
  market: [
    { name: "Harbour", about: "Deep blue with a warm orange", primary: "#0F4C81", accent: "#E07A1F", header: "#0F4C81", fonts: "mulish-worksans" },
    { name: "Garden centre", about: "Leaf green on a dark header", primary: "#2E7D32", accent: "#F2B705", header: "#1F3A2B", fonts: "figtree" },
    { name: "Price board", about: "Red for prices, black above", primary: "#C62828", accent: "#FFC107", header: "#212121", fonts: "albert-sans" },
  ],
  studio: [
    { name: "Linen", about: "Soft green with warm sand", primary: "#4F6F52", accent: "#C98B5E", header: "#F4EFE6", fonts: "urbanist-worksans" },
    { name: "Walnut", about: "Dark wood and honey, with delivery folded away", primary: "#6B4226", accent: "#D9A441", header: "#3B2A20", fonts: "instrument-cabin", settings: { delivery: "folded", share: false } },
    { name: "Daylight", about: "Clear blue and apricot, with four products in a row", primary: "#1F6F8B", accent: "#F2A65A", header: "#FFFFFF", fonts: "figtree", settings: { row: "4" } },
  ],
  bloom: [
    { name: "Rose", about: "Dusty rose and wine", primary: "#A23B5B", accent: "#E9A6B3", header: "#FFFFFF", fonts: "figtree" },
    { name: "Botanical", about: "Sage and olive, for natural care", primary: "#4B6B4F", accent: "#B7B07A", header: "#24352A", fonts: "instrument-cabin" },
    { name: "Midnight", about: "Near black with gold, and only the essentials", primary: "#2B2440", accent: "#C8A24A", header: "#17131F", fonts: "urbanist-worksans", settings: { scenes: false, share: false } },
  ],
  volt: [
    { name: "Signal", about: "Electric blue and lime", primary: "#1D4ED8", accent: "#A3E635", header: "#0F172A", fonts: "urbanist-worksans" },
    { name: "Workshop", about: "Safety orange and yellow, with more specifications", primary: "#C2410C", accent: "#FACC15", header: "#27272A", fonts: "plex-sans", settings: { glance: 8 } },
    { name: "Clean lab", about: "Teal and light blue, with delivery under the buttons", primary: "#0F766E", accent: "#38BDF8", header: "#FFFFFF", fonts: "figtree-inter", settings: { delivery: "bottom" } },
  ],
  folio: [
    { name: "First edition", about: "Red and gold, covers first", primary: "#B3261E", accent: "#F2C14E", header: "#111111", fonts: "instrument-cabin" },
    { name: "Reading room", about: "Bottle green, with every name in sight", primary: "#1F4D3A", accent: "#D8B26E", header: "#1F4D3A", fonts: "mulish-worksans", settings: { names: "always", open: true } },
    { name: "Paperback", about: "Bright violet and yellow, filters open", primary: "#5B21B6", accent: "#FDE047", header: "#1E1B2E", fonts: "figtree", settings: { names: "always", filters: true } },
  ],
  clay: [
    { name: "Terracotta", about: "Fired clay, for prices and buttons", primary: "#A6492B", accent: "#D9B48F", header: "#F3E9DD", fonts: "instrument-cabin" },
    { name: "Indigo dye", about: "Deep indigo, for prices and buttons", primary: "#2C3E73", accent: "#C7A27C", header: "#EFEAE2", fonts: "albert-sans" },
    { name: "Glaze", about: "Sea green, with pictures of one size", primary: "#1F7A6D", accent: "#E3B23C", header: "#2A2F31", fonts: "figtree", settings: { pictures: "even" } },
  ],
  atlas: [
    { name: "Trade route", about: "Navy throughout", primary: "#1E3A8A", accent: "#F59E0B", header: "#1E3A8A", fonts: "plex-sans" },
    { name: "Counter", about: "Dark green, products in rows with their details", primary: "#166534", accent: "#EAB308", header: "#14342B", fonts: "figtree-inter", settings: { rows: true, specs: 12 } },
    { name: "Open sky", about: "Light blue throughout", primary: "#0369A1", accent: "#FB7185", header: "#0EA5E9", fonts: "mulish-worksans" },
  ],
}
