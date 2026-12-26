// Made-up products in a throwaway Medusa: quantity prices, stock, a category, a brand and a specification.
export async function admin(base) {
  let token
  const call = async (path, method = "GET", body) => {
    const r = await fetch(base + path, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body && JSON.stringify(body) })
    const text = await r.text()
    if (!r.ok) throw new Error(`${method} ${path} ${r.status} ${text.slice(0, 300)}`)
    return JSON.parse(text)
  }
  token = (await call("/auth/user/emailpass", "POST", { email: "ci@example.test", password: "ci-only-password-0001" })).token
  return call
}
const goods = [
  { title: "Emulsion paint", sizes: [["4L", 120], ["20L", 520]], more: [[10, 110], [50, 100]], extra: { cetech_brand: "Test Brand", cetech_specifications: [{ group: "General", name: "Finish", value: "Matt" }] }, category: "Paint" },
  { title: "Angle grinder", sizes: [["One", 450]], more: [[5, 420]], extra: {} },
  // As the Commerce Bridge says it sends them (its issue 84): a gap between two steps, and a last step that ends.
  { title: "Work gloves", sizes: [["One", 30]], more: [[10, 27, 19], [50, 24, 99]], extra: {} },
]
/** Packs, made the way the Commerce Bridge makes them: a choice "Pack size", counted from the single piece's stock. */
async function packs(call, channel, profile, store) {
  const handle = "wall-plug"
  if ((await call(`/admin/products?handle=${handle}`)).products.length) return
  const variant = (size, pack, amount, more = {}) => ({ title: `${size}, ${pack}`, sku: `${handle}-${size}-${pack}`, options: { Size: size, "Pack size": pack }, prices: [{ currency_code: "ghs", amount }], manage_inventory: true, ...more })
  const { product } = await call("/admin/products", "POST", { title: "Wall plug", handle, status: "published", shipping_profile_id: profile.id, sales_channels: [{ id: channel.id }], metadata: { company: "cb" },
    options: [{ title: "Size", values: ["6 mm", "8 mm"] }, { title: "Pack size", values: ["Single", "Box of 50", "Box of 200"] }], variants: [variant("6 mm", "Single", 2), variant("8 mm", "Single", 3)] })
  const { variants } = await call(`/admin/products/${product.id}/variants?fields=id,title,inventory_items.inventory_item_id`)
  for (const v of variants) await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}/location-levels`, "POST", { location_id: store.id, stocked_quantity: 120 })
  const piece = variants.find((v) => v.title === "6 mm, Single").inventory_items[0].inventory_item_id
  for (const units of [50, 200]) await call(`/admin/products/${product.id}/variants`, "POST", variant("6 mm", `Box of ${units}`, units * 2, { prices: [{ currency_code: "ghs", amount: units * 2 }, { currency_code: "ghs", amount: units * 1.9, min_quantity: 2 }], metadata: { cetech_units_in_pack: units }, inventory_items: [{ inventory_item_id: piece, required_quantity: units }] }))
}
export async function seed(call) {
  const [channel] = (await call(`/admin/sales-channels?name=${encodeURIComponent("CETECH Next.js shop")}`)).sales_channels
  const [profile] = (await call("/admin/shipping-profiles?type=default")).shipping_profiles
  const [store] = (await call(`/admin/stock-locations?name=${encodeURIComponent("Consolidated Businesses store")}`)).stock_locations
  await packs(call, channel, profile, store)
  // Filled again on every run, so the tests can be repeated on one database.
  const stock = async (product, path, more = {}) => {
    const { variants } = await call(`/admin/products/${product}/variants?fields=id,inventory_items.inventory_item_id`)
    for (const v of variants) await call(`/admin/inventory-items/${v.inventory_items[0].inventory_item_id}${path}`, "POST", { ...more, stocked_quantity: 10_000 })
  }
  for (const g of goods) {
    const handle = g.title.toLowerCase().replaceAll(" ", "-")
    const [made] = (await call(`/admin/products?handle=${handle}`)).products
    if (made) { await stock(made.id, `/location-levels/${store.id}`); continue }
    const categories = []
    if (g.category) {
      const old = (await call(`/admin/product-categories?handle=${g.category.toLowerCase()}`)).product_categories[0]
      categories.push({ id: (old ?? (await call("/admin/product-categories", "POST", { name: g.category, handle: g.category.toLowerCase(), is_active: true })).product_category).id })
    }
    const { product } = await call("/admin/products", "POST", {
      title: g.title, handle, status: "published", options: [{ title: "Size", values: g.sizes.map(([n]) => n) }], shipping_profile_id: profile.id, sales_channels: [{ id: channel.id }], categories, metadata: { company: "cb", ...g.extra },
      variants: g.sizes.map(([name, amount], i) => ({ title: name, sku: `${handle}-${name}`, options: { Size: name }, manage_inventory: true,
        prices: [{ currency_code: "ghs", amount }, ...(i ? [] : g.more.map(([from, less, last], j) => { const to = last ?? (g.more[j + 1] && g.more[j + 1][0] - 1); return { currency_code: "ghs", amount: less, min_quantity: from, ...(to ? { max_quantity: to } : {}) } }))] })),
    })
    await stock(product.id, "/location-levels", { location_id: store.id })
  }
}

/** A phone number of one's own: Medusa allows one unpaid Mobile Money order for each. */
export const aPhone = () => `+233 2${Math.floor(Math.random() * 10)} ${String(Math.floor(Math.random() * 1e7)).padStart(7, "0").replace(/^(...)/, "$1 ")}`
