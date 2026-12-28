import { z } from "zod"
import { kind } from "./kind.js"

const channel = z.object({ id: z.string(), metadata: z.looseObject({ core: z.looseObject({ store: z.string() }).optional().catch(undefined) }).nullish() })
/** The platform's own payment account: for our own companies, whose money isn't divided. */
export const MAIN = "main"
/**
 * Who gets the money of a sale. `receiving`: the payment service's code of the account, or MAIN. The platform's fee is
 * a percentage in hundredths (250 is 2.5 percent) and a fixed amount in whole minor units.
 */
export const paySchema = z.strictObject({ receiving: z.string().min(1).max(100), percent: z.int().min(0).max(10_000), fixed: z.int().min(0), currency: z.string().regex(/^[A-Z]{3}$/) })
export type Pay = z.infer<typeof paySchema>

/**
 * A store's sales channel. Its id here is the store's. Medusa's payment module reads `core` from its metadata, so a
 * payment in a single-brand store never waits for us. `label`
 * marks its payments at the payment service, where one without an order is found by it. No store's key can read it: tried on 2.24.3 through products,
 * baskets and orders, also with a customer signed in.
 */
export const channelKind = kind({
  name: "channel",
  facts: z.strictObject({ name: z.string().min(1).max(120), kind: z.enum(["single", "marketplace"]), /** Null: nobody can pay in this store. */ pay: paySchema.nullable(),
    /** Where the payment service sends a customer back to. */ returnTo: z.url({ protocol: /^https$/ }).max(500).nullish(),
    /** The store's short name. */ label: z.string().regex(/^[a-z0-9-]{1,60}$/).optional() }),
  async put({ id, facts: { name, kind, pay, returnTo, label }, had, medusa }) {
    // Medusa replaces the whole of `core` and leaves what others wrote beside it.
    const body = { name, description: `Made by the core for ${id}`, metadata: { core: { store: id, kind, ...(label ? { label } : {}), ...(returnTo ? { returnTo } : {}), ...pay } } }
    const found = had ?? z.array(channel).parse((await medusa.get("sales-channels", { q: id, fields: "id,metadata", limit: "100" })).sales_channels).find((c) => c.metadata?.core?.store === id)?.id
    const { sales_channel } = await medusa.post(found ? `sales-channels/${encodeURIComponent(found)}` : "sales-channels", body)
    return { medusa: channel.parse(sales_channel).id }
  },
})
