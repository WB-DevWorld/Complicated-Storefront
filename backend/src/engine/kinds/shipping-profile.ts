import { z } from "zod"
import { kind } from "./kind.js"

const profile = z.object({ id: z.string(), name: z.string() })

/**
 * What keeps the delivery of one seller place apart from the others in a basket: Medusa takes one delivery for each
 * profile, and refuses an order until every one is chosen. Its id here is the place's, and so is its name.
 */
export const shippingProfileKind = kind({
  name: "shipping-profile",
  facts: z.strictObject({}),
  async put({ id, had, medusa }) {
    const find = async () => z.array(profile).parse((await medusa.get("shipping-profiles", { name: id, fields: "id,name", limit: "100" })).shipping_profiles).find((p) => p.name === id)?.id
    return { medusa: had ?? await find() ?? profile.parse((await medusa.post("shipping-profiles", { name: id, type: "seller" })).shipping_profile).id }
  },
})
