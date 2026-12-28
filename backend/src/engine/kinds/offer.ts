import { z } from "zod"
import { decimalsOf } from "../../platform/index.js"
import { NotTaken } from "../medusa.js"
import { kind, NotYet } from "./kind.js"

const CHOICE = "Choice"
const core = <T extends z.ZodRawShape>(shape: T) => z.looseObject({ core: z.looseObject(shape).optional().catch(undefined) }).nullish()
const product = z.object({
  id: z.string(), status: z.string(), metadata: core({ offer: z.string() }), thumbnail: z.string().nullish(), images: z.array(z.object({ url: z.string(), rank: z.number().nullish() })).nullish(),
  options: z.array(z.object({ id: z.string(), title: z.string(), values: z.array(z.object({ id: z.string(), value: z.string() })) })),
  variants: z.array(z.object({ id: z.string(), sku: z.string().nullable(), metadata: core({ counted: z.string(), code: z.string().nullish() }),
    inventory_items: z.array(z.object({ inventory_item_id: z.string(), inventory: z.object({ location_levels: z.array(z.object({ location_id: z.string() })) }).nullish() })).nullish() })),
})
const FIELDS = "id,status,metadata,thumbnail,images.url,images.rank,options.id,options.title,options.values.id,options.values.value,variants.id,variants.sku,variants.metadata,variants.inventory_items.inventory_item_id,variants.inventory_items.inventory.location_levels.location_id"

const version = z.strictObject({
  id: z.string(), /** What tells it from the others. Null when there is only one. */ name: z.string().min(1).nullable(), /** The seller's own number of it, which shoppers read. Medusa's `sku` is ours, because two sellers may use the same number. */ code: z.string().nullable(),
  /** Whole minor units. */ price: z.int().positive().nullable(), /** Taken off sale for good. It stays, because paid orders still have to be sent. */ off: z.boolean(),
  /** What the seller counted, and which count this is. The same count is set once: Medusa has sold some since. */ counted: z.strictObject({ which: z.string(), pieces: z.int().min(0) }),
})

/**
 * What one place offers: a product of its own in the store's channel, with the place's own shipping profile. Its id
 * here is the offer's, and each version's `sku` is the version's. Not on sale is a draft in Medusa.
 */
export const offerKind = kind({
  name: "offer",
  facts: z.strictObject({
    store: z.string(), place: z.string(), /** The name of the place, for "Sold by". */ seller: z.string(), handle: z.string(), language: z.string(), title: z.string(), description: z.string().nullable(), /** The dashboard's pictures, by their content. */ pictures: z.array(z.string()),
    currency: z.string().regex(/^[A-Z]{3}$/), onSale: z.boolean(), versions: z.array(version).min(1),
  }),
  async put({ id, facts, had, linked, medusa }) {
    const { store, place, handle, title, currency, onSale } = facts, description = facts.description ?? "", decimals = decimalsOf(currency)
    const [channel, stockPlace, profile] = [await linked("channel", store), await linked("stock-place", store), await linked("shipping-profile", place)]
    if (!channel || !stockPlace || !profile) throw new NotYet("The store or the seller's place isn't in Medusa yet")

    const read = (from: Record<string, unknown>) => product.parse(from.product)
    const look = async (number: string) => read(await medusa.get(`products/${encodeURIComponent(number)}`, { fields: FIELDS }))
    const change = async (number: string, body: object) => read(await medusa.post(`products/${encodeURIComponent(number)}?${new URLSearchParams({ fields: FIELDS })}`, body))
    const choices = async (number: string, option: string, body: object) => { await medusa.post(`products/${encodeURIComponent(number)}/options/batch`, { update: [{ product_option_id: option, ...body }] }) }
    // Two versions never have the same choice in Medusa. One that is off gives its name free.
    const choiceOf = (v: z.infer<typeof version>) => (v.off || !v.name ? v.id : v.name)
    const wanted = [...new Set(facts.versions.map(choiceOf))]

    let now = had
      ? await look(had)
      : z.array(product).parse((await medusa.get("products", { handle, fields: FIELDS, limit: "1" })).products)[0]
        // A draft without anything to sell. Everything else is the same as for a change.
        ?? read(await medusa.post(`products?${new URLSearchParams({ fields: FIELDS })}`, { title, handle, status: "draft", shipping_profile_id: profile, sales_channels: [{ id: channel }], options: [{ title: CHOICE, values: wanted }], metadata: { core: { offer: id } } }))
    if (now.metadata?.core?.offer !== id) throw new NotTaken(`Another product in Medusa has the address ${handle}`)
    const option = now.options.find((o) => o.title === CHOICE)
    if (!option) throw new NotTaken("Somebody took the versions of this product apart in Medusa")

    // Medusa deletes the variants that a change doesn't name, also those that somebody has paid for.
    if (now.variants.some((x) => !facts.versions.some((v) => v.id === x.sku))) throw new NotTaken("This product has a version in Medusa that the offer doesn't name")
    const missing = wanted.filter((w) => !option.values.some((v) => v.value === w))
    if (missing.length) await choices(now.id, option.id, { add: missing.map((value) => ({ value })) })
    // Medusa fails without a word when one comes without its choice.
    const variants = (there: boolean, more: (v: z.infer<typeof version>) => object) => facts.versions.flatMap((v, i) => {
      const number = now.variants.find((x) => x.sku === v.id)?.id
      return Boolean(number) === there ? [{ ...(number ? { id: number } : { sku: v.id }), title: v.name ?? title, variant_rank: i, options: { [CHOICE]: choiceOf(v) }, ...more(v) }] : []
    })
    // The shop fetches these from the dashboard and serves its own copies (src/media/own.ts there). Medusa copies the first one to basket and order.
    const pictures = facts.pictures.map((hash) => `own:///${hash}/${handle}.webp`), there = (now.images ?? []).toSorted((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((i) => i.url), same = (now.thumbnail ?? null) === (pictures[0] ?? null) && there.join() === pictures.join()
    // Nothing without a price can be put in a basket.
    const prices = (v: z.infer<typeof version>) => ({ prices: v.off || v.price === null ? [] : [{ currency_code: currency.toLowerCase(), amount: Number(`${v.price}e-${decimals}`) }] })
    now = await change(now.id, { title, description, ...(onSale ? {} : { status: "draft" }), metadata: { core: { offer: id, store, place, seller: facts.seller, language: facts.language } }, ...(same ? {} : { images: pictures.map((url) => ({ url })), thumbnail: pictures[0] ?? null }), variants: variants(true, prices) })
    // Only this way does Medusa begin to count the pieces of a new one. The names it needs are free by now.
    const fresh = variants(false, prices)
    if (fresh.length) { await medusa.post(`products/${encodeURIComponent(now.id)}/variants/batch`, { create: fresh }); now = await look(now.id) }

    const counts = facts.versions.flatMap((v) => {
      const there = now.variants.find((x) => x.sku === v.id), item = there?.inventory_items?.[0]
      if (!item) throw new NotTaken("Medusa doesn't count the pieces of this product")
      if (there.metadata?.core?.counted === v.counted.which) return []
      return [{ has: item.inventory?.location_levels.some((l) => l.location_id === stockPlace) ?? false, level: { inventory_item_id: item.inventory_item_id, location_id: stockPlace, stocked_quantity: v.counted.pieces } }]
    })
    if (counts.length) await medusa.post("inventory-items/location-levels/batch", { create: counts.filter((c) => !c.has).map((c) => c.level), update: counts.filter((c) => c.has).map((c) => c.level) })
    // Last, so that shoppers never see it half made.
    const status = onSale ? "published" : "draft"
    const codes = facts.versions.some((v) => (now.variants.find((x) => x.sku === v.id)?.metadata?.core?.code ?? null) !== v.code)
    if (counts.length || codes || now.status !== status) now = await change(now.id, { status, variants: variants(true, (v) => ({ metadata: { core: { counted: v.counted.which, code: v.code } } })) })
    const old = now.options.find((o) => o.id === option.id)!.values.filter((v) => !wanted.includes(v.value)).map((v) => v.id)
    if (old.length) await choices(now.id, option.id, { remove: old })
    return { medusa: now.id, parts: facts.versions.map((v) => ({ kind: "version", id: v.id, medusa: now.variants.find((x) => x.sku === v.id)!.id })) }
  },
})
