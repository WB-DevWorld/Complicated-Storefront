import { z } from "zod"
import { NotTaken } from "../medusa.js"
import { kind, NotYet } from "./kind.js"

const key = z.object({ id: z.string(), token: z.string().startsWith("pk_"), title: z.string(), revoked_at: z.string().nullish(), sales_channels: z.array(z.object({ id: z.string() })).nullish() })

/** A store's publishable key, which opens this store's channel and no other. Its id here is the store's. */
export const keyKind = kind({
  name: "key",
  facts: z.strictObject({}),
  async put({ id, linked, medusa }) {
    const channel = await linked("channel", id)
    if (!channel) throw new NotYet("The store has no sales channel yet")
    const find = async () => z.array(key).parse((await medusa.get("api-keys", { title: id, type: "publishable", fields: "id,token,title,revoked_at,sales_channels.id", limit: "100" })).api_keys).find((k) => k.title === id && !k.revoked_at)
    const had = await find(), made = had ?? key.parse((await medusa.post("api-keys", { title: id, type: "publishable" })).api_key)
    const others = (had?.sales_channels ?? []).filter((c) => c.id !== channel)
    // Somebody opened a second channel for it by hand. We don't guess which is meant.
    if (others.length) throw new NotTaken("This store's key also opens another sales channel in Medusa")
    if (!had?.sales_channels?.length) await medusa.post(`api-keys/${encodeURIComponent(made.id)}/sales-channels`, { add: [channel] })
    return { medusa: made.id, gave: { token: made.token } }
  },
})
