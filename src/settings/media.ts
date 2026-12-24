import { z } from "zod"

/** Where pictures and videos may come from, and how they are sized. */
export const mediaSettings = z.object({
  /** Https sites whose pictures the app may resize. */
  hosts: z.array(z.string().regex(/^[a-z0-9.-]+$/)).default([]),
}).prefault({})
