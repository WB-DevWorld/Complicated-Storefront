// Made-up products, as a mixed shop has them: the same ones every time, each with one to three versions and eight details.
const SYLLABLES = "ba co dri fel gan ho ink jor kel lum mer nor ost pra quil ras sol tem ulf ven wex yor zim tra".split(" ")
export const word = (/** @type {number} */ n) => { let s = ""; for (let i = 0; i < 2 + (n % 2); i++) { s += SYLLABLES[n % SYLLABLES.length]; n = Math.floor(n / SYLLABLES.length) + i + 1 } return s }
export const NOUNS = ["drill", "paint", "tape", "pump", "ladder", "helmet", "charger", "lamp", "kettle", "shovel", ...Array.from({ length: 290 }, (_, i) => word(i * 7 + 3))]
export const KINDS = Array.from({ length: 600 }, (_, i) => word(i * 13 + 11))
const FACTS = ["Power", "Weight", "Colour", "Material", "Length", "Voltage", "Works on", "Guarantee"], UNITS = ["W", "kg", undefined, undefined, "cm", "V", undefined, "months"]
export const categories = Array.from({ length: 200 }, (_, i) => ({ id: `cat_${i}`, name: `${NOUNS[i]} and ${KINDS[i]}`, handle: `c${i}`, parent_category_id: i < 20 ? null : `cat_${i % 20}` }))

export function product(/** @type {number} */ n) {
  let seed = (n + 1) * 48271 % 2147483647
  const pick = (/** @type {number} */ most) => (seed = (seed * 16807) % 2147483647) % most
  const noun = NOUNS[Math.floor((pick(1000) / 1000) ** 2 * NOUNS.length)], brand = `${word(pick(300) * 5 + 1)} tools`, name = `${brand} ${KINDS[pick(600)]} ${noun} ${word(pick(4000)).slice(0, 3)}${100 + pick(9000)}`
  const price = 5 + pick(5000)
  return {
    id: `prod_${String(n).padStart(26, "0")}`, title: name, thumbnail: "https://pictures.example/a.webp", external_id: `PIM-${n}`, created_at: new Date(1.7e12 + pick(5e7) * 1000).toISOString(), collection_id: pick(4) ? null : `col_${pick(30)}`, categories: [categories[20 + pick(180)]],
    metadata: { cetech_brand: brand, cetech_search: { en: { title: `${name} for ${KINDS[pick(600)]}` }, fr: { title: `${noun} ${KINDS[pick(600)]}` } }, cetech_specifications: FACTS.map((f, i) => ({ code: f.toLowerCase(), group: "General", name: f, value: UNITS[i] ? pick(60) * 5 : KINDS[pick(12) + i * 12], unit: UNITS[i] })) },
    options: [{ id: "o_shade", title: "Shade" }, { id: "o_size", title: "Size" }], variants: Array.from({ length: 1 + pick(3) }, (_, i) => ({ options: [{ option_id: "o_shade", value: KINDS[pick(12)] }, { option_id: "o_size", value: `${i + 1} L` }], id: `variant_${n}_${i}`.padEnd(34, "0"), title: `${KINDS[pick(12)]} ${i}`, sku: `SKU${n}${i}`, metadata: { erpnext_item: `ITEM-${n}-${i}` }, manage_inventory: true, allow_backorder: false, inventory_quantity: pick(5) ? 9 : 0, calculated_price: { calculated_amount: price + i, original_amount: pick(8) ? price + i : price + i + 20, currency_code: "ghs" } })),
  }
}

/** Stands in the name of everything that this one of many shops sells, so that a page with another shop's mark is a fault. */
export const markOf = (/** @type {number} */ shop) => `Q${shop}Z`
/** The product at place `n` of one of many shops that sell `each` products, with what its own page needs. */
export function shopProduct(/** @type {number} */ shop, /** @type {number} */ n, /** @type {number} */ each) {
  const p = product(shop * each + n)
  return { ...p, title: `${p.title} ${markOf(shop)}`, handle: `p${n}`, description: "A sturdy product for daily work. ".repeat(20), images: [], options: [], updated_at: "2026-12-24T00:00:00Z", variants: p.variants.map((v) => ({ ...v, options: [], prices: [] })) }
}
