import { z } from "zod"

const origin = z.url().refine((u) => new URL(u).origin === u, "an origin without a path")
/** Where pictures may come from, and how the shop looks once installed on a phone. */
export const mediaSettings = z.object({
  /** Sites whose pictures this app may fetch and make smaller. Pictures from elsewhere are shown as they are. */
  origins: z.array(origin).default([]),
  /** What the names of the Bridge's own fields in Medusa's metadata begin with, as in PREFIX_pictures. */
  fieldPrefix: z.string().regex(/^[a-z0-9]+$/).optional(),
  /** The Medusa sales channel of this shop, for pictures the PIM chose for this shop only. */
  salesChannelId: z.string().optional(),
  app: z.object({
    /** The name under the icon. Without it, the shop's own name. */
    name: z.string().min(1).max(30).optional(),
    /** Square PNG files of 192 and 512 pixels, and one with a safe margin. Without them, icons are drawn from the name and colour. */
    icons: z.object({ small: z.url(), large: z.url(), maskable: z.url() }).optional(),
    /** false removes the offline worker, and everything it kept, from every phone that visits. */
    offline: z.boolean().default(true),
  }).prefault({}),
}).prefault({})
