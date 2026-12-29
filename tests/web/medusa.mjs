// A pretend Medusa with just what the shop asks for. Its answers copy the shape of the real one.
import http from "node:http"
const RIDER = "Delivery in Greater Accra from Seller Ltd, paid to the rider"
/** The choices with the names and conditions that Medusa really sends. `state.told` shows them in place of the short ones. */
const told = (goods) => [
  ["so_pickup", "Pick up at the Seller Ltd store", 0, "pickup", "Collect it yourself, free"],
  ["so_1", "Next-day delivery in Greater Accra from Seller Ltd", goods >= 10000 ? 0 : 50, "delivery-next-day", "Inside Greater Accra, delivered the next working day for orders paid by 5:00 pm. Orders paid after 5:00 pm go one working day later; on a Saturday they still arrive on Monday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more."],
  ["so_same", "Same-day delivery in Greater Accra from Seller Ltd", goods >= 10000 ? 0 : 80, "delivery-same-day", "Inside Greater Accra, delivered today for orders paid before 3:00 pm from Monday to Saturday; later orders go the next working day, and so do orders paid on a Sunday. We deliver Monday to Saturday. Free on orders of GHS 10,000 or more paid before 1:00 pm; a free order paid later goes the next working day."],
  ["so_bus", "Outside Greater Accra, by bus from Seller Ltd", 30, "delivery-station", "GHS 30 takes it to the Accra station you choose (one that sends goods to your area). The station calls you with its fare to you, which you pay them. If you don't agree with the station, we refund you and take the goods back to our warehouse."],
  ["so_rider", RIDER, 0, "delivery-rider", "Nothing is added to this order for delivery. We tell you the rider's price before your order leaves, and you pay the rider yourself when it arrives."],
].map(([id, name, amount, code, description]) => ({ id, name, amount, type: { code: `co-${code}`, description } }))
export function medusa(port, payOrigin) {
  const state = { sellers: /** @type {Record<string, any[]> | null} */ (null), calls: /** @type {{ method?: string, path: string, body: any, key: any }[]} */ ([]), down: false, busy: 0, mixes: false, /** Somebody else got the last ones: this many answers say so. */ short: 0, patience: "1", auto: false, free: false, few: false, ends: false, /** Why a payment does not start: Medusa's code. */ starts: "", /** Medusa told another request that the total changed. */ heard: false,  kind: "4L", rider: false, near: false, told: false, /** `metadata.cetech_delivery` of those choices, by their id. */ says: /** @type {Record<string, unknown>} */ ({}), /** Another price for one piece. */ each: 0, pickup: false, made: /** @type {string | null} */ (null), paid: false, paidCarts: new Set(), gone: new Set(), facts: /** @type {Record<string, unknown>} */ ({}), carts: new Map(), orders: new Map(), /** Mobile Money sent by hand, by the order's id. */ momo: new Map(), source: 0, /** What the payment says it really takes, for a basket in dollars. */ charge: /** @type {Record<string, unknown> | null} */ (null), picture: /** @type {string | null} */ (null), more: /** @type {any[]} */ ([]), /** Only what is in `more`, without the usual tin of paint. */ own: false, categories: /** @type {any[]} */ ([]), collections: /** @type {any[]} */ ([]) }
  const tiers = [[1, 120], [10, 110]]
  const priceOf = (q) => state.each || tiers.findLast(([from]) => q >= from)[1]
  const region = { id: "reg_gh", currency_code: "ghs", metadata: null, countries: [{ iso_2: "gh" }] }
  const usd = { id: "reg_us", currency_code: "usd", countries: [{ iso_2: "us" }] }
  const product = (r) => ({ id: "prod_1", title: "Paint <b>", handle: "paint", description: "Good </script> paint", thumbnail: null, images: [], metadata: { company_name: "Seller Ltd", ...state.facts }, updated_at: "2026-12-24T00:00:00Z",
    variants: [{ id: "variant_1", title: "4L", sku: "P4", manage_inventory: true, allow_backorder: false, inventory_quantity: 20,
      calculated_price: { calculated_amount: r === "reg_us" ? 9 : 120, currency_code: r === "reg_us" ? "usd" : "ghs" },
      prices: tiers.map(([from, amount]) => ({ amount, currency_code: "ghs", min_quantity: from === 1 ? null : from, max_quantity: null, price_list_id: null, rules_count: 0 })) }] })
  // Several businesses sell here: `state.sellers` has the delivery choices of each by its place, and a product in `state.more` names its place.
  const offerOf = (id) => state.sellers && state.more.find((p) => p.variants.some((v) => v.id === id)), placeOf = (id) => offerOf(id)?.metadata.core.place
  // As the real one does: it lists the choices of all sellers, whatever is in the basket.
  const waysOf = () => Object.entries(state.sellers ?? {}).flatMap(([place, list]) => list.map((o) => ({ ...o, place, metadata: { core: { place } } })))
  // As the real one does: only a basket with more than one loses those that no goods need, and only when it is looked at again.
  const tidy = (c) => { if (c.ways?.length > 1) c.ways = c.ways.filter((w) => c.lines.some((l) => placeOf(l.variant) === w.place)) }
  const view = (c) => {
    const items = c.lines.map((l) => ({ id: l.id, variant_id: l.variant, product_id: "prod_1", product_title: "Paint", variant_title: state.kind, product_handle: "paint", thumbnail: state.picture, quantity: l.quantity, unit_price: state.free ? 0 : c.region === "reg_us" ? 9 : priceOf(l.quantity), total: state.free ? 0 : (c.region === "reg_us" ? 9 : priceOf(l.quantity)) * l.quantity }))
    for (const i of items) { const p = offerOf(i.variant_id); if (p) { const price = p.variants[0].calculated_price.calculated_amount; Object.assign(i, { product_id: p.id, product_title: p.title, product_handle: p.handle, variant_title: p.variants[0].title, unit_price: price, total: price * i.quantity }) } }
    // As the real one does (2.24.3): adding more of a line writes one of its taxes over another. Its total stays right.
    if (state.mixes) for (const [n, i] of items.entries()) i.tax_lines = [c.lines[n].mixed ? "GETFUND" : "VAT", "NHIL", "GETFUND"].map((code) => ({ code, rate: 2.5 }))
    // TEN takes a tenth off the goods, SHIP makes delivery free, and `auto` takes a tenth off for everybody.
    const codes = c.codes ?? [], tenth = codes.includes("TEN") || state.auto, original_shipping_total = c.option && !["so_rider", "so_pickup"].includes(c.option) ? 50 : (c.ways ?? []).reduce((n, w) => n + w.amount, 0), free = codes.includes("SHIP") && Boolean(c.option)
    for (const i of items) { i.original_total = i.total; if (tenth) i.total *= 0.9 }
    const item_total = items.reduce((n, i) => n + i.total, 0), shipping_total = free ? 0 : original_shipping_total
    const promotions = [...(codes.includes("TEN") ? [{ code: "TEN", is_automatic: false }] : []), ...(free ? [{ code: "SHIP", is_automatic: false }] : []), ...(state.auto ? [{ code: "STAFF-NAME", is_automatic: true }] : [])]
    return { original_shipping_total, discount_total: items.reduce((n, i) => n + i.original_total - i.total, 0) + original_shipping_total - shipping_total, promotions, ...c, payment_collection: { payment_sessions: c.sessions }, currency_code: c.region === "reg_us" ? "usd" : "ghs", region_id: c.region, /* As the real one does: in no order that anybody can count on. */ items: items.map((i, n) => ({ ...i, created_at: new Date(Date.UTC(2026, 0, 1) + n * 1000).toISOString() })).reverse(), item_total, shipping_total, tax_total: 0, total: item_total + shipping_total, shipping_methods: c.ways ? c.ways.map((w) => ({ shipping_option_id: w.id, name: w.name, amount: w.amount })) : c.option === "so_rider" ? [{ shipping_option_id: c.option, name: RIDER, amount: 0 }] : c.option === "so_pickup" ? [{ shipping_option_id: c.option, name: "Pickup", amount: 0 }] : c.option ? [{ shipping_option_id: c.option, name: "Next day", amount: 50 }] : [] }
  }
  // A list of names gives those and no others. Names with a + come on top of the usual ones.
  const only = (o, fields) => { if (!fields || /^[+]/.test(fields)) return o; const names = fields.split(",").map((f) => f.replace(/^[*]/, "")); return Object.fromEntries(Object.entries(o).filter(([k]) => names.includes(k))) }
  const server = http.createServer(async (req, res) => {
    let raw = ""; for await (const x of req) raw += x
    const body = raw ? JSON.parse(raw) : {}, url = new URL(req.url, "http://x"), path = url.pathname
    state.calls.push({ method: req.method, path, body, key: req.headers["x-publishable-api-key"] })
    const send = (o, code = 200) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)) }
    if (state.down) return send({ message: "down" }, 500)
    // Too many questions: this many are turned away first.
    if (state.busy > 0) { state.busy--; res.writeHead(429, { "retry-after": state.patience, "content-type": "application/json" }); return res.end(JSON.stringify({ type: "too_many_requests", message: "Too many requests" })) }
    if (path === "/store/regions") return send({ regions: [region, usd] })
    if (path === "/store/products") { const one = url.searchParams.get("handle"), first = Number(url.searchParams.get("offset")), list = [...(state.own ? [] : [product(url.searchParams.get("region_id"))]), ...state.more].filter((p) => (!one || p.handle === one) && [p.title, ...p.variants.map((v) => v.sku ?? "")].some((x) => x.toLowerCase().includes((url.searchParams.get("q") ?? "").toLowerCase())) && (!url.searchParams.has("id[]") || url.searchParams.getAll("id[]").includes(p.id))); // Asked for facts alone: every size a basket here can hold.
      if (url.searchParams.get("fields") === "id,+metadata,*variants,+variants.metadata") return send({ products: list.map((p) => ({ ...p, variants: p.metadata?.core ? p.variants : Array.from({ length: 42 }, (_, n) => ({ id: `variant_${n + 1}`, metadata: null })) })), count: list.length })
      return send({ products: list.slice(first, first + Number(url.searchParams.get("limit") ?? 50)), count: list.length }) }
    if (path === "/store/product-variants") return send({ variants: url.searchParams.getAll("id[]").flatMap((id) => { const p = state.more.find((p) => p.variants.some((v) => v.id === id)), own = p?.variants.find((v) => v.id === id); return own || id.startsWith("variant_") ? [{ id, product_id: p?.id ?? "prod_1", manage_inventory: true, allow_backorder: false, inventory_quantity: state.short > 0 ? 0 : own?.inventory_quantity ?? 20 }] : [] }) })
    if (path === "/store/product-categories") return send({ product_categories: state.categories, count: state.categories.length })
    if (path === "/store/collections") return send({ collections: state.collections })
    if (path === "/store/shipping-options" && state.sellers) return send({ shipping_options: waysOf() })
    if (path === "/store/shipping-options" && state.told) { const c = state.carts.get(url.searchParams.get("cart_id")); return send({ shipping_options: told(c ? view(c).item_total : 0).filter((o) => o.id !== "so_rider" || c?.shipping_address?.province === "Greater Accra").map((o) => (state.says[o.id] ? { ...o, metadata: { cetech_delivery: state.says[o.id] } } : o)) }) }
    if (path === "/store/shipping-options") return send({ shipping_options: [...(state.rider && state.carts.get(url.searchParams.get("cart_id"))?.shipping_address?.province === "Greater Accra" ? [{ id: "so_rider", name: RIDER, amount: 0, type: { code: "co-delivery-rider", description: "You pay the rider" } }] : []), ...(state.pickup ? [{ id: "so_pickup", name: "Pick up at the store", amount: 0, type: { code: "co-pickup", description: "Free" } }] : []), { id: "so_1", name: state.near ? "Next-day delivery in Greater Accra from Seller Ltd" : "Next day", amount: 50, type: { code: "co-delivery-next-day", description: "Order by 5 pm" } }, { id: "so_old", name: "Delivery", amount: 30, type: { code: "co-delivery", description: "Old" } }, { id: "so_bus", name: "By bus", amount: 30, type: { code: "co-delivery-station", description: "The station calls" } }] })
    if (path === "/store/payment-collections") return send({ payment_collection: { id: `pay_${body.cart_id}` } })
    const pay = path.match(/^\/store\/payment-collections\/pay_(\w+)\/payment-sessions$/)
    if (pay && state.few) return send({ type: "invalid_data", code: "insufficient_inventory", message: 'Not enough in stock for your basket: "Hinge" (Box of 50) and "Hinge" (Single). Lower the quantity to continue.' }, 400)
    // As the real one will (their issue 78): an offer that ended a moment ago is taken off, and the payment is refused once.
    // As its January release does (their src/api/middlewares.ts, pricesStillStand): a fixed word in `code`, whatever the message says.
    if (pay && state.starts) { const code = state.starts; if (code === "total_changed") { state.starts = ""; state.each = 130 } return send({ type: "not_allowed", code, message: "Words that may change any day." }, 400) }
    if (pay && state.ends) { state.ends = false; state.carts.get(pay[1]).codes = []; return send({ type: "not_allowed", message: "An offer in this basket has changed or ended. Read the basket again to see the new total, then start the payment." }, 400) }
    if (pay && body.provider_id === "pp_momo_momo") { const c = state.carts.get(pay[1]); c.sessions = [{ provider_id: body.provider_id, status: "pending", data: { method: "momo_manual" } }]; return send({ payment_collection: { amount: view(c).total, payment_sessions: c.sessions } }) }
    if (pay && state.heard) { state.heard = false; state.each = 130 }
    if (pay) { const c = state.carts.get(pay[1]); c.sessions = [{ provider_id: body.provider_id, status: "pending", data: { paystackTxAuthorizationUrl: `${payOrigin}/${c.id}/${++state.source}`, paystackTxRef: `ref${state.source}`, ...(state.charge ? { cetech_charge: state.charge } : {}) } }]; return send({ payment_collection: { amount: view(c).total, payment_sessions: c.sessions } }) }
    const gone = [...(body.items ?? []), body].some((x) => state.gone.has(x.variant_id)) && { type: "not_allowed", message: 'Not sold in this shop: "Paint". Remove it from your basket to continue.' }
    if (path === "/store/carts") { if (gone) return send(gone, 400); if (body.items?.some((x) => x.quantity > 20)) return send({ type: "not_allowed", message: "Some variant does not have the required inventory" }, 400); const c = { id: `cart_${state.carts.size + 1}`, region: body.region_id, email: body.email ?? null, shipping_address: body.shipping_address, sessions: [], lines: (body.items ?? []).map((x, i) => ({ id: `line_${i + 1}`, variant: x.variant_id, quantity: x.quantity })), option: null, completed_at: null, metadata: body.metadata ?? null }; state.carts.set(c.id, c); return send({ cart: view(c) }) }
    // As the real one does (its src/lib/momo.ts): only with the order's own email, 15 minutes, once 15 more in the last 5, and one proof.
    const hand = path.match(/^\/store\/momo\/(\w+)(?:\/(extend|proof))?$/)
    if (hand) {
      const r = state.momo.get(hand[1]), left = r && Math.max(0, Math.round((r.ends - Date.now()) / 1000)), open = r?.status === "awaiting_payment" && left > 0
      if (!r || (body.email ?? url.searchParams.get("email")) !== state.orders.get(hand[1]).email) return send({ type: "not_found", message: "No MoMo payment for this order and email." }, 404)
      const momo = () => ({ order_id: hand[1], status: r.status, amount: state.orders.get(hand[1]).total, currency_code: "ghs", expires_at: new Date(r.ends).toISOString(), seconds_left: r.status === "awaiting_payment" ? Math.max(0, Math.round((r.ends - Date.now()) / 1000)) : 0, can_extend: open && !r.extended && left <= 300, extended: r.extended, transaction_id: r.transaction_id ?? null, reason: r.reason ?? null, account: r.account, check_hours: "Hours.", message: "Thank you. Your payment has been sent for confirmation. We will check it by 9:30 am tomorrow." })
      if (hand[2] === "extend") { if (!momo().can_extend) return send({ type: "not_allowed", message: "no", momo: momo() }, 409); r.extended = true; r.ends += 900_000 }
      if (hand[2] === "proof") {
        if (!open) return send({ type: "not_allowed", message: "no", momo: momo() }, 409)
        if ([...state.momo.values()].some((x) => x !== r && x.transaction_id === body.transaction_id.toUpperCase())) return send({ type: "duplicate_error", message: "This transaction ID was already used for another order." }, 409)
        Object.assign(r, { status: "submitted", transaction_id: body.transaction_id.toUpperCase(), proof: body.screenshot })
      }
      return send({ momo: momo() })
    }
    // As the real one does: a single order comes without its own metadata.
    const o = path.match(/^\/store\/orders\/(\w+)$/)
    if (o) { const { metadata: _, ...order } = state.orders.get(o[1]) ?? {}; return order.id ? send({ order: only(order, url.searchParams.get("fields")) }) : send({ type: "not_found" }, 404) }
    const m = path.match(/^\/store\/carts\/(\w+)(?:\/([\w-]+))?(?:\/(\w+))?$/), c = m && state.carts.get(m[1])
    if (!c) return send({ type: "not_found", message: "no" }, 404)
    if (m[2] === "tax-split") return send({ tax_split: { taxes: [{ code: "VAT", name: "VAT", rate: 15, amount: 1 }] } })
    if (m[2] === "line-items") {
      if (req.method === "DELETE") { c.lines = c.lines.filter((l) => l.id !== m[3]); tidy(c) }
      else if (gone) return send(gone, 400)
      else if (body.quantity > 20) return send({ type: "not_allowed", message: "Some variant does not have the required inventory" }, 400)
      else if (m[3]) c.lines.find((l) => l.id === m[3]).quantity = body.quantity
      else {
        // As the real one does: only a line without metadata joins one of the same variant, and only then is the whole quantity checked.
        const same = body.metadata ? undefined : c.lines.find((l) => l.variant === body.variant_id && !l.metadata)
        if (same && same.quantity + body.quantity > 20) return send({ type: "not_allowed", message: "Some variant does not have the required inventory" }, 400)
        if (same) { same.quantity += body.quantity; same.mixed = state.mixes } else c.lines.push({ id: `line_${c.lines.length + 1}`, variant: body.variant_id, quantity: body.quantity, metadata: body.metadata })
      }
    } else if (m[2] === "promotions") {
      const unknown = body.promo_codes.find((x) => !["TEN", "SHIP"].includes(x))
      if (unknown) return send({ type: "invalid_data", message: `The promotion code ${unknown} is invalid` }, 400)
      // As the real one does: a code that doesn't fit now is dropped without a word.
      c.codes = req.method === "DELETE" ? (c.codes ?? []).filter((x) => !body.promo_codes.includes(x)) : [...new Set([...(c.codes ?? []), ...body.promo_codes])].filter((x) => x !== "SHIP" || c.option)
    } else if (m[2] === "shipping-methods" && state.sellers) { const way = waysOf().find((w) => w.id === body.option_id); c.ways = [...(c.ways ?? []).filter((w) => w.place !== way.place), way] }
    else if (m[2] === "shipping-methods") c.option = body.option_id
    else if (m[2] === "complete") {
      const byHand = c.sessions[0]?.provider_id === "pp_momo_momo"
      // As the real one does: it looks at the stock before it asks whether this basket is paid.
      if (state.short > 0) { state.short--; return send({ type: "not_allowed", message: "Not enough stock available for item iitem_1 at location sloc_1" }, 400) }
      if (!byHand && !state.paid && !state.paidCarts.has(c.id)) return send({ type: "payment_authorization_error", message: "Session: was not authorized with the provider." }, 400)
      const basket = view(c), order = { ...basket, items: basket.items.toReversed(), id: `order_${c.id}`, display_id: 41, created_at: state.made ?? new Date().toISOString(), cart: { id: c.id } }; state.orders.set(order.id, order)
      if (byHand && !state.momo.has(order.id)) { order.payment_status = "authorized"; state.momo.set(order.id, { status: "awaiting_payment", ends: Date.now() + 900_000, extended: false, account: { name: "Test Account", number: "0200000000", network: "Test Network" } }) }
      c.completed_at = "now"
      return send({ type: "order", order })
    } else if (req.method === "POST") { tidy(c); if (body.region_id) for (const l of c.lines) delete l.mixed; const metadata = { ...c.metadata }; for (const [k, v] of Object.entries(body.metadata ?? {})) if (v === "") delete metadata[k]; else metadata[k] = v; Object.assign(c, body, { metadata }); if (c.option === "so_rider" && c.shipping_address?.province !== "Greater Accra") c.option = null }
    send({ cart: view(c) })
  }).listen(port)
  return { state, server }
}
