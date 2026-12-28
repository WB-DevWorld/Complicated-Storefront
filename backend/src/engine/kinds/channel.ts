import { z } from "zod"
import { type Core, signed, signKey } from "./core.js"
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
 * payment in a single-brand store never waits for us, and believes it only with our signature (./core.ts). `label`
 * marks its payments at the payment service, where one without an order is found by it. No store's key can read it: tried on 2.24.3 through products,
 * baskets and orders, also with a customer signed in.
 */
export const channelKind = kind({
  name: "channel",
  facts: z.strictObject({ name: z.string().min(1).max(120), kind: z.enum(["single", "marketplace"]), /** Null: nobody can pay in this store. */ pay: paySchema.nullable(),
    /** Where the payment service sends a customer back to. */ returnTo: z.url({ protocol: /^https$/ }).max(500).nullish(),
    /** The store's short name. */ label: z.string().regex(/^[a-z0-9-]{1,60}$/).optional() }),
  async put({ id, facts: { name, kind, pay, returnTo, label }, had, version, medusa }) {
    // Medusa replaces the whole of `core` and leaves what others wrote beside it.
    const core: Core = { store: id, kind, ...(label ? { label } : {}), ...(returnTo ? { returnTo } : {}), ...pay }, key = signKey()
    const write = async (path: string, core: object) => channel.parse((await medusa.post(path, { name, description: `Made by the core for ${id}`, metadata: { core } })).sales_channel).id
    const found = had ?? z.array(channel).parse((await medusa.get("sales-channels", { q: id, fields: "id,metadata", limit: "100" })).sales_channels).find((c) => c.metadata?.core?.store === id)?.id
    // Its number is part of what we sign, so a new channel is written twice. In between, and without a key, Medusa takes no payment there.
    const number = found ?? await write("sales-channels", core)
    if (found || key) await write(`sales-channels/${encodeURIComponent(number)}`, key ? signed(number, core, version, key) : core)
    return { medusa: number }
  },
})
