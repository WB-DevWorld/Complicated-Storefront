// Goods for the job lists, in a pretend Medusa: what a room takes, with some of it missing on purpose.
import { readFileSync } from "node:fs"
export const jobs = JSON.parse(readFileSync("docs/architecture/job-lists/examples.json", "utf8"))
const names = { "wall-paint": "Wall paint", primer: "Primer", filler: "Filler", rollers: "Rollers", brushes: "Brushes", sheets: "Sheets", tiles: "Tiles", adhesive: "Adhesive", tape: "Tape" }
export const categories = Object.entries(names).map(([handle, name], rank) => ({ id: `c_${handle}`, name, handle, parent_category_id: null, rank }))
let n = 10
/** @param {string} title @param {string} category @param {[string, number, number][]} kinds title, price and stock @param {object[]} [facts] */
const thing = (title, category, kinds, facts = []) => {
  const handle = title.toLowerCase().replaceAll(" ", "-")
  return { id: `prod_${handle}`, title, handle, description: "", thumbnail: null, images: [], created_at: "2026-01-01", collection_id: null, categories: [{ id: `c_${category}`, name: names[category], handle: category }], metadata: { cetech_specifications: facts, ...(category === "filler" ? {} : { cetech_handling: { sent_abroad: "yes" } }) }, options: [{ id: `o_${handle}`, title: "Size", values: kinds.map(([value]) => ({ value })) }],
    variants: kinds.map(([size, price, stock]) => ({ id: `variant_${n++}`, title: size, sku: category === "tape" ? "TAPE-50" : `${handle}-${size}`.toUpperCase().replaceAll(" ", "-"), manage_inventory: true, allow_backorder: false, inventory_quantity: stock, options: [{ option_id: `o_${handle}`, value: size }], prices: [], calculated_price: { calculated_amount: price, currency_code: "ghs" } })) }
}
export const goods = () => { n = 10; return [
  thing("Plain matt emulsion", "wall-paint", [["1L", 20, 20], ["4L", 60, 20], ["20L", 260, 5]]),
  thing("Washable silk emulsion", "wall-paint", [["5L", 110, 20]], [{ code: "coverage", name: "Coverage", value: "12", unit: "m² per l" }]),
  thing("Quiet white primer", "primer", [["5L", 90, 6]]),
  thing("Ready mixed filler", "filler", [["1kg", 18, 0]]),
  thing("Roller set", "rollers", [["230 mm", 35, 9]]), thing("Mini roller", "rollers", [["100 mm", 15, 9]]),
  thing("Masking tape", "tape", [["50 m", 12, 30]]),
  thing("Dust sheet", "sheets", [["4 x 5 m", 25, 9]]),
] }
