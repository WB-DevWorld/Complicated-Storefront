import { Injectable } from "@nestjs/common"
import { z } from "zod"

/** One kind of a product. `variant` is empty for a product that has none, which nobody can buy. */
export type Kind = {
  product: string; variant: string; title: string; handle: string | null; on_sale: boolean; made_at: string; categories: string[]; variant_title: string | null; sku: string | null
  counted: boolean; backorder: boolean; placed: boolean; available: number | null
}

const many = z.coerce.number().finite()
const level = z.object({ location_id: z.string(), stocked_quantity: many, reserved_quantity: many.nullish() })
const variant = z.object({
  id: z.string(), title: z.string().nullish(), sku: z.string().nullish(), manage_inventory: z.boolean(), allow_backorder: z.boolean(),
  inventory_items: z.array(z.object({ required_quantity: many.nullish(), inventory: z.object({ location_levels: z.array(level).nullish() }).nullish() })).nullish(),
})
const product = z.object({
  id: z.string(), title: z.string(), handle: z.string().nullish(), status: z.string(), created_at: z.string(), categories: z.array(z.object({ name: z.string() })).nullish(),
  sales_channels: z.array(z.object({ id: z.string() })), variants: z.array(variant).nullish(),
})
const LEVELS = "variants.inventory_items.inventory.location_levels"
const FIELDS = `id,title,handle,status,created_at,categories.name,sales_channels.id,variants.id,variants.title,variants.sku,variants.manage_inventory,variants.allow_backorder,variants.inventory_items.required_quantity,${LEVELS}.location_id,${LEVELS}.stocked_quantity,${LEVELS}.reserved_quantity`
const PAGE = 50, PLACES = 100

/** As Medusa works it out for a customer: the scarcest part decides, and only the places count that this channel sells from. */
export function kindsOf(sent: unknown, places: Set<string>): Kind[] {
  const p = product.parse(sent), of = { product: p.id, title: p.title, handle: p.handle ?? null, on_sale: p.status === "published", made_at: p.created_at, categories: (p.categories ?? []).map((c) => c.name) }
  if (!p.variants?.length) return [{ ...of, variant: "", variant_title: null, sku: null, counted: false, backorder: false, placed: false, available: null }]
  return p.variants.map((v) => {
    const parts = (v.inventory_items ?? []).map((i) => ({ needs: i.required_quantity || 1, here: (i.inventory?.location_levels ?? []).filter((l) => places.has(l.location_id)) }))
    const have = parts.map(({ needs, here }) => Math.floor(here.reduce((n, l) => n + l.stocked_quantity - (l.reserved_quantity ?? 0), 0) / needs))
    return { ...of, variant: v.id, variant_title: v.title ?? null, sku: v.sku ?? null, counted: v.manage_inventory, backorder: v.allow_backorder,
      placed: parts.length > 0 && parts.every((x) => x.here.length > 0), available: v.manage_inventory ? Math.max(0, have.length ? Math.min(...have) : 0) : null }
  })
}

/** The calls to Medusa about goods. They only read, and nothing they ask for is about a person. */
@Injectable()
export class Shelves {
  private async ask(path: string, query: string[][]): Promise<Record<string, unknown>> {
    const { MEDUSA_URL: url, MEDUSA_ADMIN_KEY: key } = process.env
    if (!url || !key) throw new Error("MEDUSA_URL or MEDUSA_ADMIN_KEY is missing")
    const answer = await fetch(`${url.replace(/\/+$/, "")}/admin/${path}?${new URLSearchParams(query)}`,
      { headers: { authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` }, redirect: "error", signal: AbortSignal.timeout(15_000) })
    if (!answer.ok) throw new Error(`Medusa answered ${answer.status}`)
    return (await answer.json()) as Record<string, unknown>
  }

  /** The places a channel sells from. */
  private async places(channel: string) {
    const { stock_locations } = await this.ask("stock-locations", [["sales_channel_id[]", channel], ["limit", String(PLACES)], ["fields", "id"]])
    const all = z.array(z.object({ id: z.string() })).parse(stock_locations)
    if (all.length >= PLACES) throw new Error("More places than we read")
    return new Set(all.map((l) => l.id))
  }

  /**
   * Everything a channel offers, or an error, never a part. Each page begins with the last product of the page before,
   * because one that is deleted meanwhile moves the others up, and somebody's product would be passed over.
   */
  async all(channel: string): Promise<Kind[]> {
    const places = await this.places(channel), found: Kind[] = []
    for (let seen = 0, last = ""; ;) {
      const from = Math.max(0, seen - 1), { products } = await this.ask("products", [["sales_channel_id[]", channel], ["order", "id"], ["limit", String(PAGE)], ["offset", String(from)], ["fields", FIELDS]])
      const rows = z.array(z.object({ id: z.string(), sales_channels: z.array(z.object({ id: z.string() })) }).loose()).parse(products)
      if (last && rows[0]?.id !== last) throw new Error("Medusa's products moved while we read them")
      for (const p of last ? rows.slice(1) : rows) {
        if (!p.sales_channels.some((c) => c.id === channel)) throw new Error("Medusa sent a product of another channel")
        try { found.push(...kindsOf(p, places)) } catch (error) { console.error(JSON.stringify({ event: "product_not_understood", product: p.id })); throw error }
      }
      if (rows.length < PAGE) return found
      seen = from + rows.length; last = rows.at(-1)!.id
    }
  }
}
