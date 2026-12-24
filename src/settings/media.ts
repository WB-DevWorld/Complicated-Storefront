import { z } from "zod"

/** Where pictures and videos may come from, and how they are sized. */
export const mediaSettings = z.object({
  /** Https sites whose pictures the app may resize. Pictures from elsewhere are shown as they are. */
  hosts: z.array(z.string().regex(/^[a-z0-9.-]+$/)).default([]),
  /** What the names of the Bridge's own fields in Medusa's metadata begin with, as in PREFIX_pictures. */
  fieldPrefix: z.string().regex(/^[a-z0-9]+$/).optional(),
  /** The Medusa sales channel of this shop, for pictures the PIM chose for this shop only. */
  salesChannelId: z.string().optional(),
  /** false removes the offline worker, and everything it kept, from every phone that visits. */
  offline: z.boolean().default(true),
}).prefault({})
