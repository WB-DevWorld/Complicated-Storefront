import { z } from "zod"

/**
 * What a shop's server and the dashboard say to each other when the server loads one shop at a time
 * (SETTINGS_ON_DEMAND): at SETTINGS_URL/published/changes, which shops there are and which changed, and
 * at SETTINGS_URL/published/shops, the whole records of a few. docs/architecture/PUBLISHED-SETTINGS.md.
 */
const id = z.string().regex(/^[a-z0-9-]{1,100}$/), hosts = z.array(z.string()), some = <T extends z.ZodType>(of: T) => z.record(id, of)
/** How many records one question may ask for. */
export const TOGETHER = 20

const address = z.object({ id, publicOrigin: z.string().default(""), publicPath: z.string().default(""), hosts: hosts.default([]), formerHosts: hosts.default([]) })
/** A public shop in a few words: enough to know whose an address is, and whether others may name it. `v` grows with every change to the shop. */
const card = address.extend({ shop: z.int(), v: z.int(), closed: z.boolean().optional(), found: z.boolean().optional(), excluded: z.array(z.string()).optional() })
export type Card = z.infer<typeof card>

export const changesAsk = z.object({
  /** A name this server gives itself when it starts, to tell it from others. */
  server: z.string().min(8).max(60),
  /** The `mark` of the last answer. Without it, everything counts as changed. */
  since: z.string().max(200).optional(),
  /** The marks of the records this server has. Left out when they are as it said before. */
  holds: some(z.string().max(60)).optional(),
  /** Why a record wasn't used, or not whole. */
  refused: some(z.string().max(700)),
})
export type ChangesAsk = z.infer<typeof changesAsk>
export const changesAnswer = z.object({
  mark: z.string(),
  /** Another one means that nothing of before can be compared: another database, or a dashboard that was started again. */
  line: z.string(),
  /** `shops` are all there are, not only what changed. */
  whole: z.boolean(),
  shops: z.array(card),
  /** The numbers of shops that changed and aren't public. */
  gone: z.array(z.int()),
  /** Somebody of the staff wants to know whether customers see these. */
  look: z.array(id).default([]),
  /** This dashboard doesn't know what the server has. */
  tell: z.boolean().default(false),
  dashboard: z.string().optional(),
})
export type ChangesAnswer = z.infer<typeof changesAnswer>

/** The shops by short name, each with the `tag` of what the server has of it, or "". */
export const shopsAsk = z.object({ shops: some(z.string().max(100)).default({}), drafts: some(z.string().max(100)).default({}) })
  .refine((x) => Object.keys(x.shops).length + Object.keys(x.drafts).length <= TOGETHER, `At most ${TOGETHER} at once`)
export type ShopsAsk = z.infer<typeof shopsAsk>
const one = z.object({
  id, draft: z.boolean().optional(),
  /** Read after every change up to this one, so a change with a higher `v` may be missing in it. */
  at: z.int(),
  /** Nothing below is another than the server has. */
  same: z.boolean().optional(),
  /** It couldn't be put together. The server keeps what it has. */
  failed: z.boolean().optional(),
  /** Changes with anything below, and `print` with the record alone. */
  tag: z.string().default(""), print: z.string().default(""),
  /** Null: this shop isn't public, or has no draft. */
  record: z.unknown(),
  /** Other public shops that this one has to share an address or an earlier domain with, where they come first. */
  others: z.array(address).default([]),
  /** Names of keys in the record that are another shop's, and whose. */
  names: z.array(z.tuple([z.string(), z.string()])).default([]),
})
export type One = z.infer<typeof one>
export const shopsAnswer = z.object({ line: z.string(), shops: z.array(one) })
export type ShopsAnswer = z.infer<typeof shopsAnswer>
/** One shop as it is kept beside the server, in the shared cache or in a file. `asked`: when the dashboard said so. */
export const keptSchema = z.object({ line: z.string(), asked: z.number(), one })
export type Kept = z.infer<typeof keptSchema>
