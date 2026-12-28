// Products, versions, counts and shipping profiles as Medusa 2.24.3 answered on 28 December 2026, also where it is odd.
type Row = Record<string, any>
type Answer = [number, object]
const no = (status: number, message: string): Answer => [status, { type: "invalid_data", message }]

export function products(number: (begin: string) => string) {
  const list: Row[] = [], profiles: Row[] = [], levels: Row[] = []
  const valued = (p: Row, options: Row) => Object.entries(options).map(([title, value]) => p.options.find((o: Row) => o.title === title)?.values.find((v: Row) => v.value === value))
  const see = (p: Row) => ({ ...p, variants: p.variants.map((v: Row) => ({ ...v, inventory_items: v.item ? [{ inventory_item_id: v.item, inventory: { location_levels: levels.filter((l) => l.inventory_item_id === v.item) } }] : [] })) })
  const add = (p: Row, v: Row, item: string | null): Answer | null => {
    if (list.some((x) => x.variants.some((w: Row) => w.sku === v.sku))) return no(400, `Product variant with sku: ${v.sku}, already exists.`)
    if (valued(p, v.options).includes(undefined)) return no(400, "Option value does not exist")
    p.variants.push({ metadata: null, ...v, id: number("variant"), item, options: valued(p, v.options) }); return null
  }

  /** Null when the address isn't one of these. */
  const answer = (method: string, [, , path, id, more, last]: string[], q: URLSearchParams, body: Row): Answer | null => {
    if (path === "shipping-profiles") {
      if (method === "GET") return [200, { shipping_profiles: profiles.filter((p) => p.name === q.get("name")) }]
      if (profiles.some((p) => p.name === body.name)) return no(400, `Shipping profile with name: ${body.name}, already exists.`)
      const made = { id: number("sp"), ...body }; profiles.push(made); return [200, { shipping_profile: made }]
    }
    if (path === "inventory-items") {
      const at = (l: Row) => levels.find((x) => x.inventory_item_id === l.inventory_item_id && x.location_id === l.location_id)
      if (id === "location-levels") {
        if (body.create.some(at)) return no(400, "Inventory level already exists.")
        levels.push(...body.create); for (const l of body.update) Object.assign(at(l)!, l)
      } else Object.assign(at({ inventory_item_id: id, location_id: last })!, body)
      return [200, {}]
    }
    if (path !== "products") return null
    if (!id && method === "GET") return [200, { products: list.filter((p) => p.handle === q.get("handle")).map(see) }]
    if (!id) {
      if (list.some((p) => p.handle === body.handle)) return no(400, `Product with handle: ${body.handle}, already exists.`)
      const { shipping_profile_id, ...rest } = body
      list.push({ variants: [], ...rest, id: number("prod"), shipping_profile: { id: shipping_profile_id }, options: body.options.map((o: Row) => ({ id: number("opt"), title: o.title, values: o.values.map((value: string) => ({ id: number("optval"), value })) })) })
      return [200, { product: see(list.at(-1)!) }]
    }
    const p = list.find((x) => x.id === id)
    if (!p) return [404, { type: "not_found", message: `Product with id: ${id} was not found` }]
    if (method === "GET") return [200, { product: see(p) }]
    if (more === "options") for (const { product_option_id, add = [], remove = [] } of body.update) {
      const option = p.options.find((o: Row) => o.id === product_option_id)!
      if (p.variants.some((v: Row) => v.options.some((o: Row) => remove.includes(o.id)))) return no(400, "Cannot unassign option values from product because variants are using it")
      option.values = [...option.values.filter((v: Row) => !remove.includes(v.id)), ...add.map((v: Row) => ({ id: number("optval"), value: v.value }))]
    } else if (more === "variants") {
      for (const v of body.create) { const wrong = add(p, v, number("iitem")); if (wrong) return wrong }
    } else {
      const { variants, metadata, options, images, ...rest } = body
      if (options) return no(400, "Invalid request: The 'options' property was removed in version 2.16.0.")
      if (variants) {
        // It loses every variant that isn't named, breaks on one without its options, and counts nothing of one made this way.
        if (variants.some((v: Row) => !v.options)) return [500, { type: "unknown_error", message: "An unknown error occurred." }]
        const kept = variants.filter((v: Row) => v.id)
        p.variants = p.variants.filter((v: Row) => kept.some((k: Row) => k.id === v.id))
        for (const { id, options, metadata, ...v } of kept) { const had = p.variants.find((x: Row) => x.id === id)!; Object.assign(had, v, { options: valued(p, options), metadata: metadata ? { ...had.metadata, ...metadata } : had.metadata }) }
        for (const v of variants) if (!v.id) { const wrong = add(p, v, null); if (wrong) return wrong }
      }
      if (images) p.images = images.map((i: Row, rank: number) => ({ id: number("img"), url: i.url, rank }))
      Object.assign(p, rest, metadata ? { metadata: { ...p.metadata, ...metadata } } : {})
    }
    return [200, { product: see(p) }]
  }
  /** An order was sent: that many pieces fewer. */
  const sell = (sku: string, pieces: number) => { const item = list.flatMap((p) => p.variants).find((v: Row) => v.sku === sku)!.item; levels.find((l) => l.inventory_item_id === item)!.stocked_quantity -= pieces }
  const lose = (id: string) => { list.splice(list.findIndex((p) => p.id === id), 1) }
  return { answer, sell, lose }
}
