import { z } from "zod"

const idOf = (kind: string) => z.string().regex(new RegExp(`^${kind}_[0-9a-f-]{36}$`)), box = z.string().max(10_000).nullish()
const place = idOf("plc"), store = idOf("sto"), person = z.strictObject({ id: z.int().positive(), name: z.string().min(1).max(300) }), offer = idOf("off"), revision = z.int().positive()
const version = z.strictObject({ /** Empty: a new one. */ id: idOf("ver").nullish(), choice: box, code: box, barcode: box, price: box, stock: box, off: z.boolean().optional() })
const what = z.strictObject({ name: box, description: box, brand: box, pictures: z.array(z.string().max(64)).max(50).optional(), versions: z.array(version).min(1).max(100).optional() })
export const shapes = {
  list: z.strictObject({ place }), one: z.strictObject({ place, offer }),
  make: z.strictObject({ place, person, currency: z.string().regex(/^[A-Z]{3}$/), language: z.string().regex(/^[a-z]{2}$/), what }),
  save: z.strictObject({ place, person, offer, revision, what }),
  move: z.strictObject({ place, person, offer, revision, to: z.enum(["ask", "pause", "resume", "end"]) }),
  waiting: z.strictObject({ store }), look: z.strictObject({ store, offer }),
  decide: z.strictObject({ store, person, offer, revision, release: z.boolean(), words: box }),
  taken: z.strictObject({ ids: z.array(z.string().regex(/^\d{1,18}$/)).max(1000) }),
}
export type Of<K extends keyof typeof shapes> = z.infer<(typeof shapes)[K]>
export type What = z.infer<typeof what>
